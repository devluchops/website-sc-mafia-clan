import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getRulesAccepted, acceptRules } from "@/lib/rulesAcceptance";

export const dynamic = "force-dynamic";

// GET -> estado de aceptación del miembro logueado + las reglas actuales.
// Si no es un miembro autenticado, no aplica el gate (accepted: true).
export async function GET() {
  const session = await getServerSession(authOptions);
  const memberId = session?.user?.memberId;

  if (!session || !memberId) {
    return NextResponse.json({ applicable: false, accepted: true, rules: [] });
  }

  const acceptedAt = await getRulesAccepted(memberId);

  let rules = [];
  try {
    const sql = getDb();
    rules = await sql`
      SELECT id, category, title, description, order_index
      FROM clan_rules
      ORDER BY order_index ASC
    `;
  } catch (_e) {
    rules = [];
  }

  return NextResponse.json({
    applicable: true,
    accepted: !!acceptedAt,
    acceptedAt: acceptedAt || null,
    rules,
  });
}

// POST -> el miembro acepta las reglas.
export async function POST() {
  const session = await getServerSession(authOptions);
  const memberId = session?.user?.memberId;

  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  if (!memberId) {
    return NextResponse.json(
      { error: "Solo los miembros del clan pueden aceptar las reglas" },
      { status: 403 }
    );
  }

  const acceptedAt = await acceptRules(memberId);
  return NextResponse.json({ ok: true, accepted: true, acceptedAt });
}
