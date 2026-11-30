---
description: Clan MAFIA — Web Push, campana/bandeja, badge, cron de recordatorios y cumpleaños
paths: ["src/lib/push.js", "public/sw.js", "src/components/NotifyBell.js", "src/components/PwaRegister.js", "src/app/api/notifications/**", "src/app/api/push/**", "src/app/api/admin/push/**", "src/app/api/cron/**"]
---

## Clan MAFIA — Notificaciones

### Web Push
- Librería `web-push` (VAPID). iPhone usa APNs (`web.push.apple.com`), Android FCM (`fcm.googleapis.com`).
  iOS requiere 16.4+ y la PWA **instalada** + permiso de notificaciones.
- Push **no entrega avisos pasados** — solo llega lo que se envía después de suscribirse.
- **TTL de 6h (`PUSH_TTL_SECONDS` en `src/lib/push.js`):** cada push caduca a las 6 horas. Sin TTL, `web-push`
  usa ~4 semanas y APNs/FCM **guardaban** el aviso y lo entregaban días después (al instalar la PWA o reconectar).
  Pasó el 2026-11-29: un miembro instaló la app y le llegaron 2 avisos del 27-nov ("Nuevo jeque Neo", "Ya estás
  en la app"). Con TTL corto, un aviso viejo expira y no se entrega tarde. Subirlo/bajarlo = cambiar esa constante.
- Tablas: `push_subscriptions` (endpoint, p256dh, auth, user_agent, topics, **discord_id** para segmentar),
  `push_log` (title, body, url, kind, sent_by, sent, removed, total, **results** JSONB por dispositivo, detail).
- `sendPushToAll(payload, meta)`: filtra por `topic` y por `meta.audience` (`{type:'all'|'race'|'rank', value}`);
  registra resultado por dispositivo (`deviceLabel`). Al suscribirse se guarda el `discord_id` del logueado
  para poder enviar por raza/rango.

### Admin (compositor)
- `/admin` sección Notificaciones: título, mensaje corto, detalle ampliado, enlace, y **audiencia**
  (Todos / por raza / por rango). Historial con **detalle de dispositivos colapsable** (botón "Ver dispositivos").

### Notificación opcional en acciones del admin (alta/baja/blog/evento)
Decisión del dueño (2026-11-29): varias acciones pueden **mandar un push opcional** a todos. Cada una
acepta un flag `notify` en el body y lo dispara con `sendPushToAll` (no bloquea la respuesta si falla):
- **Alta de miembro** (`POST /api/admin/members`, miembro nuevo): `notify === true` → "¡{nombre} se unió al clan! 🎉" (url `/#roster`). Checkbox en el modal "Agregar Miembro", **marcado por defecto**.
- **Baja de miembro** (`DELETE /api/admin/members`): `notify === true` → "{nombre} dejó el clan" (url `/#roster`). Al eliminar sale un `confirm` extra **opt-in** (Aceptar = avisar, Cancelar = sin avisar).
- **Blog nuevo** (`POST /api/admin/posts`, post nuevo): `notify === true` → "Nuevo en el blog: {título}" (url `/#blog`). Checkbox en el modal, marcado por defecto. (Es **aparte** del email a suscriptores que ya existía.)
- **Evento nuevo** (`POST /api/admin/events`): el push que ya existía ahora respeta `notify` (**default `true`**, o sea `notify !== false`); el checkbox del modal permite desmarcarlo.
- **Encuesta nueva** (`POST /api/admin/polls`): push "Nueva votación del clan 🗳️" (url `/`), `notify !== false` (checkbox en la sección Votaciones). `kind: encuesta`.
- **Segmentación por raza/rango** usa `push_subscriptions.member_id` (no `discord_id`) — ver `web-members-permissions`.
- Regla: alta/baja/blog usan **opt-in explícito** (`=== true`) para que creaciones por script no manden push; evento mantiene default-on por compatibilidad. El flag solo aplica a **creación** (no en edición: el checkbox se oculta si hay `id`).
- La sección Miembros es `#roster` en el sitio público (id del tab "Miembros").

### Campana / bandeja (NotifyBell)
- "Centro de avisos": lee `/api/notifications` (público, `no-store`), ordena por id desc.
- No-leídos por dispositivo con `localStorage`: `mafia_notif_last_seen_id`, `mafia_notif_hidden_before_id`
  (botón "Limpiar"), `mafia_notif_dismissed_ids` (✕ por aviso).
- **Todo es POR DISPOSITIVO** (decisión del dueño, confirmada): "Limpiar", la ✕ y el "ya visto" viven solo en
  el `localStorage` de ese navegador. **El servidor (`push_log`) no se toca** → no borra para el clan, otros
  dispositivos ven los avisos igual, y las **nuevas** (id mayor que `hidden_before`) siguen apareciendo en todos.
- **Dispositivo nuevo arranca "al día":** en la primera carga guarda el max id como visto (no marca el historial como nuevo).
- **Estado vacío honesto (fix 2026-11-30):** la campanita mostraba "Todavía no hay avisos" aunque los push sí
  llegaran al celular (estaban en `push_log`, pero el filtro `hidden_before` de "Limpiar" los ocultaba en ese
  aparato, o la primera carga aún no resolvía). Ahora el feed distingue: **`loaded`/`loadError`** (no dice "no hay
  avisos" mientras carga; si falla, botón "Reintentar"); y si "Limpiar" ocultó avisos que aún existen en el
  servidor (`hiddenCount > 0`), muestra **"Limpiaste los avisos anteriores → Ver anteriores (N)"** (`showPrevious`
  pone `hidden_before = 0`) para recuperarlos. Así nunca parece rota. `web-push`/`push_log` no cambian.
- **Recarga al reabrir la app:** además de `visibilitychange`, escucha `pageshow` (bfcache) y `focus` + un intervalo
  de 60s mientras está visible. En iOS (PWA) `visibilitychange` no siempre dispara al volver del multitarea, y la
  campana se quedaba congelada con la lista vieja (no mostraba los avisos nuevos). Los filtros por dispositivo
  (dismissed / hidden_before / last_seen en localStorage) se respetan igual al recargar.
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
