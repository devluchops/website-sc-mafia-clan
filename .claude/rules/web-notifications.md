---
description: Clan MAFIA — Web Push, campana/bandeja, badge, cron de recordatorios y cumpleaños
paths: ["src/lib/push.js", "public/sw.js", "src/components/NotifyBell.js", "src/components/PwaRegister.js", "src/app/api/notifications/**", "src/app/api/push/**", "src/app/api/admin/push/**", "src/app/api/cron/**"]
---

## Clan MAFIA — Notificaciones

### Web Push
- Librería `web-push` (VAPID). iPhone usa APNs (`web.push.apple.com`), Android FCM (`fcm.googleapis.com`).
  iOS requiere 16.4+ y la PWA **instalada** + permiso de notificaciones.
- Push **no entrega avisos pasados** — solo llega lo que se envía después de suscribirse.
- Tablas: `push_subscriptions` (endpoint, p256dh, auth, user_agent, topics, **discord_id** para segmentar),
  `push_log` (title, body, url, kind, sent_by, sent, removed, total, **results** JSONB por dispositivo, detail).
- `sendPushToAll(payload, meta)`: filtra por `topic` y por `meta.audience` (`{type:'all'|'race'|'rank', value}`);
  registra resultado por dispositivo (`deviceLabel`). Al suscribirse se guarda el `discord_id` del logueado
  para poder enviar por raza/rango.

### Admin (compositor)
- `/admin` sección Notificaciones: título, mensaje corto, detalle ampliado, enlace, y **audiencia**
  (Todos / por raza / por rango). Historial con **detalle de dispositivos colapsable** (botón "Ver dispositivos").

### Campana / bandeja (NotifyBell)
- "Centro de avisos": lee `/api/notifications` (público, `no-store`), ordena por id desc.
- No-leídos por dispositivo con `localStorage`: `mafia_notif_last_seen_id`, `mafia_notif_hidden_before_id`
  (botón "Limpiar"), `mafia_notif_dismissed_ids` (✕ por aviso).
- **Dispositivo nuevo arranca "al día":** en la primera carga guarda el max id como visto (no marca el historial como nuevo).
- Badge rojo en el ícono (Badging API en `public/sw.js`, contador en IndexedDB); se limpia al abrir/ver.

### Cron — recordatorios de eventos + cumpleaños (`/api/cron/event-reminders`)
- Protegido por header `Authorization: Bearer <CRON_SECRET>`.
- **Recordatorios:** manda push cuando `now` cae en la ventana `[start - remind_before_min, +30min]`;
  marca `events.reminded_at` para no repetir. `remind_before_min` se elige por evento en el admin.
- **Cumpleaños:** solo el día que corresponde, en la **hora de las 9am (America/Lima)**, una vez
  (candado atómico `birthday_log` por member+fecha). Lee `members.birth_date` en vivo.
- **Fechas especiales (Navidad 25-dic, Año Nuevo 1-ene):** saludo a todos los suscritos a las 9am,
  una vez (array `SPECIAL` en el cron; usa `birthday_log` con `member_id` sentinela negativo -100/-101).
  Para agregar otra fecha fija, añadir al array `SPECIAL`.
- **Lo dispara cron-job.org** (gratis) cada 15 min. NO depende del GitHub Action (`.github/workflows/event-reminders.yml`),
  que en cuentas gratis corre cada 6–9h (poco fiable) y queda redundante.
- **`CRON_SECRET`** vive en Vercel (env, sensitive), en el secret de GitHub y en el header de cron-job.org —
  los tres deben coincidir. Al cambiarlo en Vercel hay que **redeploy** para que tome efecto.
