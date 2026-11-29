import { NextResponse } from "next/server";
import { getMemberByToken } from "@/lib/memberLink";

export const dynamic = "force-dynamic";

// Público: datos mínimos del miembro dueño de un token de vinculación.
export async function GET(request) {
  try {
    const token = new URL(request.url).searchParams.get("token");
    const m = await getMemberByToken(token);
    if (!m) return NextResponse.json({ ok: false }, { status: 404 });
    return NextResponse.json({ ok: true, name: m.name, hasDiscord: !!m.discord_id, hasGoogle: !!m.google_sub });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
