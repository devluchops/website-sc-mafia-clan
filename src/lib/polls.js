import { getDb } from "@/lib/db";

// Votaciones / encuestas internas del clan.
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
      discord_id TEXT NOT NULL,
      option_index INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (poll_id, discord_id)
    )
  `;
}

async function countsFor(sql, pollId, optionsLen) {
  const rows = await sql`
    SELECT option_index, COUNT(*)::int AS n
    FROM poll_votes WHERE poll_id = ${pollId}
    GROUP BY option_index
  `;
  const counts = Array(optionsLen).fill(0);
  for (const r of rows) {
    if (r.option_index >= 0 && r.option_index < optionsLen) counts[r.option_index] = r.n;
  }
  return counts;
}

// La encuesta activa más reciente (+ conteos + mi voto)
export async function getActivePoll(discordId) {
  const sql = getDb();
  await ensurePollTables(sql);
  const [poll] = await sql`
    SELECT * FROM polls WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1
  `;
  if (!poll) return null;
  const options = Array.isArray(poll.options) ? poll.options : JSON.parse(poll.options || "[]");
  const counts = await countsFor(sql, poll.id, options.length);
  let myVote = null;
  if (discordId) {
    const [v] = await sql`
      SELECT option_index FROM poll_votes WHERE poll_id = ${poll.id} AND discord_id = ${discordId} LIMIT 1
    `;
    myVote = v ? v.option_index : null;
  }
  return { id: poll.id, question: poll.question, options, counts, myVote, total: counts.reduce((a, b) => a + b, 0) };
}

export async function votePoll(pollId, discordId, optionIndex) {
  const sql = getDb();
  await ensurePollTables(sql);
  const [poll] = await sql`SELECT options, is_active FROM polls WHERE id = ${pollId} LIMIT 1`;
  if (!poll) throw new Error("Encuesta no encontrada");
  if (!poll.is_active) throw new Error("La encuesta está cerrada");
  const options = Array.isArray(poll.options) ? poll.options : JSON.parse(poll.options || "[]");
  if (optionIndex < 0 || optionIndex >= options.length) throw new Error("Opción inválida");
  await sql`
    INSERT INTO poll_votes (poll_id, discord_id, option_index)
    VALUES (${pollId}, ${discordId}, ${optionIndex})
    ON CONFLICT (poll_id, discord_id)
    DO UPDATE SET option_index = ${optionIndex}, created_at = NOW()
  `;
  return await getActivePoll(discordId);
}

export async function listPolls(limit = 20) {
  const sql = getDb();
  await ensurePollTables(sql);
  const polls = await sql`SELECT * FROM polls ORDER BY created_at DESC LIMIT ${limit}`;
  const out = [];
  for (const p of polls) {
    const options = Array.isArray(p.options) ? p.options : JSON.parse(p.options || "[]");
    const counts = await countsFor(sql, p.id, options.length);
    out.push({ id: p.id, question: p.question, options, counts, is_active: p.is_active, created_at: p.created_at, total: counts.reduce((a, b) => a + b, 0) });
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
