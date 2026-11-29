---
description: Clan MAFIA — stack, estructura, build y despliegue (mapa general del proyecto)
paths: ["src/**", "next.config.*", "package.json", "vercel.json", "public/**"]
---

## Clan MAFIA — Arquitectura general

Web personal del clan de StarCraft "Clan MAFIA" (identidad **personal** devluchops).
Producción: **clanmafia.devluchops.space**.

### Stack
- **Next.js 14 App Router**, React 18.3.1, **JavaScript** (no TypeScript).
- **Estilos inline** en px (no CSS modules ni styled-components). CSS global: `src/app/globals.css`.
- Fuente de títulos: **Oxanium**. Tema negro-dorado (ver `web-ui-mobile`).
- **Neon Postgres** serverless (`@neondatabase/serverless`, `src/lib/db.js`).
- **NextAuth v4** (Discord + Google). Auth en `src/lib/auth.js`.
- **PWA** instalable (`public/manifest.*`, `public/sw.js`, splash iOS en `src/app/pwa/splash/`).
- Deploy en **Vercel** (Hobby). Imágenes de usuario en **Vercel Blob**.
- Integraciones: **Challonge** (torneos, ocultos), **Resend** (emails), **web-push** (notificaciones).

### Estructura clave
- `src/app/page-client.js` — sitio público (tabs inicio/blog/roster/events/rules).
- `src/app/admin/page.js` — panel admin (~6k líneas, una sola página con secciones por `activeSection`).
- `src/app/api/**` — endpoints (admin protegidos por sesión + permisos).
- `src/components/` — CalendarSection, Organigrama, NotifyBell, PushControls, EventRsvp, ActivePoll, MemberFinance, SocialIcons.
- `src/lib/` — auth, db, push, roles, memberLink, rsvp, polls, email, audit, challonge.

### Build (IMPORTANTE)
Compilar siempre con:
```bash
NODE_ENV=production npm run build
```
(evita un bug de styled-jsx con Node 24). Warnings benignos y esperados:
"web-push does not contain a default export" y "Dynamic server usage" en rutas API — **no son errores**.

### Documentación
- La doc del proyecto vive en `CLAUDE.md` (single source of truth para humanos).
- La config de Claude (estas reglas y skills) vive en `.claude/` — es configuración, no documentación; sí se puede crecer aquí.
- Mantener ambos al día: ver **[[web-keep-updated]]**.
