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
- **Obligatorios:** fecha de **cumpleaños**, **raza principal** y **teléfono/WhatsApp** (validación + banner;
  no deja guardar sin ellos).
- Teléfono con **selector de país** (bandera + código) para miembros del extranjero.
- `/api/profile` permite editar: about_me, avatar, phone, birth_date, main_race, redes sociales.

### Alta de miembro
- El formulario de alta pide nombre, **email**, **usuario de Discord**, niveles por raza, rango, avatar —
  para que un miembro nuevo quede completo y pueda loguear.

### Datos útiles
- Admins actuales: Scarface, Roma, Josech. Socio: Josech (y los que marque el dueño con el chip).
- "Socio" es un rol **nuevo** (no existía dato previo): hay que marcarlo por miembro.
