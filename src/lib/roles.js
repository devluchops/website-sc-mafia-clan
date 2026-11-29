import { getDb } from "@/lib/db";

// Roles del clan (muchos-a-muchos con members). Son "grupos" del clan,
// distintos de los permisos de admin (capacidades). Un miembro puede tener varios.
export const DEFAULT_ROLES = [
  { key: "socio", label: "Socio" },
  { key: "veterano", label: "Veterano" },
  { key: "streamer", label: "Streamer" },
  { key: "caster", label: "Caster" },
];

export async function ensureRolesTables(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS roles (
      id SERIAL PRIMARY KEY,
      key VARCHAR(40) UNIQUE NOT NULL,
      label VARCHAR(80) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS member_roles (
      member_id INTEGER NOT NULL,
      role_id INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (member_id, role_id)
    )
  `;
  for (const r of DEFAULT_ROLES) {
    await sql`INSERT INTO roles (key, label) VALUES (${r.key}, ${r.label}) ON CONFLICT (key) DO NOTHING`;
  }
}

export async function listRoles() {
  const sql = getDb();
  await ensureRolesTables(sql);
  return await sql`SELECT id, key, label FROM roles ORDER BY label`;
}

export async function getMemberRoleKeys(memberId) {
  if (!memberId) return [];
  const sql = getDb();
  // Camino rápido: no corremos DDL en cada sesión. Si las tablas aún no existen,
  // las creamos una vez y devolvemos vacío.
  try {
    const rows = await sql`
      SELECT r.key
      FROM member_roles mr
      JOIN roles r ON r.id = mr.role_id
      WHERE mr.member_id = ${memberId}
      ORDER BY r.label
    `;
    return rows.map((r) => r.key);
  } catch (_e) {
    try { await ensureRolesTables(sql); } catch (_e2) {}
    return [];
  }
}

export async function setMemberRoles(memberId, roleKeys) {
  const sql = getDb();
  await ensureRolesTables(sql);
  await sql`DELETE FROM member_roles WHERE member_id = ${memberId}`;
  const keys = Array.from(new Set((roleKeys || []).filter(Boolean)));
  for (const key of keys) {
    const [role] = await sql`SELECT id FROM roles WHERE key = ${key} LIMIT 1`;
    if (role) {
      await sql`
        INSERT INTO member_roles (member_id, role_id)
        VALUES (${memberId}, ${role.id})
        ON CONFLICT DO NOTHING
      `;
    }
  }
  return await getMemberRoleKeys(memberId);
}

// Crea un rol nuevo (key en minúsculas, sin espacios).
export async function createRole(key, label) {
  const sql = getDb();
  await ensureRolesTables(sql);
  const k = String(key || "").trim().toLowerCase().replace(/\s+/g, "-");
  if (!k) throw new Error("key requerida");
  await sql`INSERT INTO roles (key, label) VALUES (${k}, ${label || k}) ON CONFLICT (key) DO NOTHING`;
  return await listRoles();
}
