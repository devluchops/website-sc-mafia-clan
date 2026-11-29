import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { saveSubscription } from "@/lib/push";

export async function POST(request) {
  try {
    const body = await request.json();
    const subscription = body.subscription || body; // compat: acepta {subscription, topics} o la suscripción cruda
    const topics = body.topics;
    const userAgent = request.headers.get("user-agent") || null;

    // Si el usuario está logueado, vinculamos su member_id (y discord_id legacy)
    // para poder enviar notificaciones segmentadas por raza/rango.
    const session = await getServerSession(authOptions);
    const discordId = session?.user?.discordId || null;
    const memberId = session?.user?.memberId || null;

    await saveSubscription(subscription, userAgent, topics, discordId, memberId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }
}
