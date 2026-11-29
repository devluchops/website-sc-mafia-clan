import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { listPolls, createPoll, closePoll } from "@/lib/polls";
import { sendPushToAll } from "@/lib/push";

export const dynamic = "force-dynamic";

function allowed(session) {
  const p = session?.user?.permissions;
  return p?.is_admin || p?.can_publish_events;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const polls = await listPolls(20);
    return NextResponse.json({ polls });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!allowed(session)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const body = await request.json();
    const createdBy = session.user?.discordUsername || session.user?.name || "admin";
    if (body.action === "close") {
      await closePoll(parseInt(body.pollId, 10));
      return NextResponse.json({ ok: true });
    }
    // crear
    const id = await createPoll(body.question, body.options, createdBy);

    // Notificación a todos (opcional; por defecto sí). Lleva a Inicio donde está la encuesta.
    if (body.notify !== false) {
      try {
        await sendPushToAll(
          {
            title: "Nueva votación del clan 🗳️",
            body: String(body.question || "Entra y vota").slice(0, 140),
            url: "/",
            tag: `poll-${id}`,
          },
          { kind: "encuesta", sentBy: createdBy }
        );
      } catch (e) {
        console.error("Push de encuesta falló:", e.message);
      }
    }

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
