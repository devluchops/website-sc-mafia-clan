"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

const GOLD = "#ffc24e";
const LINE = "rgba(255,255,255,0.08)";
const MUTED = "#8690a6";

export default function ActivePoll() {
  const { status } = useSession();
  const authed = status === "authenticated";
  const [poll, setPoll] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetch("/api/polls")
      .then((r) => r.json())
      .then((d) => setPoll(d.poll || null))
      .catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const vote = async (idx) => {
    if (!authed) { signIn(); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pollId: poll.id, optionIndex: idx }),
      });
      const d = await r.json();
      if (d.poll) setPoll(d.poll);
    } catch (_e) {} finally { setSaving(false); }
  };

  if (!poll) return null;

  const voted = poll.myVote !== null && poll.myVote !== undefined;
  const showResults = voted || !authed;
  const total = poll.total || 0;

  return (
    <section className="lz-band">
      <div className="lz-wrap" style={{ maxWidth: 760 }}>
        <div style={{ border: `1px solid ${LINE}`, borderRadius: 14, padding: 22, background: "rgba(255,255,255,0.02)" }}>
          <span style={{ fontFamily: "'Oxanium', sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD }}>
            Votación del clan
          </span>
          <h3 style={{ fontFamily: "'Oxanium', sans-serif", color: "#eef1f8", fontSize: 20, margin: "8px 0 16px", lineHeight: 1.25 }}>
            {poll.question}
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {poll.options.map((opt, i) => {
              const n = poll.counts[i] || 0;
              const pct = total > 0 ? Math.round((n / total) * 100) : 0;
              const mine = poll.myVote === i;
              return (
                <button
                  key={i}
                  onClick={() => vote(i)}
                  disabled={saving}
                  style={{
                    position: "relative",
                    overflow: "hidden",
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: 9,
                    border: `1.5px solid ${mine ? GOLD : LINE}`,
                    background: "rgba(255,255,255,0.03)",
                    cursor: saving ? "wait" : "pointer",
                    color: "#eef1f8",
                    fontFamily: "'Oxanium', sans-serif",
                    fontSize: 15,
                  }}
                >
                  {showResults && (
                    <span style={{ position: "absolute", inset: 0, width: `${pct}%`, background: mine ? "rgba(255,194,78,0.18)" : "rgba(255,255,255,0.06)", transition: "width 0.3s" }} aria-hidden="true" />
                  )}
                  <span style={{ position: "relative", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                    <span>{mine ? "✓ " : ""}{opt}</span>
                    {showResults && <span style={{ color: MUTED, fontSize: 13, fontWeight: 700 }}>{pct}% · {n}</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <p style={{ color: MUTED, fontSize: 12.5, marginTop: 14, marginBottom: 0 }}>
            {!authed ? (
              <>
                <button onClick={() => signIn()} style={{ background: "none", border: "none", color: GOLD, cursor: "pointer", font: "inherit", textDecoration: "underline", padding: 0 }}>Inicia sesión</button>{" "}para votar · {total} voto(s)
              </>
            ) : voted ? (
              <>Puedes cambiar tu voto cuando quieras · {total} voto(s)</>
            ) : (
              <>Elige una opción · {total} voto(s)</>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
