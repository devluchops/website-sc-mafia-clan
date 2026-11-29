import { getDb } from "@/lib/db";

// Asistencia a eventos: cada miembro logueado marca voy / talvez / novoy.
export async function ensureRsvpTable(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS event_rsvps (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL,
      discord_id TEXT NOT NULL,
      member_name TEXT,
      status VARCHAR(10) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (event_id, discord_id)
    )
  `;
}

const VALID = ["voy", "talvez", "novoy"];

export async function getRsvpCounts(eventId) {
  const sql = getDb();
  await ensureRsvpTable(sql);
  const rows = await sql`
    SELECT status, COUNT(*)::int AS n
    FROM event_rsvps
    WHERE event_id = ${eventId}
    GROUP BY status
  `;
  const counts = { voy: 0, talvez: 0, novoy: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

export async function getRsvpList(eventId) {
  const sql = getDb();
  await ensureRsvpTable(sql);
  return await sql`
    SELECT discord_id, member_name, status
    FROM event_rsvps
    WHERE event_id = ${eventId}
    ORDER BY status, member_name
  `;
}

export async function getMyRsvp(eventId, discordId) {
  if (!discordId) return null;
  const sql = getDb();
  await ensureRsvpTable(sql);
  const [row] = await sql`
    SELECT status FROM event_rsvps
    WHERE event_id = ${eventId} AND discord_id = ${discordId}
    LIMIT 1
  `;
  return row?.status || null;
}

export async function setRsvp(eventId, discordId, memberName, status) {
  if (!VALID.includes(status)) throw new Error("Estado inválido");
  const sql = getDb();
  await ensureRsvpTable(sql);
  await sql`
    INSERT INTO event_rsvps (event_id, discord_id, member_name, status)
    VALUES (${eventId}, ${discordId}, ${memberName || null}, ${status})
    ON CONFLICT (event_id, discord_id)
    DO UPDATE SET status = ${status}, member_name = ${memberName || null}, updated_at = NOW()
  `;
  return await getRsvpCounts(eventId);
}
