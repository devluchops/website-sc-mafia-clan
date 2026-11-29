"use client";

import { Suspense, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";

const LINK_COOKIE = "mafia_link_token";

function setLinkCookie(token) {
  try {
    document.cookie = `${LINK_COOKIE}=${encodeURIComponent(token)}; path=/; max-age=600; samesite=lax`;
  } catch (_e) {}
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function VincularContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const errorParam = params.get("error");
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(`/api/link/info?token=${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setInfo(d && d.ok ? d : null))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, [token]);

  const connect = (provider) => {
    setLinkCookie(token);
    signIn(provider, { callbackUrl: "/profile?completar=1" });
  };

  const box = {
    background: "#111110",
    border: "1px solid #2a2215",
    borderRadius: 10,
    padding: "40px 24px",
    maxWidth: 420,
    width: "100%",
    textAlign: "center",
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a", padding: 20 }}>
      <div style={box}>
        <h1 style={{ fontFamily: "'Oxanium', sans-serif", fontSize: 28, fontWeight: 700, color: "#ffc24e", marginBottom: 6, letterSpacing: 3 }}>CLAN MAFIA</h1>

        {loading ? (
          <p style={{ color: "#6b5c3e" }}>Cargando…</p>
        ) : !token || !info ? (
          <>
            <p style={{ fontSize: 15, color: "#e8dcc0", marginTop: 18 }}>Este link de acceso no es válido o ya expiró.</p>
            <p style={{ fontSize: 13, color: "#6b5c3e", marginTop: 10 }}>Pídele a un administrador del clan que te genere uno nuevo.</p>
          </>
        ) : (
          <>
            <p style={{ fontSize: 14, color: "#6b5c3e", marginBottom: 20, letterSpacing: 1 }}>Vincula tu cuenta</p>
            <p style={{ fontSize: 16, color: "#e8dcc0", marginBottom: 6 }}>
              Hola <strong style={{ color: "#ffc24e" }}>{info.name}</strong>
            </p>
            <p style={{ fontSize: 13, color: "#8b7b5e", marginBottom: 26, lineHeight: 1.6 }}>
              Entra con Google o Discord para quedar vinculado a tu perfil del clan. Puedes agregar el otro después desde tu perfil.
            </p>

            {errorParam === "dup" && (
              <div style={{ background: "rgba(201,76,76,0.12)", border: "1px solid rgba(201,76,76,0.45)", borderRadius: 6, padding: "10px 14px", marginBottom: 18, color: "#e79a9a", fontSize: 13 }}>
                Esa cuenta de Google/Discord ya está vinculada a otro miembro.
              </div>
            )}

            <button
              onClick={() => connect("google")}
              style={{ width: "100%", padding: "13px 22px", background: "#ffffff", color: "#1f1f1f", border: "none", borderRadius: 6, fontFamily: "'Oxanium', sans-serif", fontSize: 14, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 12 }}
            >
              <GoogleIcon /> Continuar con Google
            </button>
            <button
              onClick={() => connect("discord")}
              style={{ width: "100%", padding: "13px 22px", background: "#5865F2", color: "#fff", border: "none", borderRadius: 6, fontFamily: "'Oxanium', sans-serif", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
            >
              Continuar con Discord
            </button>

            <div style={{ marginTop: 18, padding: "10px 14px", background: "rgba(255,194,78,0.06)", border: "1px solid #2a2215", borderRadius: 8, fontSize: 12.5, color: "#8b7b5e", lineHeight: 1.5, textAlign: "left" }}>
              📱 ¿Tienes la app del clan instalada en tu celular? Vincula tu cuenta aquí una vez; luego <strong style={{ color: "#ffc24e" }}>abre la app e inicia sesión</strong> con Google o Discord para usarla desde ahí.
            </div>

            {info.hasDiscord || info.hasGoogle ? (
              <p style={{ fontSize: 12, color: "#6b5c3e", marginTop: 20 }}>
                {info.hasGoogle && info.hasDiscord
                  ? "Tu cuenta ya tiene Google y Discord vinculados."
                  : info.hasGoogle
                  ? "Ya tienes Google vinculado. Puedes agregar Discord."
                  : "Ya tienes Discord vinculado. Puedes agregar Google."}
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function VincularPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a", color: "#ffc24e" }}>Cargando…</div>}>
      <VincularContent />
    </Suspense>
  );
}
