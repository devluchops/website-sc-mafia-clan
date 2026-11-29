"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

const GOLD = "#ffc24e";
const LINE = "rgba(255,255,255,0.08)";
const MUTED = "#8690a6";
const GREEN = "#4ee08a";
const RED = "#e79a9a";

function money(n) {
  try { return "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  catch (_e) { return "S/ " + (n || 0); }
}

export default function MemberFinance() {
  const { data: session, status } = useSession();
  const roles = session?.user?.roles;
  const canView = !!((Array.isArray(roles) && roles.includes("socio")) || session?.user?.permissions?.is_admin);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (status !== "authenticated" || !canView) return;
    fetch("/api/finance/summary")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!d.error) setData(d); })
      .catch(() => setFailed(true));
  }, [status, canView]);

  // Solo visible para socios y admins
  if (!canView || failed || !data) return null;

  const balance = data.balance || 0;

  return (
    <section className="lz-band">
      <div className="lz-wrap" style={{ maxWidth: 760 }}>
        <div style={{ border: `1px solid ${LINE}`, borderRadius: 14, padding: 22, background: "rgba(255,255,255,0.02)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <span style={{ fontFamily: "'Oxanium', sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD }}>
              Finanzas del clan
            </span>
            <span style={{ fontSize: 10, color: MUTED, border: `1px solid ${LINE}`, borderRadius: 999, padding: "2px 8px" }}>
              solo miembros
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            <div style={{ textAlign: "center", padding: "14px 10px", borderRadius: 10, border: `1px solid ${LINE}` }}>
              <div style={{ color: MUTED, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>Balance</div>
              <div style={{ color: balance >= 0 ? GREEN : RED, fontFamily: "'Oxanium', sans-serif", fontWeight: 800, fontSize: 22, marginTop: 4 }}>{money(balance)}</div>
            </div>
            <div style={{ textAlign: "center", padding: "14px 10px", borderRadius: 10, border: `1px solid ${LINE}` }}>
              <div style={{ color: MUTED, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>Ingresos ({data.year})</div>
              <div style={{ color: GREEN, fontFamily: "'Oxanium', sans-serif", fontWeight: 800, fontSize: 18, marginTop: 4 }}>{money(data.yearTotals?.income)}</div>
            </div>
            <div style={{ textAlign: "center", padding: "14px 10px", borderRadius: 10, border: `1px solid ${LINE}` }}>
              <div style={{ color: MUTED, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>Gastos ({data.year})</div>
              <div style={{ color: RED, fontFamily: "'Oxanium', sans-serif", fontWeight: 800, fontSize: 18, marginTop: 4 }}>{money(data.yearTotals?.expense)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
