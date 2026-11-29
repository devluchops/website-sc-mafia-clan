"use client";

import { signIn, useSession } from "next-auth/react";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showVerified, setShowVerified] = useState(false);

  useEffect(() => {
    if (searchParams.get("verified") === "true") {
      setShowVerified(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (status === "authenticated") {
      // Redirigir a admin solo si tiene permisos, sino a la página principal
      const hasAdminAccess = session?.user?.permissions?.is_admin ||
                            session?.user?.permissions?.can_manage_members ||
                            session?.user?.permissions?.can_publish_blog ||
                            session?.user?.permissions?.can_publish_videos ||
                            session?.user?.permissions?.can_publish_events ||
                            session?.user?.permissions?.can_edit_rules ||
                            session?.user?.permissions?.can_manage_permissions;

      router.push(hasAdminAccess ? "/admin" : "/");
    }
  }, [status, router, session]);

  if (status === "loading") {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a0a0a"
      }}>
        <div style={{ color: "#ffc24e" }}>Cargando...</div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a0a0a",
        padding: "20px",
      }}
    >
      <div
        style={{
          background: "#111110",
          border: "1px solid #2a2215",
          borderRadius: "10px",
          padding: "48px 40px",
          maxWidth: "400px",
          width: "100%",
          textAlign: "center",
        }}
      >
        <h1
          style={{
            fontFamily: "'Oxanium', sans-serif",
            fontSize: 32,
            fontWeight: 700,
            color: "#ffc24e",
            marginBottom: 12,
            letterSpacing: 4,
          }}
        >
          CLAN MAFIA
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "#6b5c3e",
            marginBottom: 32,
            letterSpacing: 1,
          }}
        >
          Iniciar Sesión
        </p>
        {showVerified && (
          <div
            style={{
              background: "rgba(76, 201, 76, 0.15)",
              border: "1px solid #4CAF50",
              borderRadius: 6,
              padding: "12px 16px",
              marginBottom: 24,
              color: "#4CAF50",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            ✓ Email verificado exitosamente
          </div>
        )}
        <button
          onClick={() => signIn("discord", { callbackUrl: "/" })}
          style={{
            width: "100%",
            padding: "14px 24px",
            background: "#5865F2",
            color: "#ffffff",
            border: "none",
            borderRadius: 6,
            fontFamily: "'Oxanium', sans-serif",
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: 2,
            textTransform: "uppercase",
            cursor: "pointer",
            transition: "all 0.2s",
          }}
          onMouseOver={(e) => {
            e.target.style.background = "#4752C4";
          }}
          onMouseOut={(e) => {
            e.target.style.background = "#5865F2";
          }}
        >
          🎮 Iniciar sesión con Discord
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            margin: "18px 0",
            color: "#4a3f28",
            fontSize: 11,
            letterSpacing: 1,
          }}
        >
          <span style={{ flex: 1, height: 1, background: "#2a2215" }} />
          O
          <span style={{ flex: 1, height: 1, background: "#2a2215" }} />
        </div>

        <button
          onClick={() => signIn("google", { callbackUrl: "/" })}
          style={{
            width: "100%",
            padding: "14px 24px",
            background: "#ffffff",
            color: "#1f1f1f",
            border: "none",
            borderRadius: 6,
            fontFamily: "'Oxanium', sans-serif",
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: 1,
            cursor: "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.background = "#f1f1f1";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.background = "#ffffff";
          }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Iniciar sesión con Google
        </button>

        <p
          style={{
            fontSize: 12,
            color: "#6b5c3e",
            marginTop: 24,
            lineHeight: 1.6,
          }}
        >
          Inicia sesión para acceder al sitio y comentar en publicaciones
        </p>
        <div
          style={{
            marginTop: 16,
            paddingTop: 16,
            borderTop: "1px solid #2a2215",
            fontSize: 12,
            color: "#8b7b5e",
            lineHeight: 1.6,
          }}
        >
          ¿Eres miembro del clan y es tu primera vez?{" "}
          <strong style={{ color: "#ffc24e" }}>Pide tu link de acceso</strong> a un
          administrador para vincular tu cuenta.
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0a0a0a",
          }}
        >
          <div style={{ color: "#ffc24e" }}>Cargando...</div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
