import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActivePoll, votePoll } from "@/lib/polls";

export const dynamic = "force-dynamic";

// GET -> encuesta activa + conteos + mi voto
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const discordId = session?.user?.discordId || null;
    const poll = await getActivePoll(discordId);
    return NextResponse.json({ poll, authenticated: !!discordId });
  } catch (error) {
    return NextResponse.json({ poll: null, error: error.message });
  }
}

// POST { pollId, optionIndex } -> votar (requiere sesión)
export async function POST(request) {
  const session = await getServerSession(authOptions);
  const discordId = session?.user?.discordId;
  if (!discordId) {
    return NextResponse.json({ error: "Inicia sesión para votar" }, { status: 401 });
  }
  try {
    const { pollId, optionIndex } = await request.json();
    const poll = await votePoll(parseInt(pollId, 10), discordId, parseInt(optionIndex, 10));
    return NextResponse.json({ ok: true, poll });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
