import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { listRoles, getMemberRoleKeys, setMemberRoles, createRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

function allowed(session) {
  const p = session?.user?.permissions;
  return p?.is_admin || p?.can_manage_members;
}

// GET: todos los roles (+ los del miembro si se pasa ?memberId=)
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const memberId = parseInt(new URL(request.url).searchParams.get("memberId"), 10);
    const roles = await listRoles();
    const memberRoles = memberId ? await getMemberRoleKeys(memberId) : [];
    return NextResponse.json({ roles, memberRoles });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST: setear roles de un miembro { memberId, roleKeys } o crear rol { action:"create", key, label }
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const body = await request.json();
    if (body.action === "create") {
      const roles = await createRole(body.key, body.label);
      return NextResponse.json({ ok: true, roles });
    }
    if (!body.memberId) return NextResponse.json({ error: "memberId requerido" }, { status: 400 });
    const memberRoles = await setMemberRoles(parseInt(body.memberId, 10), body.roleKeys || []);
    return NextResponse.json({ ok: true, memberRoles });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
