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
- **Modelo simple (decisión del dueño, 2026-11-30): la campanita SIEMPRE espeja los avisos del servidor**
  (últimos 30 de `push_log`), del más nuevo al más viejo, **sin filtros que escondan la lista**. Lo único
  por-dispositivo es `mafia_notif_last_seen_id` (`localStorage`) para el globito rojo de no-leídos.
- **"Marcar leídas"** (antes "Limpiar") solo apaga el globito rojo (pone `last_seen = maxId`); **no esconde
  nada**, los avisos siguen como historial del clan. Nada de esto toca `push_log` ni afecta a otros miembros.
- **Dispositivo nuevo arranca "al día":** en la primera carga guarda el max id como visto (no marca el historial como nuevo).
- **Por qué se simplificó:** antes había DOS filtros por-dispositivo que se peleaban — `mafia_notif_hidden_before_id`
  ("Limpiar", ocultaba por fecha) y `mafia_notif_dismissed_ids` (✕ por aviso). Dejaban la campanita en estados
  imposibles de entender: p.ej. vacía con los push ya en el celular, o mostrando **solo los 2 más viejos**
  (hidden_before ocultaba los viejos y dismissed los nuevos). Se **eliminaron ambos**; ya no se leen esos keys.
- **Estado vacío honesto:** el feed distingue **`loaded`/`loadError`** — no dice "no hay avisos" mientras carga;
  si la carga falla, muestra "Reintentar". `web-push`/`push_log` no cambian.
- **Recarga al reabrir la app:** además de `visibilitychange`, escucha `pageshow` (bfcache) y `focus` + un intervalo
  de 60s mientras está visible. En iOS (PWA) `visibilitychange` no siempre dispara al volver del multitarea, y la
  campana se quedaba congelada con la lista vieja (no mostraba los avisos nuevos).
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
- **Lo dispara cron-job.org** (gratis) cada 15 min. El GitHub Action (`.github/workflows/event-reminders.yml`)
  quedó **desactivado el 2026-12-02**: era redundante (cron-job.org es el disparador real) y fallaba con 401
  porque su secret `CRON_SECRET` quedó viejo tras rotarlo en Vercel el 29/11, mandando solo correos de fallo.
  Se le quitó el cron por horario; conserva `workflow_dispatch` para disparo manual (habría que actualizar
  primero el secret en GitHub si se quisiera reactivar).
- **`CRON_SECRET`** vive en Vercel (env, sensitive), en el secret de GitHub y en el header de cron-job.org —
  los tres deben coincidir. Al cambiarlo en Vercel hay que **redeploy** para que tome efecto.
