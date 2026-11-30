"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

// Gate de completar perfil.
// Bloqueante para miembros autenticados a los que les falte alguno de los datos
// obligatorios: fecha de cumpleaños, raza principal y teléfono. Aparece después
// del gate de reglas (z-index menor). La única salida sin completar es cerrar sesión.

const gold = "#ffc24e";
const goldHi = "#ffd87a";
const bg = "#090a0f";
const cardBg = "#141826";
const border = "#242a38";
const textLight = "#eef1f8";
const textMuted = "#8690a6";

const RACES = ["Protoss", "Terran", "Zerg"];

export default function ProfileGate() {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [member, setMember] = useState(null);
  const [birthDate, setBirthDate] = useState("");
  const [mainRace, setMainRace] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const memberId = session?.user?.memberId;
  const isMember = !!session?.user?.isMember && !!memberId;

  useEffect(() => {
    if (status !== "authenticated" || !isMember) {
      setOpen(false);
      return;
    }
    let cancelled = false;
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d || !d.member) return;
        const m = d.member;
        const faltan = !m.birth_date || !m.main_race || !m.phone;
        if (!faltan) {
          setOpen(false);
          return;
        }
        setMember(m);
        setBirthDate(m.birth_date ? String(m.birth_date).slice(0, 10) : "");
        setMainRace(m.main_race || "");
        setPhone(m.phone || "+51 ");
        setOpen(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, isMember, memberId]);

  const save = async () => {
    if (saving) return;
    const faltan = [];
    if (!birthDate) faltan.push("fecha de cumpleaños");
    if (!mainRace) faltan.push("raza principal");
    if (!phone || !phone.trim() || !/\d/.test(phone)) faltan.push("teléfono/WhatsApp");
    if (faltan.length) {
      setError("Completa: " + faltan.join(", ") + ".");
      return;
    }
    setSaving(true);
    setError("");
    try {
      // Mandar el perfil COMPLETO (el PUT sobrescribe con || null) para no borrar
      // avatar / redes / about_me existentes.
      const body = {
        about_me: member?.about_me || "",
        avatar: member?.avatar || "",
        phone: phone.trim(),
        birth_date: birthDate,
        main_race: mainRace,
        social_facebook: member?.social_facebook || "",
        social_discord: member?.social_discord || "",
        social_tiktok: member?.social_tiktok || "",
        social_kick: member?.social_kick || "",
        social_instagram: member?.social_instagram || "",
        social_twitter: member?.social_twitter || "",
        social_youtube: member?.social_youtube || "",
      };
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo guardar");
      }
      setOpen(false);
    } catch (e) {
      setError(e.message || "No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  // No interferir con admin, login, el flujo de vinculación, ni la página de perfil
  // (que ya tiene el formulario completo).
  if (
    pathname &&
    (pathname.startsWith("/admin") ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/vincular") ||
      pathname.startsWith("/profile"))
  ) {
    return null;
  }
  if (!open) return null;

  const labelStyle = { display: "block", color: textMuted, fontSize: 11, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 };
  const fieldStyle = {
    width: "100%",
    padding: "11px 12px",
    background: bg,
    border: `1px solid ${border}`,
    borderRadius: 8,
    color: textLight,
    fontSize: 14,
    outline: "none",
    WebkitAppearance: "none",
    appearance: "none",
    fontFamily: "inherit",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Completa tu perfil"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 3900,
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
          maxWidth: 440,
          maxHeight: "92vh",
          overflowY: "auto",
          background: bg,
          border: `1.5px solid ${border}`,
          borderRadius: 14,
          boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
          padding: "22px",
        }}
      >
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
          Completa tu perfil
        </h2>
        <p style={{ color: textMuted, fontSize: 13, margin: "8px 0 18px", lineHeight: 1.5 }}>
          Para entrar al clan necesitamos estos datos. No toma ni un minuto.
        </p>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>🎂 Fecha de cumpleaños</label>
          <input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            style={{ ...fieldStyle, textAlign: "left", height: 44 }}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>Raza principal</label>
          <select
            value={mainRace}
            onChange={(e) => setMainRace(e.target.value)}
            style={{
              ...fieldStyle,
              cursor: "pointer",
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23ffc24e' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 12px center",
              paddingRight: 36,
            }}
          >
            <option value="">-- Elige tu raza --</option>
            {RACES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={labelStyle}>📱 Teléfono / WhatsApp</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+51 999 999 999"
            style={fieldStyle}
          />
        </div>

        {error && (
          <p style={{ color: "#ff8a8a", fontSize: 12.5, margin: "0 0 14px" }}>{error}</p>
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
            onClick={save}
            disabled={saving}
            style={{
              flex: 1,
              padding: "11px 16px",
              background: saving ? "#2a2f3d" : `linear-gradient(180deg, ${goldHi}, ${gold})`,
              border: "none",
              borderRadius: 8,
              color: saving ? textMuted : "#141010",
              fontSize: 14,
              fontWeight: 700,
              fontFamily: "'Oxanium', sans-serif",
              letterSpacing: 0.5,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Guardando…" : "Guardar y continuar"}
          </button>
        </div>
      </div>
    </div>
  );
}
