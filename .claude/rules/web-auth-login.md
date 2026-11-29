---
description: Clan MAFIA — login cerrado + vinculación por link de miembro (Google/Discord)
paths: ["src/lib/auth.js", "src/lib/memberLink.js", "src/app/login/**", "src/app/vincular/**", "src/app/api/auth/**", "src/app/api/link/**", "src/app/api/admin/members/link/**", "src/app/profile/**", "src/components/PushControls.js"]
---

## Clan MAFIA — Autenticación (login cerrado + vinculación)

### Modelo (decisión del dueño, 2026-11-29)
- **Login CERRADO:** solo entra quien ya está vinculado a un miembro, o quien abre un **link de acceso** válido. No hay registro abierto ni login por correo/contraseña.
- Proveedores: **Discord** y **Google** (NextAuth v4). Google es opcional: solo se habilita si existen `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`.

### Vinculación por link
- Cada miembro tiene un **link único**: `/vincular?token=<token>`. Se obtiene desde el admin
  (botón "🔗 Link acceso" por miembro, o modal "Dar acceso"), vía `POST /api/admin/members/link`.
- **El token se REUTILIZA (decisión del dueño, 2026-11-29):** copiar el link varias veces **no** lo
  cambia, así no se invalida un link ya enviado. La API usa `getOrCreateLinkToken` por defecto
  (devuelve el existente; solo genera si no hay). Para invalidar a propósito, mandar `regenerate: true`
  (checkbox "🔄 Generar un link nuevo" en el modal "Dar acceso") → usa `generateLinkToken`.
  - **El token no caduca solo.** El cartel "link no válido o ya expiró" en `/vincular` significa que el
    token **ya no existe** (se regeneró, o llegó cortado). No implica que el miembro ya se vinculó.
  - `generateLinkToken` / `getOrCreateLinkToken` viven en `src/lib/memberLink.js`.
- La página `/vincular` guarda el token en una cookie (`mafia_link_token`) y llama a `signIn`.
- El callback `signIn` de `auth.js` lee esa cookie (`cookies()` de next/headers) y, si es válida,
  **vincula el proveedor al miembro** (`linkProviderByToken`): guarda `discord_id` o `google_sub`/`email`.
- **Sin duplicados:** el token apunta a un solo miembro; si ese Discord/Google ya pertenece a otro,
  se rechaza y redirige a `/vincular?error=dup`.
- Tras vincular → redirige a `/profile?completar=1` (completar datos obligatorios, ver `web-members-permissions`).
- El segundo proveedor se vincula desde el **perfil** (`/api/link/self` deja una cookie y re-loguea).

### Duración de la sesión
- `session: { strategy: "jwt", maxAge: 90 días, updateAge: 1 día }` en `auth.js` (decisión del dueño, 2026-11-29)
  para que los miembros no se deslogueen seguido. El default de NextAuth era 30 días.
- **El push NO depende de la sesión:** las suscripciones viven en `push_subscriptions` (device + BD) y
  persisten aunque el miembro esté deslogueado. Cerrar sesión no desuscribe. En iPhone, iOS puede borrar
  el almacenamiento de la PWA si no se abre en mucho tiempo (eso sí puede perder la cookie de sesión).

### Gate de aceptación de reglas (al loguearse)
- Todo miembro autenticado que aún no aceptó las reglas ve un **popup bloqueante al loguearse**
  (`RulesGate`, montado dentro de `SessionProvider`). Solo puede **aceptar** (tras scroll hasta el final)
  o **cerrar sesión**. Se guarda `members.rules_accepted_at`. Detalle completo en `web-members-permissions`.

### Sesión (callback `session` en auth.js) — resolución por MIEMBRO
Resuelve el miembro por **cualquiera** de: `discord_id`, `social_discord` (usuario), `google_sub`, o `email`.
Expone en `session.user`: `memberId`, `isMember`, `roles` (array), `hasDiscord`, `hasGoogle`, `permissions`, `discordId`.
- Los **permisos** se resuelven por el miembro (discord_id / usuario / member_id), no solo por discord_id
  (ver `web-members-permissions`). Esto permite que un admin que entra por Google conserve sus permisos.

### iOS / PWA
- En iPhone un link https **nunca** abre la PWA instalada (limitación dura de Apple; lo único que la abre
  es tocar una notificación push). Por eso el link abre el navegador para vincular; el uso diario es la app
  instalada entrando con Google/Discord. No perseguir trucos `webapp://` (rotos). Solución completa = app
  nativa + Universal Links (otro proyecto). Hay un aviso en `/vincular` y en el perfil explicando esto.

### Identidad / seguridad
- Proyecto **personal** (devluchops). Nunca mezclar con cuentas/servicios de trabajo (CMI/OVG).
