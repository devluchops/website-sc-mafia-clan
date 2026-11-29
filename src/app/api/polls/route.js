import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActivePoll, votePoll } from "@/lib/polls";

export const dynamic = "force-dynamic";

// GET -> encuesta activa + conteos + mi voto
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const memberId = session?.user?.memberId || null;
    const poll = await getActivePoll(memberId);
    return NextResponse.json({ poll, authenticated: !!session, isMember: !!memberId });
  } catch (error) {
    return NextResponse.json({ poll: null, error: error.message });
  }
}

// POST { pollId, optionIndex } -> votar (requiere sesión + ser miembro)
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Inicia sesión para votar" }, { status: 401 });
  }
  const memberId = session.user?.memberId;
  if (!memberId) {
    return NextResponse.json({ error: "Solo los miembros del clan pueden votar" }, { status: 403 });
  }
  try {
    const { pollId, optionIndex } = await request.json();
    const poll = await votePoll(parseInt(pollId, 10), memberId, parseInt(optionIndex, 10));
    return NextResponse.json({ ok: true, poll });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
