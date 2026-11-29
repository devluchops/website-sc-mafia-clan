import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, LINK_COOKIE } from "@/lib/auth";
import { generateLinkToken } from "@/lib/memberLink";

export const dynamic = "force-dynamic";

// POST -> prepara la vinculación del SEGUNDO proveedor para el miembro logueado.
// Genera un token propio y lo deja en una cookie para que el signIn lo use.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.memberId) {
    return NextResponse.json({ error: "Solo miembros reconocidos" }, { status: 401 });
  }
  try {
    const token = await generateLinkToken(session.user.memberId);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(LINK_COOKIE, token, {
      path: "/",
      maxAge: 600,
      sameSite: "lax",
      httpOnly: true,
    });
    return res;
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
