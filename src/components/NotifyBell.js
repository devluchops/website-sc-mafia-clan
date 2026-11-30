"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import PushControls from "./PushControls";

const SEEN_KEY = "mafia_notif_last_seen_id";
const HIDDEN_KEY = "mafia_notif_hidden_before_id"; // "Limpiar": oculta los avisos con id <= este valor
const DISMISSED_KEY = "mafia_notif_dismissed_ids"; // ids descartados uno por uno con la ✕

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
  const [hiddenBefore, setHiddenBefore] = useState(0);
  const [dismissed, setDismissed] = useState([]);
  const [subscribed, setSubscribed] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [loaded, setLoaded] = useState(false);   // ya terminó la primera carga
  const [loadError, setLoadError] = useState(false); // la carga falló

  const readInt = (key) => {
    try { return parseInt(localStorage.getItem(key) || "0", 10) || 0; } catch (_e) { return 0; }
  };
  const readDismissed = () => {
    try {
      const raw = localStorage.getItem(DISMISSED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_e) { return []; }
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
    setHiddenBefore(readInt(HIDDEN_KEY));
    setDismissed(readDismissed());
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

  // Avisos realmente visibles para este dispositivo (descartados no reaparecen)
  const visibleItems = items
    .filter((it) => it.id > hiddenBefore && !dismissed.includes(it.id))
    .sort((a, b) => b.id - a.id);

  const maxId = items.reduce((m, it) => (it.id > m ? it.id : m), 0);
  const unread = visibleItems.filter((it) => it.id > lastSeen).length;

  // Avisos que existen en el servidor pero este dispositivo ocultó con "Limpiar".
  // Permiten recuperar lo limpiado (por si fue sin querer) y que nunca parezca roto.
  const hiddenCount = items.filter((it) => it.id <= hiddenBefore && !dismissed.includes(it.id)).length;
  const showPrevious = () => {
    setHiddenBefore(0);
    try { localStorage.setItem(HIDDEN_KEY, "0"); } catch (_e) {}
  };

  const clearBadge = () => {
    if ("clearAppBadge" in navigator) { try { navigator.clearAppBadge().catch(() => {}); } catch (_e) {} }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((r) => r.active && r.active.postMessage({ type: "clear-badge" }))
        .catch(() => {});
    }
  };

  const markAllSeen = () => {
    if (!maxId) return;
    setLastSeen(maxId);
    try { localStorage.setItem(SEEN_KEY, String(maxId)); } catch (_e) {}
    clearBadge();
  };

  // Borrar todos los avisos actuales: no vuelven a aparecer, los nuevos (id mayor) sí
  const clearAll = () => {
    if (!maxId) return;
    setHiddenBefore(maxId);
    try { localStorage.setItem(HIDDEN_KEY, String(maxId)); } catch (_e) {}
    setLastSeen(maxId);
    try { localStorage.setItem(SEEN_KEY, String(maxId)); } catch (_e) {}
    clearBadge();
  };

  // Descartar un aviso individual
  const dismissOne = (id) => {
    setDismissed((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try { localStorage.setItem(DISMISSED_KEY, JSON.stringify(next)); } catch (_e) {}
      return next;
    });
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
              {visibleItems.length > 0 && (
                <button className="notify-clear" onClick={clearAll} aria-label="Borrar todos los avisos">
                  Limpiar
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
                ) : hiddenCount > 0 ? (
                  <p className="notify-feed-empty">
                    Limpiaste los avisos anteriores.{" "}
                    <button
                      onClick={showPrevious}
                      style={{ background: "none", border: "none", color: "#ffc24e", cursor: "pointer", textDecoration: "underline", font: "inherit", padding: 0 }}
                    >
                      Ver anteriores ({hiddenCount})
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
                      <button
                        className="nfi-x"
                        onClick={(e) => { e.stopPropagation(); dismissOne(it.id); }}
                        aria-label="Descartar aviso"
                      >
                        ✕
                      </button>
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
