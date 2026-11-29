import { getDb } from "@/lib/db";

// Votaciones / encuestas internas del clan.
// El voto se ancla al MIEMBRO (member_id), no a discord_id, para que funcione
// igual si el miembro entró con Google o con Discord (ver web-members-permissions).
export async function ensurePollTables(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS polls (
      id SERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      created_by VARCHAR(255),
      created_at TIMESTAMP DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS poll_votes (
      id SERIAL PRIMARY KEY,
      poll_id INTEGER NOT NULL,
      discord_id TEXT,
      option_index INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (poll_id, discord_id)
    )
  `;
  // Migración a member_id (idempotente)
  await sql`ALTER TABLE poll_votes ADD COLUMN IF NOT EXISTS member_id INTEGER`;
  await sql`ALTER TABLE poll_votes ALTER COLUMN discord_id DROP NOT NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS poll_votes_poll_member_uidx ON poll_votes (poll_id, member_id)`;
  // Rellenar member_id de votos viejos a partir del discord_id
  await sql`
    UPDATE poll_votes pv
    SET member_id = m.id
    FROM members m
    WHERE pv.member_id IS NULL AND pv.discord_id IS NOT NULL AND pv.discord_id = m.discord_id
  `;
}

async function countsFor(sql, pollId, optionsLen) {
  const rows = await sql`
    SELECT option_index, COUNT(*)::int AS n
    FROM poll_votes WHERE poll_id = ${pollId} AND member_id IS NOT NULL
    GROUP BY option_index
  `;
  const counts = Array(optionsLen).fill(0);
  for (const r of rows) {
    if (r.option_index >= 0 && r.option_index < optionsLen) counts[r.option_index] = r.n;
  }
  return counts;
}

// La encuesta activa más reciente (+ conteos + mi voto)
export async function getActivePoll(memberId) {
  const sql = getDb();
  await ensurePollTables(sql);
  const [poll] = await sql`
    SELECT * FROM polls WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1
  `;
  if (!poll) return null;
  const options = Array.isArray(poll.options) ? poll.options : JSON.parse(poll.options || "[]");
  const counts = await countsFor(sql, poll.id, options.length);
  let myVote = null;
  if (memberId) {
    const [v] = await sql`
      SELECT option_index FROM poll_votes WHERE poll_id = ${poll.id} AND member_id = ${memberId} LIMIT 1
    `;
    myVote = v ? v.option_index : null;
  }
  return { id: poll.id, question: poll.question, options, counts, myVote, total: counts.reduce((a, b) => a + b, 0) };
}

export async function votePoll(pollId, memberId, optionIndex) {
  const sql = getDb();
  await ensurePollTables(sql);
  if (!memberId) throw new Error("Debes ser miembro para votar");
  const [poll] = await sql`SELECT options, is_active FROM polls WHERE id = ${pollId} LIMIT 1`;
  if (!poll) throw new Error("Encuesta no encontrada");
  if (!poll.is_active) throw new Error("La encuesta está cerrada");
  const options = Array.isArray(poll.options) ? poll.options : JSON.parse(poll.options || "[]");
  if (optionIndex < 0 || optionIndex >= options.length) throw new Error("Opción inválida");
  await sql`
    INSERT INTO poll_votes (poll_id, member_id, option_index)
    VALUES (${pollId}, ${memberId}, ${optionIndex})
    ON CONFLICT (poll_id, member_id)
    DO UPDATE SET option_index = ${optionIndex}, created_at = NOW()
  `;
  return await getActivePoll(memberId);
}

// Quién votó qué (para el admin). Devuelve por opción la lista de miembros.
export async function listPollVoters(pollId) {
  const sql = getDb();
  await ensurePollTables(sql);
  const rows = await sql`
    SELECT pv.option_index, pv.created_at, m.id AS member_id, m.name, m.avatar
    FROM poll_votes pv
    LEFT JOIN members m ON m.id = pv.member_id
    WHERE pv.poll_id = ${pollId} AND pv.member_id IS NOT NULL
    ORDER BY pv.created_at ASC
  `;
  return rows.map((r) => ({
    option_index: r.option_index,
    member_id: r.member_id,
    name: r.name || `Miembro #${r.member_id}`,
    avatar: r.avatar || null,
    created_at: r.created_at,
  }));
}

export async function listPolls(limit = 20) {
  const sql = getDb();
  await ensurePollTables(sql);
  const polls = await sql`SELECT * FROM polls ORDER BY created_at DESC LIMIT ${limit}`;
  const out = [];
  for (const p of polls) {
    const options = Array.isArray(p.options) ? p.options : JSON.parse(p.options || "[]");
    const counts = await countsFor(sql, p.id, options.length);
    const voters = await listPollVoters(p.id);
    out.push({ id: p.id, question: p.question, options, counts, voters, is_active: p.is_active, created_at: p.created_at, total: counts.reduce((a, b) => a + b, 0) });
  }
  return out;
}

export async function createPoll(question, options, createdBy) {
  const sql = getDb();
  await ensurePollTables(sql);
  const clean = (options || []).map((o) => String(o).trim()).filter(Boolean);
  if (!question || clean.length < 2) throw new Error("Se requiere una pregunta y al menos 2 opciones");
  // Al crear una nueva, cerramos las anteriores (una activa a la vez)
  await sql`UPDATE polls SET is_active = FALSE WHERE is_active = TRUE`;
  const [row] = await sql`
    INSERT INTO polls (question, options, created_by)
    VALUES (${question}, ${JSON.stringify(clean)}, ${createdBy || null})
    RETURNING id
  `;
  return row.id;
}

export async function closePoll(pollId) {
  const sql = getDb();
  await ensurePollTables(sql);
  await sql`UPDATE polls SET is_active = FALSE WHERE id = ${pollId}`;
}
