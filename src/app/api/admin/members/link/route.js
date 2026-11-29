import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateLinkToken } from "@/lib/memberLink";

export const dynamic = "force-dynamic";

// POST { memberId } -> genera el link de acceso del miembro (solo admin/gestor de miembros)
export async function POST(request) {
  const session = await getServerSession(authOptions);
  const p = session?.user?.permissions;
  if (!p?.is_admin && !p?.can_manage_members) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const { memberId } = await request.json();
    if (!memberId) return NextResponse.json({ error: "memberId requerido" }, { status: 400 });
    const token = await generateLinkToken(memberId);
    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://clanmafia.devluchops.space";
    return NextResponse.json({ ok: true, token, url: `${base}/vincular?token=${token}` });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
