import { getDb } from "@/lib/db";

// Aceptación de reglas del clan.
// Cada miembro autenticado debe aceptar las reglas UNA vez (gate al loguearse).
// Se ancla al miembro (member_id) y solo se guarda la fecha: NO cambia el roster
// ni oculta a nadie. Patrón idempotente (ADD COLUMN IF NOT EXISTS).
export async function ensureRulesAcceptanceColumn(sql) {
  await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS rules_accepted_at TIMESTAMP`;
}

// Devuelve el timestamp de aceptación, o null si el miembro aún no aceptó.
export async function getRulesAccepted(memberId) {
  if (!memberId) return null;
  const sql = getDb();
  await ensureRulesAcceptanceColumn(sql);
  const [row] = await sql`SELECT rules_accepted_at FROM members WHERE id = ${memberId} LIMIT 1`;
  return row?.rules_accepted_at || null;
}

// Marca la aceptación. No sobreescribe la primera vez (COALESCE).
export async function acceptRules(memberId) {
  if (!memberId) throw new Error("Se requiere un miembro");
  const sql = getDb();
  await ensureRulesAcceptanceColumn(sql);
  await sql`
    UPDATE members
    SET rules_accepted_at = COALESCE(rules_accepted_at, NOW())
    WHERE id = ${memberId}
  `;
  const [row] = await sql`SELECT rules_accepted_at FROM members WHERE id = ${memberId} LIMIT 1`;
  return row?.rules_accepted_at || null;
}
