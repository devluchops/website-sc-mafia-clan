---
description: Clan MAFIA — roles vs permisos unificados en Miembros; socios ven finanzas
paths: ["src/app/admin/page.js", "src/lib/roles.js", "src/app/api/admin/members/**", "src/app/api/profile/**", "src/app/profile/**", "src/components/MemberFinance.js", "src/app/api/finance/**"]
---

## Clan MAFIA — Miembros, Roles y Permisos

### Una sola fuente de verdad: el MIEMBRO
Todo (link de acceso, roles, permisos) se gestiona desde **Admin → Miembros → Ver detalle**.
La pestaña **"Permisos" está oculta del menú** (código intacto, reversible con `false &&`); no reintroducirla
sin que el dueño lo pida. "Usuarios y Permisos" quedó como vista de resumen.

### ROLES ≠ PERMISOS (no confundir)
- **Roles del clan** (`roles` / `member_roles`, muchos-a-muchos, `src/lib/roles.js`): etiquetas/grupos.
  Un miembro puede tener varios: `socio`, `veterano`, `streamer`, `caster`.
  - **El único con efecto funcional hoy es `socio` → ve las finanzas.** Los demás son decorativos.
- **Permisos** (`user_permissions`): capacidades de administración —
  `is_admin` (acceso total), `can_publish_blog/videos/events`, `can_edit_rules`,
  `can_manage_members`, `can_manage_permissions`, `can_manage_build_orders`.
- Un miembro normal no necesita ni roles ni permisos (igual comenta, vota, RSVP, edita su perfil).

### TODA acción de usuario se ancla al MIEMBRO (no a discord_id) — decisión del dueño, 2026-11-29
Como el login puede ser Google **o** Discord, nada que identifique al usuario puede depender de `discord_id`
(un miembro solo-Google no tiene). Usar siempre `session.user.memberId`. Ya migrado:
- **Encuestas** (`poll_votes.member_id`, unique `(poll_id, member_id)`), **RSVP** (`event_rsvps.member_id`),
  **perfil** (`/api/profile` resuelve por `memberId`), **comentarios** (`blog_comments.member_id`),
  **suscripciones push** (`push_subscriptions.member_id`, para segmentar por raza/rango).
- Patrón de migración: `ADD COLUMN IF NOT EXISTS member_id` + backfill desde `discord_id` + índice único nuevo;
  se conserva `discord_id` (nullable) por compatibilidad/historial. Votar/RSVP exigen `memberId` (403 si no es miembro).
- **Al agregar una feature nueva con acción de usuario, anclarla a `member_id` desde el inicio.** No usar `discord_id`.

### Permisos keyed por member (clave)
- Los permisos se **anclan por `member_id`** con upsert **convergente** (`/api/admin/members/permissions`):
  encuentra la fila existente por member_id / discord_id / discord_username y la actualiza + ancla al member_id.
  Esto evita filas duplicadas/desincronizadas.
- La sesión resuelve permisos por el miembro (ver `web-auth-login`), así aplican entres por Discord o Google.

### Finanzas
- **Finanzas las ven solo `socio` o `is_admin`** (API `/api/finance/summary` y componente `MemberFinance`
  validan `roles.includes("socio") || permissions.is_admin`). Admin ve todo.

### Perfil del miembro — datos obligatorios al vincularse
- Tras vincular, el miembro cae en `/profile?completar=1`.
- **Obligatorios:** fecha de **cumpleaños**, **raza principal** y **teléfono/WhatsApp**.
- **Gate bloqueante (`ProfileGate`, decisión del dueño 2026-11-29):** si a un miembro autenticado le falta
  alguno de los 3, un popup bloqueante lo obliga a completarlos (no puede usar el sitio; única salida =
  cerrar sesión). Aparece **después** del gate de reglas (`z-index` 3900 < 4000). Montado en `layout.js`
  dentro de `SessionProvider`; no se renderiza en `/admin`, `/login`, `/vincular` ni `/profile`.
  - **Por qué existe:** el `/profile?completar=1` + banner era **blando** — solo impedía *guardar*, no *salir*,
    así que un miembro (p.ej. "MAFIA]`PC", Google) entraba, aceptaba reglas y se iba sin cumpleaños → quedaba
    con `birth_date/main_race/phone` en NULL. El gate lo vuelve obligatorio de verdad.
  - El form del gate manda el **perfil completo** al `PUT /api/profile` (que sobrescribe con `|| null`), para
    no borrar avatar/redes/about_me. La página `/profile` sigue teniendo el editor completo (ahí el banner + no-deja-guardar).
- Teléfono con **selector de país** (bandera + código) para miembros del extranjero.
- `/api/profile` permite editar: about_me, avatar, phone, birth_date, main_race, redes sociales.

### Alta de miembro
- El formulario de alta pide nombre, **email**, **usuario de Discord**, niveles por raza, rango, avatar —
  para que un miembro nuevo quede completo y pueda loguear.

### Aceptación de reglas (gate al loguearse) — decisión del dueño, 2026-11-29
Todo miembro autenticado debe **aceptar las reglas del clan una vez**. Es un gate bloqueante que
aparece **al loguearse** (nuevo o alguien que ya venía usando el sitio sin haber aceptado). Una vez
aceptado, no vuelve a salir.
- **Solo aplica a miembros autenticados** (`session.user.isMember && memberId`). Visitante no logueado
  o no-miembro: no lo ve nunca.
- Se guarda **solo la fecha** en `members.rules_accepted_at` (idempotente, `ADD COLUMN IF NOT EXISTS`;
  `COALESCE` para no pisar la primera aceptación). **No cambia el roster ni oculta a nadie** — decisión
  explícita del dueño para no romper la lista pública.
- El popup muestra las **reglas actuales** (`clan_rules`, agrupadas por categoría, mismo estilo que la
  sección pública). El botón "Acepto" se habilita **solo tras hacer scroll hasta el final** + marcar la
  casilla. La única salida sin aceptar es **cerrar sesión** (botón "Salir" = `signOut`). Sin X, sin
  cerrar tocando afuera.
- Piezas: `src/lib/rulesAcceptance.js` (ensure/get/accept), `src/app/api/me/rules-acceptance/route.js`
  (GET estado + reglas; POST acepta, 401/403 si no es miembro), `src/components/RulesGate.js` (montado
  **dentro** de `SessionProvider` en `layout.js` porque usa `useSession`; no se renderiza en `/admin`
  ni `/login`). Ver también `web-auth-login`.
- **Visible en el admin:** en **Miembros** cada fila muestra un chip "✓ Reglas: fecha" / "⏳ Reglas pendientes"
  y el detalle (Ver detalle) una tarjeta "📜 Reglas del clan" con la fecha o "Pendiente". El GET
  `/api/admin/members` ya hace `SELECT *`, así que `rules_accepted_at` viene solo (sin tocar la API).

### Datos útiles
- Admins actuales: Scarface, Roma, Josech. Socio: Josech (y los que marque el dueño con el chip).
- "Socio" es un rol **nuevo** (no existía dato previo): hay que marcarlo por miembro.
