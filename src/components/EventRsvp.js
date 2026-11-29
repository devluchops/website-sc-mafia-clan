"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

const OPTIONS = [
  { key: "voy", label: "Voy", color: "#4ee08a" },
  { key: "talvez", label: "Tal vez", color: "#ffc24e" },
  { key: "novoy", label: "No voy", color: "#e79a9a" },
];

export default function EventRsvp({ eventId, accent = "#ffc24e" }) {
  const { status } = useSession();
  const authed = status === "authenticated";
  const [counts, setCounts] = useState({ voy: 0, talvez: 0, novoy: 0 });
  const [mine, setMine] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/events/rsvp?eventId=${eventId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.counts) setCounts(d.counts);
        setMine(d.mine || null);
      })
      .catch(() => {});
  }, [eventId]);

  useEffect(() => { load(); }, [load]);

  const choose = async (key) => {
    if (!authed) { signIn(); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/events/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, status: key }),
      });
      const d = await r.json();
      if (d.counts) setCounts(d.counts);
      if (d.ok) setMine(d.mine);
    } catch (_e) {} finally { setSaving(false); }
  };

  const line = "rgba(255,255,255,0.08)";
  const muted = "#8690a6";

  return (
    <div style={{ marginTop: 28, padding: 18, borderRadius: 12, border: `1px solid ${line}`, background: "rgba(255,255,255,0.02)" }}>
      <div style={{ fontFamily: "'Oxanium', sans-serif", fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", textTransform: "uppercase", color: accent }}>
        ¿Vas a asistir?
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        {OPTIONS.map((o) => {
          const active = mine === o.key;
          return (
            <button
              key={o.key}
              onClick={() => choose(o.key)}
              disabled={saving}
              style={{
                flex: "1 1 90px",
                minWidth: 90,
                padding: "10px 12px",
                borderRadius: 8,
                cursor: saving ? "wait" : "pointer",
                fontFamily: "'Oxanium', sans-serif",
                fontWeight: 700,
                fontSize: 14,
                color: active ? "#0c0c0c" : o.color,
                background: active ? o.color : "rgba(255,255,255,0.03)",
                border: `1.5px solid ${active ? o.color : line}`,
                transition: "all 0.15s",
              }}
            >
              {o.label}
              <span style={{ display: "block", fontSize: 12, fontWeight: 600, opacity: 0.85, marginTop: 2 }}>
                {counts[o.key] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {!authed && (
        <p style={{ color: muted, fontSize: 12.5, marginTop: 12, marginBottom: 0 }}>
          <button onClick={() => signIn()} style={{ background: "none", border: "none", color: accent, cursor: "pointer", font: "inherit", textDecoration: "underline", padding: 0 }}>
            Inicia sesión
          </button>{" "}para confirmar tu asistencia.
        </p>
      )}
    </div>
  );
}
