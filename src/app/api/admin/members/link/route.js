import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateLinkToken, getOrCreateLinkToken } from "@/lib/memberLink";

export const dynamic = "force-dynamic";

// POST { memberId, regenerate? } -> link de acceso del miembro (solo admin/gestor de miembros)
// Por defecto REUTILIZA el token existente (no invalida links ya enviados).
// Con regenerate:true crea uno nuevo (invalida el anterior) — acción explícita.
export async function POST(request) {
  const session = await getServerSession(authOptions);
  const p = session?.user?.permissions;
  if (!p?.is_admin && !p?.can_manage_members) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const { memberId, regenerate } = await request.json();
    if (!memberId) return NextResponse.json({ error: "memberId requerido" }, { status: 400 });
    const token = regenerate === true
      ? await generateLinkToken(memberId)
      : await getOrCreateLinkToken(memberId);
    // .trim() + quitar "/" final: evita que un salto de línea/espacio en la env var
    // parta la URL (WhatsApp solo linkeaba el dominio).
    const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://clanmafia.devluchops.space").trim().replace(/\/+$/, "");
    return NextResponse.json({ ok: true, token, url: `${base}/vincular?token=${token}` });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
