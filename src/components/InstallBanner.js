"use client";

import { useEffect, useState } from "react";

// Se oculta solo por esta sesión (no permanente): la tarjeta es FIJA para quien
// aún no instaló la app, y vuelve a aparecer en la próxima visita.
const SNOOZE_KEY = "mafia_install_snoozed";

const GOLD = "#ffc24e";
const GOLD_HI = "#ffd87a";

// Ícono "Compartir" de iOS (cuadro con flecha hacia arriba)
function ShareGlyph({ size = 18, color = GOLD }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ verticalAlign: "-3px" }}>
      <path d="M12 3v12M12 3l-3.2 3.2M12 3l3.2 3.2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 10H5.5A1.5 1.5 0 0 0 4 11.5v7A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18.5 10H17" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function InstallBanner() {
  const [show, setShow] = useState(false);
  const [installEvent, setInstallEvent] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [iosIsSafari, setIosIsSafari] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // ¿ya instalada? (abierta como app) -> no mostrar
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (standalone) return;

    // ¿cerrada en esta sesión? -> respetar hasta recargar/nueva visita
    try {
      if (sessionStorage.getItem(SNOOZE_KEY) === "1") return;
    } catch (_e) {}

    const ua = window.navigator.userAgent || "";
    const ios = /iphone|ipad|ipod/i.test(ua);
    // Safari de verdad (no Chrome/Firefox/Edge iOS ni navegador in-app)
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    setIsIOS(ios);
    setIosIsSafari(isSafari);

    // Prompt nativo: puede haberse capturado temprano en el layout (window.__bip)
    // o llegar después. Así no se pierde por la carrera de montaje.
    if (window.__bip) setInstallEvent(window.__bip);
    const onPrompt = (e) => {
      e.preventDefault();
      window.__bip = e;
      setInstallEvent(e);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const onInstalled = () => {
      setShow(false);
      try { window.__bip = null; } catch (_e) {}
    };
    window.addEventListener("appinstalled", onInstalled);

    // Tarjeta fija: visible para todo el que no la tenga instalada.
    setShow(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setShow(false);
    setShowSteps(false);
    try { sessionStorage.setItem(SNOOZE_KEY, "1"); } catch (_e) {}
  };

  const install = async () => {
    // Android/escritorio con instalador nativo disponible
    if (installEvent) {
      installEvent.prompt();
      try { await installEvent.userChoice; } catch (_e) {}
      setInstallEvent(null);
      try { window.__bip = null; } catch (_e) {}
      setShow(false);
      return;
    }
    // iPhone o navegador sin instalador nativo -> mostrar pasos
    setShowSteps(true);
  };

  if (!show) return null;

  // Texto corto del botón y del subtítulo según plataforma
  const canNativeInstall = !!installEvent;
  const subtitle = isIOS
    ? (iosIsSafari ? "Se instala en 3 pasos desde Safari." : "Ábrelo en Safari para poder instalarlo.")
    : canNativeInstall
      ? "Recibe showmatches y eventos al instante, como una app."
      : "Instálala desde el menú de tu navegador.";
  const btnLabel = canNativeInstall ? "Instalar" : "Cómo instalar";

  return (
    <>
      <div
        role="dialog"
        aria-label="Instalar app Clan MAFIA"
        style={{
          position: "fixed",
          left: "max(12px, env(safe-area-inset-left, 0px))",
          right: "max(12px, env(safe-area-inset-right, 0px))",
          bottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
          zIndex: 2000,
          maxWidth: 520,
          margin: "0 auto",
          background: "linear-gradient(180deg, #17171e, #121218)",
          border: "1px solid rgba(255,194,78,0.4)",
          borderRadius: 14,
          boxShadow: "0 18px 50px -16px rgba(0,0,0,0.8)",
          padding: 16,
          display: "flex",
          gap: 14,
          alignItems: "center",
          fontFamily: "'Oxanium', sans-serif",
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            flex: "none",
            borderRadius: 10,
            display: "grid",
            placeItems: "center",
            background: "radial-gradient(circle at 35% 30%, #ffd87a, #a6791f)",
            color: "#15110a",
            fontWeight: 800,
            fontSize: 22,
            boxShadow: "0 0 16px rgba(255,194,78,0.4)",
          }}
        >
          M
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, color: "#f4f1ea", fontSize: 15 }}>
            Instala MAFIA en tu celular
          </div>
          <div style={{ color: "#9a948a", fontSize: 12.5, marginTop: 2, lineHeight: 1.4 }}>
            {subtitle}
          </div>
        </div>

        <button
          onClick={install}
          style={{
            flex: "none",
            fontFamily: "'Oxanium', sans-serif",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            fontSize: 13,
            color: "#15110a",
            background: `linear-gradient(135deg, ${GOLD_HI}, ${GOLD})`,
            border: "none",
            borderRadius: 8,
            padding: "10px 16px",
            cursor: "pointer",
          }}
        >
          {btnLabel}
        </button>

        <button
          onClick={dismiss}
          aria-label="Cerrar"
          style={{
            flex: "none",
            width: 30,
            height: 30,
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "transparent",
            color: "#9a948a",
            fontSize: 16,
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>

      {showSteps && (
        <div
          role="dialog"
          aria-label="Pasos para instalar"
          onClick={() => setShowSteps(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2100,
            background: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            padding: "16px",
            paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
            fontFamily: "'Oxanium', sans-serif",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 480,
              background: "linear-gradient(180deg, #17171e, #121218)",
              border: "1px solid rgba(255,194,78,0.4)",
              borderRadius: 16,
              boxShadow: "0 24px 60px -18px rgba(0,0,0,0.85)",
              padding: 20,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ fontWeight: 800, color: "#f4f1ea", fontSize: 17, flex: 1 }}>
                {isIOS ? "Instalar MAFIA en iPhone" : "Instalar MAFIA"}
              </div>
              <button
                onClick={() => setShowSteps(false)}
                aria-label="Cerrar"
                style={{
                  width: 30, height: 30, borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.1)", background: "transparent",
                  color: "#9a948a", fontSize: 16, cursor: "pointer", lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>

            {isIOS && !iosIsSafari && (
              <div
                style={{
                  background: "rgba(255,194,78,0.1)",
                  border: "1px solid rgba(255,194,78,0.35)",
                  borderRadius: 10,
                  padding: "10px 12px",
                  color: "#e8dcc0",
                  fontSize: 13,
                  lineHeight: 1.45,
                  marginBottom: 14,
                }}
              >
                Estás en otro navegador. Abre <b style={{ color: GOLD }}>clanmafia.devluchops.space</b> en{" "}
                <b style={{ color: GOLD }}>Safari</b> para poder instalarla (Chrome en iPhone no deja).
              </div>
            )}

            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
              {(isIOS
                ? [
                    <>Toca el botón <b style={{ color: GOLD }}>Compartir</b> <ShareGlyph /> en la barra de Safari (abajo en iPhone, arriba en iPad).</>,
                    <>Desliza hacia abajo y elige <b style={{ color: GOLD }}>“Añadir a pantalla de inicio”</b>.</>,
                    <>Revisa que el nombre diga <b style={{ color: GOLD }}>“Clan MAFIA”</b> y toca <b style={{ color: GOLD }}>“Añadir”</b>. El ícono queda en tu pantalla.</>,
                  ]
                : [
                    <>Abre el menú del navegador <b style={{ color: GOLD }}>⋮</b> (arriba a la derecha).</>,
                    <>Elige <b style={{ color: GOLD }}>“Instalar app”</b> o <b style={{ color: GOLD }}>“Añadir a pantalla de inicio”</b>.</>,
                    <>Confirma. El ícono de <b style={{ color: GOLD }}>Clan MAFIA</b> queda en tu pantalla.</>,
                  ]
              ).map((txt, i) => (
                <li key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span
                    style={{
                      flex: "none",
                      width: 26, height: 26, borderRadius: "50%",
                      display: "grid", placeItems: "center",
                      background: `linear-gradient(135deg, ${GOLD_HI}, ${GOLD})`,
                      color: "#15110a", fontWeight: 800, fontSize: 14,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span style={{ color: "#d4c5a0", fontSize: 14, lineHeight: 1.5, paddingTop: 2 }}>{txt}</span>
                </li>
              ))}
            </ol>

            <div style={{ color: "#8b7b5e", fontSize: 12, marginTop: 16, lineHeight: 1.45 }}>
              Ya instalada, ábrela desde ese ícono para recibir showmatches, partidas y anuncios.
            </div>

            <button
              onClick={dismiss}
              style={{
                marginTop: 16,
                width: "100%",
                fontFamily: "'Oxanium', sans-serif",
                fontWeight: 700,
                fontSize: 14,
                color: "#15110a",
                background: `linear-gradient(135deg, ${GOLD_HI}, ${GOLD})`,
                border: "none",
                borderRadius: 10,
                padding: "12px 16px",
                cursor: "pointer",
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
