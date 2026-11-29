import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

// Resumen de finanzas SOLO para socios y admins.
export async function GET() {
  const session = await getServerSession(authOptions);
  const u = session?.user;
  const canView = (Array.isArray(u?.roles) && u.roles.includes("socio")) || u?.permissions?.is_admin;
  if (!canView) {
    return NextResponse.json({ error: "Solo socios y administradores" }, { status: 403 });
  }
  try {
    const sql = getDb();
    // Si la tabla no existe todavía, devolvemos ceros sin romper.
    await sql`CREATE TABLE IF NOT EXISTS clan_finance (
      id SERIAL PRIMARY KEY,
      kind VARCHAR(10) NOT NULL,
      category VARCHAR(60),
      concept VARCHAR(200),
      amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      tx_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )`;

    const year = new Date().getFullYear();
    const [tot] = await sql`
      SELECT
        COALESCE(SUM(CASE WHEN kind = 'income'  THEN amount ELSE 0 END), 0)::float AS income,
        COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0)::float AS expense
      FROM clan_finance
    `;
    const [yr] = await sql`
      SELECT
        COALESCE(SUM(CASE WHEN kind = 'income'  THEN amount ELSE 0 END), 0)::float AS income,
        COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0)::float AS expense
      FROM clan_finance
      WHERE EXTRACT(YEAR FROM tx_date) = ${year}
    `;
    const balance = (tot?.income || 0) - (tot?.expense || 0);
    return NextResponse.json({
      balance,
      total: { income: tot?.income || 0, expense: tot?.expense || 0 },
      year,
      yearTotals: { income: yr?.income || 0, expense: yr?.expense || 0 },
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
