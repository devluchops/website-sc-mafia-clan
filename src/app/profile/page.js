"use client";

import { useSession, signIn } from "next-auth/react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SocialIcons } from "@/components/SocialIcons";

// Theme colors
const gold = "#ffc24e";
const darkGold = "#242a38";
const cardBg = "#141826";
const textMuted = "#8690a6";
const textLight = "#eef1f8";
const bg = "#090a0f";

// Países para el teléfono (bandera + código). Enfocado en Latam + algunos globales.
const COUNTRIES = [
  { f: "🇵🇪", d: "+51", n: "Perú" },
  { f: "🇦🇷", d: "+54", n: "Argentina" },
  { f: "🇨🇱", d: "+56", n: "Chile" },
  { f: "🇨🇴", d: "+57", n: "Colombia" },
  { f: "🇲🇽", d: "+52", n: "México" },
  { f: "🇧🇴", d: "+591", n: "Bolivia" },
  { f: "🇪🇨", d: "+593", n: "Ecuador" },
  { f: "🇻🇪", d: "+58", n: "Venezuela" },
  { f: "🇵🇾", d: "+595", n: "Paraguay" },
  { f: "🇺🇾", d: "+598", n: "Uruguay" },
  { f: "🇧🇷", d: "+55", n: "Brasil" },
  { f: "🇪🇸", d: "+34", n: "España" },
  { f: "🇺🇸", d: "+1", n: "EE.UU." },
];

// Separa un teléfono guardado en { dial, local }
function splitPhone(phone) {
  const p = (phone || "").trim();
  if (!p) return { dial: "+51", local: "" };
  const byLen = [...COUNTRIES].sort((a, b) => b.d.length - a.d.length);
  for (const c of byLen) {
    if (p.startsWith(c.d)) return { dial: c.d, local: p.slice(c.d.length).replace(/^[\s-]+/, "") };
  }
  return { dial: "+51", local: p.replace(/^\+/, "") };
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [member, setMember] = useState(null);
  const [linking, setLinking] = useState(false);

  const linkProvider = async (provider) => {
    setLinking(true);
    setMessage("");
    try {
      const res = await fetch("/api/link/self", { method: "POST" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setMessage("❌ " + (d.error || "No se pudo preparar la vinculación"));
        setLinking(false);
        return;
      }
      signIn(provider, { callbackUrl: "/profile?vinculado=1" });
    } catch (_e) {
      setMessage("❌ Error al vincular");
      setLinking(false);
    }
  };

  const [formData, setFormData] = useState({
    about_me: "",
    avatar: "",
    phone: "",
    birth_date: "",
    main_race: "",
    social_facebook: "",
    social_discord: "",
    social_tiktok: "",
    social_kick: "",
    social_instagram: "",
    social_twitter: "",
    social_youtube: "",
  });

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      fetchProfile();
    }
  }, [status]);

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/profile");
      if (res.ok) {
        const data = await res.json();
        setMember(data.member);
        setFormData({
          about_me: data.member.about_me || "",
          avatar: data.member.avatar || "",
          phone: data.member.phone || "",
          birth_date: data.member.birth_date ? String(data.member.birth_date).slice(0, 10) : "",
          main_race: data.member.main_race || data.member.race || "",
          social_facebook: data.member.social_facebook || "",
          social_discord: data.member.social_discord || "",
          social_tiktok: data.member.social_tiktok || "",
          social_kick: data.member.social_kick || "",
          social_instagram: data.member.social_instagram || "",
          social_twitter: data.member.social_twitter || "",
          social_youtube: data.member.social_youtube || "",
        });
      } else if (res.status === 404) {
        setMessage("Tu cuenta de Discord no está vinculada a ningún miembro del clan. Contacta al administrador.");
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
      setMessage("Error al cargar el perfil");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Datos obligatorios
    const faltan = [];
    if (!formData.birth_date) faltan.push("fecha de cumpleaños");
    if (!formData.main_race) faltan.push("raza principal");
    if (!formData.phone || !formData.phone.trim()) faltan.push("teléfono/WhatsApp");
    if (faltan.length) {
      setMessage("❌ Completa tus datos obligatorios: " + faltan.join(", ") + ".");
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (_e) {}
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setMessage("✅ Perfil actualizado exitosamente");
        fetchProfile();
      } else {
        const data = await res.json();
        setMessage("❌ " + (data.error || "Error al actualizar perfil"));
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      setMessage("❌ Error al actualizar perfil");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: textMuted, fontFamily: "'Oxanium', sans-serif", letterSpacing: 2 }}>Cargando...</p>
      </div>
    );
  }

  if (!member) {
    return (
      <div style={{ minHeight: "100vh", background: bg, padding: "2rem" }}>
        <div style={{ maxWidth: "800px", margin: "0 auto" }}>
          <button
            onClick={() => router.push("/")}
            style={{
              background: "transparent",
              border: `1px solid ${gold}`,
              color: gold,
              padding: "0.5rem 1rem",
              cursor: "pointer",
              borderRadius: "4px",
              fontFamily: "'Oxanium', sans-serif",
              fontSize: 12,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              marginBottom: 24,
            }}
          >
            ← Volver
          </button>
          <h1 style={{ fontFamily: "'Oxanium', sans-serif", fontSize: "2rem", marginBottom: "1rem", color: gold }}>Mi Perfil</h1>
          <div style={{
            background: "rgba(201, 76, 76, 0.1)",
            border: "1px solid rgba(201, 76, 76, 0.3)",
            borderRadius: 8,
            padding: 16,
          }}>
            <p style={{ color: textLight, margin: 0 }}>{message}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: bg, color: textLight }}>
      {/* Header */}
      <header style={{
        background: cardBg,
        borderBottom: `1px solid ${darkGold}`,
        padding: "20px 16px",
      }}>
        <div style={{ maxWidth: 1000, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{
              fontFamily: "'Oxanium', sans-serif",
              fontSize: 24,
              fontWeight: 700,
              color: gold,
              letterSpacing: 4,
              margin: 0,
            }}>
              MI PERFIL
            </h1>
            <p style={{ fontSize: 12, color: textMuted, marginTop: 4, margin: 0 }}>
              {session?.user?.name}
            </p>
          </div>
          <button
            onClick={() => router.push("/")}
            style={{
              background: "transparent",
              border: `1px solid ${gold}`,
              color: gold,
              padding: "10px 20px",
              cursor: "pointer",
              borderRadius: 6,
              fontFamily: "'Oxanium', sans-serif",
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              transition: "all 0.2s",
            }}
          >
            ← Volver al Inicio
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 16px" }}>
        {(!formData.birth_date || !formData.main_race || !formData.phone) && (
          <div style={{
            padding: 16,
            background: "rgba(255,194,78,0.08)",
            border: `1px solid ${gold}`,
            borderRadius: 8,
            marginBottom: 20,
            color: textLight,
            fontSize: 14,
            lineHeight: 1.6,
          }}>
            <strong style={{ color: gold }}>Completa tu perfil</strong> — faltan datos obligatorios:
            {" "}
            {[
              !formData.birth_date && "fecha de cumpleaños",
              !formData.main_race && "raza principal",
              !formData.phone && "teléfono/WhatsApp",
            ].filter(Boolean).join(", ")}.
            Llénalos y dale <strong>Guardar</strong>.
            <br />
            <span style={{ fontSize: 12.5, color: textMuted }}>
              📱 ¿Tienes la app del clan instalada? Luego ábrela e inicia sesión con Google o Discord para usarla desde ahí.
            </span>
          </div>
        )}
        {message && (
          <div style={{
            padding: 16,
            background: message.includes("✅") ? "rgba(76, 201, 130, 0.1)" : "rgba(201, 76, 76, 0.1)",
            border: `1px solid ${message.includes("✅") ? "rgba(76, 201, 130, 0.3)" : "rgba(201, 76, 76, 0.3)"}`,
            borderRadius: 8,
            marginBottom: 24,
            color: textLight,
          }}>
            {message}
          </div>
        )}

        {/* Cuentas vinculadas */}
        <div style={{
          background: cardBg,
          border: `1px solid ${darkGold}`,
          borderRadius: 10,
          padding: 24,
          marginBottom: 24,
        }}>
          <h2 style={{ fontFamily: "'Oxanium', sans-serif", fontSize: 18, fontWeight: 600, color: gold, marginBottom: 8, letterSpacing: 2 }}>
            CUENTAS VINCULADAS
          </h2>
          <p style={{ fontSize: 13, color: textMuted, marginTop: 0, marginBottom: 16, lineHeight: 1.6 }}>
            Conecta Google y/o Discord a tu cuenta. Puedes usar cualquiera de los dos para entrar.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Google */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 14px", border: `1px solid ${darkGold}`, borderRadius: 8 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                Google
              </span>
              {session?.user?.hasGoogle ? (
                <span style={{ color: "#4ee08a", fontSize: 13, fontWeight: 600 }}>✓ Vinculado</span>
              ) : (
                <button onClick={() => linkProvider("google")} disabled={linking}
                  style={{ padding: "8px 16px", background: "#ffffff", color: "#1f1f1f", border: "none", borderRadius: 6, fontFamily: "'Oxanium', sans-serif", fontSize: 13, fontWeight: 600, cursor: linking ? "wait" : "pointer" }}>
                  Vincular
                </button>
              )}
            </div>
            {/* Discord */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 14px", border: `1px solid ${darkGold}`, borderRadius: 8 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "#8ea0ff" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="#8ea0ff" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.3.5c1.6.4 3 .9 4.3 1.7a16.6 16.6 0 0 0-14.9 0c1.3-.8 2.8-1.4 4.3-1.7L8.6 3a19.8 19.8 0 0 0-4.9 1.4C1.6 8 1 11.6 1.2 15.1A20 20 0 0 0 6.9 18l.6-.9c-.8-.3-1.6-.7-2.3-1.2l.6-.4a14.2 14.2 0 0 0 12.4 0l.6.4c-.7.5-1.5.9-2.3 1.2l.6.9a20 20 0 0 0 5.7-2.9c.4-4.1-.6-7.7-2.9-10.7zM8.9 13.5c-1 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9zm6.2 0c-1 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9z" /></svg>
                Discord
              </span>
              {session?.user?.hasDiscord ? (
                <span style={{ color: "#4ee08a", fontSize: 13, fontWeight: 600 }}>✓ Vinculado</span>
              ) : (
                <button onClick={() => linkProvider("discord")} disabled={linking}
                  style={{ padding: "8px 16px", background: "#5865F2", color: "#fff", border: "none", borderRadius: 6, fontFamily: "'Oxanium', sans-serif", fontSize: 13, fontWeight: 600, cursor: linking ? "wait" : "pointer" }}>
                  Vincular
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Member Info Card */}
        <div style={{
          background: cardBg,
          border: `1px solid ${darkGold}`,
          borderRadius: 10,
          padding: 24,
          marginBottom: 24,
        }}>
          <h2 style={{
            fontFamily: "'Oxanium', sans-serif",
            fontSize: 18,
            fontWeight: 600,
            color: gold,
            marginBottom: 20,
            letterSpacing: 2,
          }}>
            INFORMACIÓN DEL MIEMBRO
          </h2>

          {/* Avatar */}
          {member.avatar && (
            <div style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: 24,
              paddingBottom: 24,
              borderBottom: `1px solid ${darkGold}`,
            }}>
              <img
                src={(() => {
                  // Usar proxy para imágenes externas
                  let imageSrc = member.avatar;
                  if (member.avatar.startsWith('http://') || member.avatar.startsWith('https://')) {
                    const externalUrl = member.avatar.replace(/^https?:\/\//, '');
                    imageSrc = `https://images.weserv.nl/?url=${externalUrl}&w=200&h=200&fit=cover`;
                  }
                  return imageSrc;
                })()}
                alt={member.name}
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: `4px solid ${gold}`,
                  boxShadow: `0 4px 12px rgba(201, 168, 76, 0.3)`,
                }}
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            <div>
              <p style={{ fontSize: 12, color: textMuted, marginBottom: 4, letterSpacing: 1 }}>NOMBRE</p>
              <p style={{ fontSize: 16, color: textLight, fontWeight: 600, margin: 0 }}>{member.name}</p>
            </div>
            <div>
              <p style={{ fontSize: 12, color: textMuted, marginBottom: 4, letterSpacing: 1 }}>RANGO</p>
              <p style={{ fontSize: 16, color: gold, fontWeight: 600, margin: 0 }}>{member.rank}</p>
            </div>
            <div>
              <p style={{ fontSize: 12, color: textMuted, marginBottom: 4, letterSpacing: 1 }}>NIVEL</p>
              <p style={{ fontSize: 16, color: textLight, fontWeight: 600, margin: 0 }}>{member.level_rank || "B"}</p>
            </div>
            <div>
              <p style={{ fontSize: 12, color: textMuted, marginBottom: 4, letterSpacing: 1 }}>MMR</p>
              <p style={{ fontSize: 16, color: textLight, fontWeight: 600, margin: 0 }}>{member.mmr || 0}</p>
            </div>
            {member.phone && (
              <div>
                <p style={{ fontSize: 12, color: textMuted, marginBottom: 4, letterSpacing: 1 }}>📱 TELÉFONO/WHATSAPP</p>
                <p style={{ fontSize: 16, color: textLight, fontWeight: 600, margin: 0 }}>{member.phone}</p>
              </div>
            )}
          </div>
          <div style={{ marginTop: 20, paddingTop: 20, borderTop: `1px solid ${darkGold}` }}>
            <p style={{ fontSize: 12, color: textMuted, marginBottom: 12, letterSpacing: 1 }}>NIVELES POR RAZA</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 100, textAlign: "center", background: "rgba(255,194,78,0.08)", padding: 12, borderRadius: 6, border: `1px solid rgba(255,194,78,0.2)` }}>
                <p style={{ fontSize: 10, color: gold, margin: 0, marginBottom: 4, letterSpacing: 1 }}>PROTOSS</p>
                <p style={{ fontSize: 20, color: gold, fontWeight: 700, margin: 0 }}>{member.protoss_level || '-'}</p>
              </div>
              <div style={{ flex: 1, minWidth: 100, textAlign: "center", background: "rgba(78,168,255,0.08)", padding: 12, borderRadius: 6, border: `1px solid rgba(78,168,255,0.2)` }}>
                <p style={{ fontSize: 10, color: "#4ea8ff", margin: 0, marginBottom: 4, letterSpacing: 1 }}>TERRAN</p>
                <p style={{ fontSize: 20, color: "#4ea8ff", fontWeight: 700, margin: 0 }}>{member.terran_level || '-'}</p>
              </div>
              <div style={{ flex: 1, minWidth: 100, textAlign: "center", background: "rgba(176,124,255,0.08)", padding: 12, borderRadius: 6, border: `1px solid rgba(176,124,255,0.2)` }}>
                <p style={{ fontSize: 10, color: "#b07cff", margin: 0, marginBottom: 4, letterSpacing: 1 }}>ZERG</p>
                <p style={{ fontSize: 20, color: "#b07cff", fontWeight: 700, margin: 0 }}>{member.zerg_level || '-'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSubmit} style={{
          background: cardBg,
          border: `1px solid ${darkGold}`,
          borderRadius: 10,
          padding: 24,
        }}>
          <h3 style={{
            fontFamily: "'Oxanium', sans-serif",
            fontSize: 18,
            fontWeight: 600,
            color: gold,
            marginBottom: 20,
            letterSpacing: 2,
          }}>
            EDITAR INFORMACIÓN
          </h3>

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 12,
              fontWeight: 600,
              color: textMuted,
              marginBottom: 8,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}>
              Sobre mí
            </label>
            <textarea
              value={formData.about_me}
              onChange={(e) => setFormData({ ...formData, about_me: e.target.value })}
              rows={4}
              placeholder="Cuéntanos algo sobre ti..."
              style={{
                width: "100%",
                padding: 12,
                background: bg,
                border: `1px solid ${darkGold}`,
                borderRadius: 6,
                color: textLight,
                fontSize: 14,
                fontFamily: "inherit",
                resize: "vertical",
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 12,
              fontWeight: 600,
              color: textMuted,
              marginBottom: 8,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}>
              Avatar URL
            </label>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <input
                type="url"
                value={formData.avatar}
                onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                placeholder="https://ejemplo.com/imagen.jpg"
                style={{
                  flex: 1,
                  padding: 12,
                  background: bg,
                  border: `1px solid ${darkGold}`,
                  borderRadius: 6,
                  color: textLight,
                  fontSize: 14,
                }}
              />
              {formData.avatar && (
                <img
                  src={(() => {
                    // Usar proxy para imágenes externas
                    let imageSrc = formData.avatar;
                    if (formData.avatar.startsWith('http://') || formData.avatar.startsWith('https://')) {
                      const externalUrl = formData.avatar.replace(/^https?:\/\//, '');
                      imageSrc = `https://images.weserv.nl/?url=${externalUrl}&w=100&h=100&fit=cover`;
                    }
                    return imageSrc;
                  })()}
                  alt="Preview"
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: `2px solid ${gold}`,
                    flexShrink: 0,
                  }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              )}
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 12,
              fontWeight: 600,
              color: textMuted,
              marginBottom: 8,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}>
              📱 Teléfono/WhatsApp *
            </label>
            {(() => {
              const { dial, local } = splitPhone(formData.phone);
              const fieldStyle = {
                padding: 12,
                background: bg,
                border: `1px solid ${darkGold}`,
                borderRadius: 6,
                color: textLight,
                fontSize: 14,
                fontFamily: "inherit",
                height: 46,
                boxSizing: "border-box",
              };
              return (
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    value={dial}
                    onChange={(e) => setFormData({ ...formData, phone: `${e.target.value} ${local}`.trim() })}
                    style={{ ...fieldStyle, flex: "0 0 110px", appearance: "auto" }}
                    aria-label="País"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.d} value={c.d}>{c.f} {c.d}</option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={local}
                    onChange={(e) => setFormData({ ...formData, phone: `${dial} ${e.target.value.replace(/[^\d\s-]/g, "")}`.trim() })}
                    placeholder="987 654 321"
                    style={{ ...fieldStyle, flex: 1, minWidth: 0 }}
                  />
                </div>
              );
            })()}
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 13,
              color: textMuted,
              marginBottom: 8,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}>
              🎂 Fecha de cumpleaños *
            </label>
            <input
              type="date"
              value={formData.birth_date}
              onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
              style={{
                width: "100%",
                padding: 12,
                background: bg,
                border: `1px solid ${darkGold}`,
                borderRadius: 6,
                color: textLight,
                fontSize: 14,
                fontFamily: "inherit",
                height: 46,
                boxSizing: "border-box",
                textAlign: "left",
                WebkitAppearance: "none",
                appearance: "none",
              }}
            />
            <p style={{ fontSize: 11, color: textMuted, marginTop: 6, marginBottom: 0 }}>
              El clan te saludará automáticamente el día de tu cumple.
            </p>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 13,
              color: textMuted,
              marginBottom: 8,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}>
              Raza principal *
            </label>
            <select
              value={formData.main_race}
              onChange={(e) => setFormData({ ...formData, main_race: e.target.value })}
              style={{
                width: "100%",
                padding: 12,
                background: bg,
                border: `1px solid ${darkGold}`,
                borderRadius: 6,
                color: textLight,
                fontSize: 14,
              }}
            >
              <option value="">Elige tu raza…</option>
              <option value="Protoss">Protoss</option>
              <option value="Terran">Terran</option>
              <option value="Zerg">Zerg</option>
            </select>
          </div>

          <h4 style={{
            fontSize: 14,
            fontWeight: 600,
            color: gold,
            marginBottom: 16,
            letterSpacing: 1,
            textTransform: "uppercase",
          }}>
            Redes Sociales
          </h4>

          <div style={{ display: "grid", gap: 16 }}>
            {[
              { key: "social_facebook", label: "Facebook", icon: "Facebook", type: "url", placeholder: "https://facebook.com/tu-perfil" },
              { key: "social_discord", label: "Discord", icon: "Discord", type: "text", placeholder: "tu_usuario_discord" },
              { key: "social_tiktok", label: "TikTok", icon: "TikTok", type: "url", placeholder: "https://tiktok.com/@tu-usuario" },
              { key: "social_kick", label: "Kick", icon: "Kick", type: "url", placeholder: "https://kick.com/tu-canal" },
              { key: "social_instagram", label: "Instagram", icon: "Instagram", type: "url", placeholder: "https://instagram.com/tu-perfil" },
              { key: "social_twitter", label: "Twitter", icon: "Twitter", type: "url", placeholder: "https://twitter.com/tu-usuario" },
              { key: "social_youtube", label: "YouTube", icon: "YouTube", type: "url", placeholder: "https://youtube.com/@tu-canal" },
            ].map(({ key, label, icon, type, placeholder }) => {
              const Icon = SocialIcons[icon];
              return (
                <div key={key}>
                  <label style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    color: textMuted,
                    marginBottom: 8,
                    letterSpacing: 1,
                  }}>
                    <Icon size={16} />
                    {label}
                  </label>
                  <input
                    type={type}
                    value={formData[key]}
                    onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                    placeholder={placeholder}
                    style={{
                      width: "100%",
                      padding: 12,
                      background: bg,
                      border: `1px solid ${darkGold}`,
                      borderRadius: 6,
                      color: textLight,
                      fontSize: 14,
                    }}
                  />
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{
              marginTop: 24,
              padding: "12px 24px",
              background: gold,
              color: bg,
              border: "none",
              borderRadius: 6,
              cursor: saving ? "not-allowed" : "pointer",
              fontFamily: "'Oxanium', sans-serif",
              fontWeight: 600,
              fontSize: 14,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              opacity: saving ? 0.6 : 1,
              transition: "all 0.2s",
            }}
          >
            {saving ? "Guardando..." : "Guardar Cambios"}
          </button>
        </form>
      </main>
    </div>
  );
}
