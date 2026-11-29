import crypto from "crypto";
import { getDb } from "@/lib/db";

// Columnas necesarias para vincular proveedores (Discord/Google) a un miembro.
// Idempotente: se puede llamar siempre.
export async function ensureLinkColumns(sql) {
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS discord_id TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS social_discord TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS email TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS google_sub TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS google_email TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS link_token TEXT`;
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS linked_at TIMESTAMP`;
}

// Genera (o regenera) el token del link de acceso de un miembro y lo devuelve.
// OJO: esto INVALIDA cualquier link anterior del miembro. Para el uso normal
// (copiar el link) usar getOrCreateLinkToken, que reutiliza el existente.
export async function generateLinkToken(memberId) {
  const sql = getDb();
  await ensureLinkColumns(sql);
  const token = crypto.randomBytes(12).toString("base64url");
  await sql`UPDATE members SET link_token = ${token}, updated_at = NOW() WHERE id = ${memberId}`;
  return token;
}

// Devuelve el token existente del miembro; solo genera uno nuevo si no tiene.
// Así copiar el link varias veces NO invalida el que ya se envió.
export async function getOrCreateLinkToken(memberId) {
  const sql = getDb();
  await ensureLinkColumns(sql);
  const [m] = await sql`SELECT link_token FROM members WHERE id = ${memberId} LIMIT 1`;
  if (m && m.link_token) return m.link_token;
  return generateLinkToken(memberId);
}

// Datos mínimos y públicos de un miembro a partir de su token (para la página /vincular).
export async function getMemberByToken(token) {
  if (!token) return null;
  const sql = getDb();
  await ensureLinkColumns(sql);
  const [m] = await sql`SELECT id, name, discord_id, google_sub FROM members WHERE link_token = ${token} LIMIT 1`;
  return m || null;
}

// Vincula un proveedor al miembro dueño del token. Evita duplicados
// (que ese Discord/Google ya esté en otro miembro).
// ids = { discordId, discordUsername, email, googleSub }
export async function linkProviderByToken(token, provider, ids) {
  if (!token) return { ok: false, reason: "token" };
  const sql = getDb();
  await ensureLinkColumns(sql);
  const [member] = await sql`SELECT id FROM members WHERE link_token = ${token} LIMIT 1`;
  if (!member) return { ok: false, reason: "token" };

  if (provider === "discord") {
    if (!ids.discordId) return { ok: false, reason: "data", memberId: member.id };
    const [other] = await sql`SELECT id FROM members WHERE discord_id = ${ids.discordId} AND id <> ${member.id} LIMIT 1`;
    if (other) return { ok: false, reason: "dup", memberId: member.id };
    await sql`
      UPDATE members SET
        discord_id = ${ids.discordId},
        social_discord = COALESCE(NULLIF(social_discord, ''), ${ids.discordUsername || null}),
        email = COALESCE(NULLIF(email, ''), ${ids.email || null}),
        email_verified = TRUE,
        linked_at = NOW(), last_login_at = NOW(), updated_at = NOW()
      WHERE id = ${member.id}
    `;
    return { ok: true, memberId: member.id };
  }

  if (provider === "google") {
    const email = (ids.email || "").toLowerCase();
    if (!ids.googleSub && !email) return { ok: false, reason: "data", memberId: member.id };
    const [other] = await sql`
      SELECT id FROM members
      WHERE id <> ${member.id}
        AND (google_sub = ${ids.googleSub || "__none__"} OR LOWER(email) = ${email || "__none__"})
      LIMIT 1
    `;
    if (other) return { ok: false, reason: "dup", memberId: member.id };
    await sql`
      UPDATE members SET
        google_sub = ${ids.googleSub || null},
        google_email = ${ids.email || null},
        email = COALESCE(NULLIF(email, ''), ${ids.email || null}),
        email_verified = TRUE,
        linked_at = NOW(), last_login_at = NOW(), updated_at = NOW()
      WHERE id = ${member.id}
    `;
    return { ok: true, memberId: member.id };
  }

  return { ok: false, reason: "provider" };
}
