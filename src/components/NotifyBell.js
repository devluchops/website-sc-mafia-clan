"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import PushControls from "./PushControls";

// La campanita SIEMPRE refleja los avisos del clan (servidor, últimos 30), del más
// nuevo al más viejo. Lo único por-dispositivo es "hasta qué id ya vi" (para el
// globito de no-leídos): vive en localStorage y no esconde nada de la lista.
// Antes había dos filtros por-dispositivo ("Limpiar" = ocultar por fecha, y ✕ =
// descartar uno a uno) que se peleaban y dejaban la campanita mostrando subconjuntos
// imposibles de entender (p.ej. solo los 2 más viejos). Se eliminaron por eso.
const SEEN_KEY = "mafia_notif_last_seen_id";

function Bell({ size = 26, color = "#15110a" }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function hace(ts) {
  try {
    const diff = Date.now() - new Date(ts).getTime();
    const min = Math.floor(diff / 60000);
    if (min < 1) return "ahora";
    if (min < 60) return `hace ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.floor(h / 24);
    if (d < 7) return `hace ${d} d`;
    return new Date(ts).toLocaleDateString("es-PE", { day: "numeric", month: "short" });
  } catch (_e) {
    return "";
  }
}

export default function NotifyBell() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [lastSeen, setLastSeen] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [loaded, setLoaded] = useState(false);   // ya terminó la primera carga
  const [loadError, setLoadError] = useState(false); // la carga falló

  const readInt = (key) => {
    try { return parseInt(localStorage.getItem(key) || "0", 10) || 0; } catch (_e) { return 0; }
  };

  const loadItems = useCallback(() => {
    fetch("/api/notifications", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d.items) ? d.items : [];
        setItems(list);
        setLoadError(false);
        setLoaded(true);
        // Dispositivo nuevo (nunca guardó su "última vista"): arranca AL DÍA.
        // El historial no se le marca como nuevo; solo cuentan los avisos que lleguen después.
        try {
          if (localStorage.getItem(SEEN_KEY) === null) {
            const max = list.reduce((m, it) => (it.id > m ? it.id : m), 0);
            localStorage.setItem(SEEN_KEY, String(max));
            setLastSeen(max);
          }
        } catch (_e) {}
      })
      .catch(() => { setLoadError(true); setLoaded(true); });
  }, []);

  const refreshSub = useCallback(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then((s) => setSubscribed(!!s))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setMounted(true);
    setLastSeen(readInt(SEEN_KEY));
    setPushSupported(
      "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
    );
    loadItems();
    refreshSub();
    // Recargar al volver a la app. En iOS (PWA) 'visibilitychange' no siempre
    // dispara al reabrir desde el multitarea; 'pageshow' (bfcache) y 'focus' sí.
    const reload = () => { loadItems(); refreshSub(); };
    const onVis = () => { if (document.visibilityState === "visible") reload(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", reload);
    window.addEventListener("focus", reload);
    // Backstop: mientras la app está visible, refrescar cada 60s.
    const interval = setInterval(() => { if (document.visibilityState === "visible") reload(); }, 60000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("focus", reload);
      clearInterval(interval);
    };
  }, [loadItems, refreshSub]);

  // La campanita muestra TODOS los avisos del servidor, del más nuevo al más viejo.
  const visibleItems = [...items].sort((a, b) => b.id - a.id);

  const maxId = items.reduce((m, it) => (it.id > m ? it.id : m), 0);
  const unread = visibleItems.filter((it) => it.id > lastSeen).length;

  const clearBadge = () => {
    if ("clearAppBadge" in navigator) { try { navigator.clearAppBadge().catch(() => {}); } catch (_e) {} }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((r) => r.active && r.active.postMessage({ type: "clear-badge" }))
        .catch(() => {});
    }
  };

  // "Marcar leídas": apaga el globito rojo de no-leídos (por dispositivo). No esconde
  // la lista: los avisos siguen visibles como historial del clan.
  const markAllSeen = () => {
    if (!maxId) return;
    setLastSeen(maxId);
    try { localStorage.setItem(SEEN_KEY, String(maxId)); } catch (_e) {}
    clearBadge();
  };

  const openInbox = () => {
    setOpen(true);
    loadItems();
    refreshSub();
    // marcar visto un instante después, para que se note el resaltado de los nuevos
    setTimeout(markAllSeen, 1200);
  };

  const close = () => { setOpen(false); markAllSeen(); setShowManage(false); };

  const goTo = (url) => {
    if (!url) return;
    close();
    window.location.href = url;
  };

  if (!mounted) return null;
  if (pathname && (pathname.startsWith("/admin") || pathname.startsWith("/login"))) return null;

  const showNudge = unread === 0 && pushSupported && !subscribed;

  return (
    <>
      <button
        className="notify-fab"
        onClick={openInbox}
        aria-label={unread ? `Avisos del clan, ${unread} sin leer` : "Avisos del clan"}
        aria-expanded={open}
      >
        <Bell />
        {unread > 0 && <span className="notify-fab-count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
        {showNudge && <span className="notify-fab-dot" aria-hidden="true" />}
      </button>

      {open && (
        <div className="notify-pop-overlay" role="dialog" aria-label="Avisos del clan" onClick={close}>
          <div className="notify-pop notify-inbox" onClick={(e) => e.stopPropagation()}>
            <button className="notify-pop-x" onClick={close} aria-label="Cerrar">✕</button>
            <div className="notify-inbox-head">
              <span className="notify-inbox-ico"><Bell size={20} color="#ffc24e" /></span>
              <h3>Avisos del clan</h3>
              {unread > 0 && (
                <button className="notify-clear" onClick={markAllSeen} aria-label="Marcar todos como leídos">
                  Marcar leídas
                </button>
              )}
            </div>

            {pushSupported && !subscribed && (
              <div className="notify-inbox-cta">
                <p>Activa los avisos y te llegan al instante al celular.</p>
                <PushControls compact />
              </div>
            )}

            <div className="notify-feed">
              {visibleItems.length === 0 ? (
                !loaded ? (
                  <p className="notify-feed-empty">Cargando avisos…</p>
                ) : loadError ? (
                  <p className="notify-feed-empty">
                    No se pudieron cargar los avisos.{" "}
                    <button
                      onClick={loadItems}
                      style={{ background: "none", border: "none", color: "#ffc24e", cursor: "pointer", textDecoration: "underline", font: "inherit", padding: 0 }}
                    >
                      Reintentar
                    </button>
                  </p>
                ) : (
                  <p className="notify-feed-empty">Todavía no hay avisos.</p>
                )
              ) : (
                visibleItems.map((it) => {
                  const isUnread = it.id > lastSeen;
                  const clickable = !!it.url;
                  return (
                    <div
                      key={it.id}
                      className={"notify-feed-item" + (isUnread ? " unread" : "") + (clickable ? " clickable" : "")}
                      onClick={clickable ? () => goTo(it.url) : undefined}
                      role={clickable ? "button" : undefined}
                      tabIndex={clickable ? 0 : undefined}
                    >
                      <div className="nfi-top">
                        {isUnread && <span className="nfi-dot" aria-hidden="true" />}
                        <strong className="nfi-title">{it.title}</strong>
                        <span className="nfi-time">{hace(it.created_at)}</span>
                      </div>
                      {it.body && <p className="nfi-body">{it.body}</p>}
                      {it.detail && <p className="nfi-detail">{it.detail}</p>}
                      {clickable && <span className="nfi-link">Ver más →</span>}
                    </div>
                  );
                })
              )}
            </div>

            {pushSupported && subscribed && (
              <div className="notify-inbox-manage">
                <button className="notify-manage-toggle" onClick={() => setShowManage((v) => !v)}>
                  {showManage ? "Ocultar ajustes" : "⚙ Gestionar avisos"}
                </button>
                {showManage && <PushControls compact />}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
