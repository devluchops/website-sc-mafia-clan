---
description: Clan MAFIA — Neon Postgres, manejo seguro de secretos y scripts de BD
paths: ["src/lib/db.js", "src/lib/*.js", "src/app/api/**", "scripts/**"]
---

## Clan MAFIA — Base de datos (Neon)

### Conexión
- Neon serverless: `src/lib/db.js` (`getDb()` → `neon(process.env.DATABASE_URL, { fetchOptions: { cache: 'no-store' } })`).
- **`cache: 'no-store'` es OBLIGATORIO (fix 2026-11-30):** el driver de Neon consulta por `fetch()`, y Next.js
  cachea esos `fetch` en su Data Cache. Sin desactivarlo, una ruta GET que **no** declare `export const revalidate = 0`
  sirve resultados **viejos** de la BD aunque la tabla haya cambiado. Pasó con `/api/notifications`: devolvía 2 avisos
  congelados (del 27-nov) aunque `push_log` tenía 10 — misma BD, mismo deploy, sin caché de CDN (`x-vercel-cache: MISS`),
  pero el `fetch` interno estaba cacheado. `/api/clan` no sufría porque sí tenía `revalidate = 0`. El `no-store` en
  `getDb` lo arregla para TODAS las rutas; igual conviene poner `dynamic='force-dynamic'` + `revalidate=0` en cada GET de datos.
- Tablas no tienen migraciones centrales: cada lib crea/parcha su tabla con `CREATE TABLE IF NOT EXISTS`
  y `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (idempotente). Mantener ese patrón.

### NUNCA volcar `.env.local`
`DATABASE_URL` es un secreto vivo (acceso a la BD). **No** hacer `cat/head/tail` de `.env.local`.
Extraer solo el campo necesario:
```bash
export DATABASE_URL="$(grep -m1 '^DATABASE_URL=' .env.local | cut -d= -f2- | tr -d '"'"'"'' | tr -d "'")"
```
El clasificador bloquea leer/echo de secretos (`CRON_SECRET`, etc.) — pedirle al dueño que los copie de Vercel.

### Scripts de BD (one-off)
- Escribir el script en el scratchpad y correrlo apuntando `NODE_PATH` al node_modules del proyecto
  (el scratchpad no tiene deps):
```bash
NODE_PATH=/Users/luisvalencia/Git/clan-mafia/node_modules node /ruta/al/scratchpad/script.js
```
- Usar backticks reales en los tagged templates de neon (no comillas raras) — correr desde archivo, no `-e`.
- Los **DELETE** en producción los bloquea el clasificador: para borrar datos, preferir el botón del admin
  (hay "Eliminar" por miembro/usuario) o pedir confirmación explícita al dueño.

### Tablas clave
- `members` (+ discord_id, google_sub, google_email, email, social_discord, birth_date, main_race, phone,
  link_token, linked_at, niveles por raza, rank, mmr, avatar, about_me…).
- `user_permissions` (keyed idealmente por member_id; también discord_id/discord_username — ver `web-members-permissions`).
- `roles`, `member_roles` (muchos-a-muchos). `event_rsvps`. `polls`, `poll_votes`.
- `push_subscriptions`, `push_log`. `events` (+ event_date, event_time, event_type, remind_before_min, reminded_at).
- `birthday_log` (candado de cumpleaños y fechas especiales; member_id negativo = sentinela de feriados).
- `clan_finance`, `clan_rules`, `clan_org`, `clan_info`, `posts` (+ `image` portada, `images` JSONB =
  galería hasta 10, `media_type`, `video_url`; ver `web-ui-mobile`), `videos`, `blog_subscribers`,
  `discord_authorized_users` (legacy allowlist).
