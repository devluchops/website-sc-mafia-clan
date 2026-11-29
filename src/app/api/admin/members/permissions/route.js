import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const CAPS = [
  "is_admin", "can_publish_blog", "can_publish_videos", "can_publish_events",
  "can_edit_rules", "can_manage_members", "can_manage_permissions", "can_manage_build_orders",
];

function allowed(session) {
  const p = session?.user?.permissions;
  return p?.is_admin || p?.can_manage_permissions;
}

async function findMember(sql, memberId) {
  const [m] = await sql`SELECT id, discord_id, social_discord, name FROM members WHERE id = ${memberId} LIMIT 1`;
  return m || null;
}

// Encuentra la fila de permisos del miembro, sin importar cómo esté keyed
// (member_id, discord_id o discord_username).
async function findPermRow(sql, member) {
  const [row] = await sql`
    SELECT * FROM user_permissions
    WHERE member_id = ${member.id}
       OR discord_id = ${member.discord_id || "__none__"}
       OR discord_username = ${member.social_discord || "__none__"}
    ORDER BY (member_id IS NOT NULL) DESC, (discord_id IS NOT NULL) DESC
    LIMIT 1`;
  return row || null;
}

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const memberId = parseInt(new URL(request.url).searchParams.get("memberId"), 10);
    const sql = getDb();
    const member = await findMember(sql, memberId);
    if (!member) return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });
    const row = await findPermRow(sql, member);
    const permissions = {};
    for (const c of CAPS) permissions[c] = row ? !!row[c] : false;
    return NextResponse.json({ permissions });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const { memberId, permissions } = await request.json();
    const sql = getDb();
    const member = await findMember(sql, memberId);
    if (!member) return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });

    const v = {};
    for (const c of CAPS) v[c] = !!(permissions && permissions[c]);

    const existing = await findPermRow(sql, member);
    if (existing) {
      // Actualiza la fila existente y la ancla al member_id (migra/consolida).
      await sql`
        UPDATE user_permissions SET
          member_id = ${member.id},
          discord_username = COALESCE(discord_username, ${member.social_discord || null}),
          discord_id = COALESCE(discord_id, ${member.discord_id || null}),
          is_admin = ${v.is_admin},
          can_publish_blog = ${v.can_publish_blog},
          can_publish_videos = ${v.can_publish_videos},
          can_publish_events = ${v.can_publish_events},
          can_edit_rules = ${v.can_edit_rules},
          can_manage_members = ${v.can_manage_members},
          can_manage_permissions = ${v.can_manage_permissions},
          can_manage_build_orders = ${v.can_manage_build_orders},
          updated_at = NOW()
        WHERE id = ${existing.id}`;
    } else {
      await sql`
        INSERT INTO user_permissions
          (member_id, discord_username, discord_id, is_admin, can_publish_blog, can_publish_videos,
           can_publish_events, can_edit_rules, can_manage_members, can_manage_permissions, can_manage_build_orders)
        VALUES
          (${member.id}, ${member.social_discord || null}, ${member.discord_id || null},
           ${v.is_admin}, ${v.can_publish_blog}, ${v.can_publish_videos}, ${v.can_publish_events},
           ${v.can_edit_rules}, ${v.can_manage_members}, ${v.can_manage_permissions}, ${v.can_manage_build_orders})`;
    }
    return NextResponse.json({ ok: true, permissions: v });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
