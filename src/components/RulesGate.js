"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

// Gate de aceptación de reglas.
// Se muestra SOLO a miembros autenticados que todavía no aceptaron las reglas
// del clan. Es bloqueante: la única salida es aceptar (tras leer hasta el final)
// o cerrar sesión. No cambia el roster; al aceptar se guarda la fecha.

const gold = "#ffc24e";
const goldHi = "#ffd87a";
const bg = "#090a0f";
const cardBg = "#141826";
const border = "#242a38";
const textLight = "#eef1f8";
const textBody = "#d4c5a0";
const textMuted = "#8690a6";

export default function RulesGate() {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState([]);
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const scrollRef = useRef(null);

  const memberId = session?.user?.memberId;
  const isMember = !!session?.user?.isMember && !!memberId;

  // Consultar estado de aceptación cuando hay un miembro logueado.
  useEffect(() => {
    if (status !== "authenticated" || !isMember) {
      setOpen(false);
      return;
    }
    let cancelled = false;
    fetch("/api/me/rules-acceptance", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d && d.applicable && d.accepted === false) {
          setRules(Array.isArray(d.rules) ? d.rules : []);
          setOpen(true);
        } else {
          setOpen(false);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, isMember, memberId]);

  // Si las reglas caben sin scroll, habilitar de una vez.
  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
    if (atEnd) setScrolledToEnd(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    // Esperar al render del contenido para medir.
    const t = setTimeout(checkScroll, 60);
    return () => clearTimeout(t);
  }, [open, rules, checkScroll]);

  const accept = async () => {
    if (!scrolledToEnd || !checked || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/me/rules-acceptance", { method: "POST" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo guardar la aceptación");
      }
      setOpen(false);
    } catch (e) {
      setError(e.message || "No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  // No interferir con el panel admin ni el login.
  if (pathname && (pathname.startsWith("/admin") || pathname.startsWith("/login"))) return null;
  if (!open) return null;

  // Agrupar por categoría (como la sección pública de Reglas).
  const categories = rules.reduce((acc, rule) => {
    const cat = rule.category || "Reglas";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(rule);
    return acc;
  }, {});

  const canAccept = scrolledToEnd && checked && !saving;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reglas del clan"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 4000,
        background: "rgba(0,0,0,0.9)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 560,
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          background: bg,
          border: `1.5px solid ${border}`,
          borderRadius: 14,
          boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
          overflow: "hidden",
        }}
      >
        {/* Encabezado */}
        <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${border}` }}>
          <h2
            style={{
              fontFamily: "'Oxanium', sans-serif",
              fontSize: 20,
              fontWeight: 700,
              color: gold,
              margin: 0,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            Reglas del clan
          </h2>
          <p style={{ color: textMuted, fontSize: 13, margin: "8px 0 0", lineHeight: 1.5 }}>
            Bienvenido a MAFIA. Antes de continuar, lee las reglas hasta el final y acéptalas.
          </p>
        </div>

        {/* Reglas (scrolleable, obligatorio llegar al final) */}
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "16px 22px",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {rules.length === 0 ? (
            <p style={{ color: textMuted, fontSize: 14 }}>No hay reglas publicadas.</p>
          ) : (
            Object.entries(categories).map(([category, catRules]) => (
              <div key={category} style={{ marginBottom: 18 }}>
                <h3
                  style={{
                    fontFamily: "'Oxanium', sans-serif",
                    fontSize: 15,
                    fontWeight: 700,
                    color: gold,
                    margin: "0 0 12px",
                    letterSpacing: 1.5,
                    textTransform: "uppercase",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <span style={{ width: 4, height: 18, background: gold, borderRadius: 2 }} />
                  {category}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {catRules.map((rule, i) => (
                    <div
                      key={rule.id || i}
                      style={{
                        background: cardBg,
                        border: `1px solid ${border}`,
                        borderRadius: 8,
                        padding: 14,
                        display: "flex",
                        gap: 12,
                        alignItems: "flex-start",
                      }}
                    >
                      <span
                        style={{
                          minWidth: 28,
                          height: 28,
                          background: "rgba(255,194,78,0.15)",
                          border: `2px solid ${gold}`,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontFamily: "'Oxanium', sans-serif",
                          fontSize: 13,
                          fontWeight: 700,
                          color: gold,
                          flexShrink: 0,
                        }}
                      >
                        {i + 1}
                      </span>
                      <div style={{ flex: 1 }}>
                        {rule.title && (
                          <h4
                            style={{
                              fontFamily: "'Oxanium', sans-serif",
                              fontSize: 15,
                              fontWeight: 600,
                              color: textLight,
                              margin: "0 0 6px",
                            }}
                          >
                            {rule.title}
                          </h4>
                        )}
                        {rule.description && (
                          <p style={{ fontSize: 13.5, color: textBody, lineHeight: 1.6, margin: 0 }}>
                            {rule.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pie: aceptación */}
        <div style={{ padding: "14px 22px 18px", borderTop: `1px solid ${border}`, background: "#0c0e15" }}>
          {!scrolledToEnd && (
            <p style={{ color: textMuted, fontSize: 12, margin: "0 0 12px", textAlign: "center" }}>
              Desliza hasta el final de las reglas para poder aceptar.
            </p>
          )}

          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              cursor: scrolledToEnd ? "pointer" : "not-allowed",
              opacity: scrolledToEnd ? 1 : 0.5,
              marginBottom: 14,
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={!scrolledToEnd}
              onChange={(e) => setChecked(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: gold, marginTop: 1, flexShrink: 0 }}
            />
            <span style={{ fontSize: 13.5, color: textLight, lineHeight: 1.5 }}>
              He leído y <strong>acepto las reglas y condiciones</strong> del Clan MAFIA.
            </span>
          </label>

          {error && (
            <p style={{ color: "#ff8a8a", fontSize: 12.5, margin: "0 0 12px", textAlign: "center" }}>
              {error}
            </p>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              style={{
                flex: "0 0 auto",
                padding: "11px 16px",
                background: "transparent",
                border: `1px solid ${border}`,
                borderRadius: 8,
                color: textMuted,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Salir
            </button>
            <button
              onClick={accept}
              disabled={!canAccept}
              style={{
                flex: 1,
                padding: "11px 16px",
                background: canAccept ? `linear-gradient(180deg, ${goldHi}, ${gold})` : "#2a2f3d",
                border: "none",
                borderRadius: 8,
                color: canAccept ? "#141010" : textMuted,
                fontSize: 14,
                fontWeight: 700,
                fontFamily: "'Oxanium', sans-serif",
                letterSpacing: 0.5,
                cursor: canAccept ? "pointer" : "not-allowed",
              }}
            >
              {saving ? "Guardando…" : "Acepto las reglas"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
