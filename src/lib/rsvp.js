import { getDb } from "@/lib/db";

// Asistencia a eventos: cada miembro logueado marca voy / talvez / novoy.
// Se ancla al MIEMBRO (member_id), no a discord_id, para que funcione con
// cualquier proveedor (Google o Discord).
export async function ensureRsvpTable(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS event_rsvps (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL,
      discord_id TEXT,
      member_name TEXT,
      status VARCHAR(10) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (event_id, discord_id)
    )
  `;
  // Migración a member_id (idempotente)
  await sql`ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS member_id INTEGER`;
  await sql`ALTER TABLE event_rsvps ALTER COLUMN discord_id DROP NOT NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS event_rsvps_event_member_uidx ON event_rsvps (event_id, member_id)`;
  await sql`
    UPDATE event_rsvps er
    SET member_id = m.id
    FROM members m
    WHERE er.member_id IS NULL AND er.discord_id IS NOT NULL AND er.discord_id = m.discord_id
  `;
}

const VALID = ["voy", "talvez", "novoy"];

export async function getRsvpCounts(eventId) {
  const sql = getDb();
  await ensureRsvpTable(sql);
  const rows = await sql`
    SELECT status, COUNT(*)::int AS n
    FROM event_rsvps
    WHERE event_id = ${eventId} AND member_id IS NOT NULL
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
    SELECT er.member_id, COALESCE(m.name, er.member_name) AS member_name, er.status
    FROM event_rsvps er
    LEFT JOIN members m ON m.id = er.member_id
    WHERE er.event_id = ${eventId} AND er.member_id IS NOT NULL
    ORDER BY er.status, member_name
  `;
}

export async function getMyRsvp(eventId, memberId) {
  if (!memberId) return null;
  const sql = getDb();
  await ensureRsvpTable(sql);
  const [row] = await sql`
    SELECT status FROM event_rsvps
    WHERE event_id = ${eventId} AND member_id = ${memberId}
    LIMIT 1
  `;
  return row?.status || null;
}

export async function setRsvp(eventId, memberId, memberName, status) {
  if (!VALID.includes(status)) throw new Error("Estado inválido");
  if (!memberId) throw new Error("Debes ser miembro para confirmar asistencia");
  const sql = getDb();
  await ensureRsvpTable(sql);
  await sql`
    INSERT INTO event_rsvps (event_id, member_id, member_name, status)
    VALUES (${eventId}, ${memberId}, ${memberName || null}, ${status})
    ON CONFLICT (event_id, member_id)
    DO UPDATE SET status = ${status}, member_name = ${memberName || null}, updated_at = NOW()
  `;
  return await getRsvpCounts(eventId);
}
