import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getRsvpCounts, getMyRsvp, setRsvp } from "@/lib/rsvp";

export const dynamic = "force-dynamic";

// GET ?eventId=123  -> { counts, mine }
export async function GET(request) {
  try {
    const eventId = parseInt(new URL(request.url).searchParams.get("eventId"), 10);
    if (!eventId) return NextResponse.json({ error: "eventId requerido" }, { status: 400 });

    const session = await getServerSession(authOptions);
    const memberId = session?.user?.memberId || null;

    const [counts, mine] = await Promise.all([
      getRsvpCounts(eventId),
      getMyRsvp(eventId, memberId),
    ]);
    return NextResponse.json({ counts, mine, authenticated: !!session, isMember: !!memberId });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST { eventId, status }  -> requiere sesión + ser miembro
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Inicia sesión para confirmar asistencia" }, { status: 401 });
  }
  const memberId = session.user?.memberId;
  if (!memberId) {
    return NextResponse.json({ error: "Solo los miembros del clan pueden confirmar asistencia" }, { status: 403 });
  }
  try {
    const { eventId, status } = await request.json();
    if (!eventId) return NextResponse.json({ error: "eventId requerido" }, { status: 400 });
    const name = session.user?.name || session.user?.discordUsername || "Miembro";
    const counts = await setRsvp(parseInt(eventId, 10), memberId, name, status);
    const mine = await getMyRsvp(parseInt(eventId, 10), memberId);
    return NextResponse.json({ ok: true, counts, mine });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
