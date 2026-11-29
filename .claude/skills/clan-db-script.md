---
name: clan-db-script
description: Correr un script one-off contra la BD Neon de Clan MAFIA de forma segura (sin exponer secretos)
tags: [database, neon, scripts]
---

# Clan MAFIA — Script one-off de BD (Neon)

Para consultas/arreglos puntuales contra producción. Ver regla `web-database`.

## Reglas
- **Nunca** `cat` de `.env.local`. Extraer solo `DATABASE_URL`.
- Escribir el script en el **scratchpad** y apuntar `NODE_PATH` al node_modules del proyecto.
- Usar **backticks reales** en los tagged templates de neon (correr desde archivo, no `node -e`).
- Los **DELETE** en producción los bloquea el clasificador → preferir el botón "Eliminar" del admin, o pedir confirmación al dueño.

## Plantilla
Archivo en scratchpad, p.ej. `.../scratchpad/q.js`:
```js
const { neon } = require("@neondatabase/serverless");
const sql = neon(process.env.DATABASE_URL);
(async () => {
  const rows = await sql`SELECT id, name FROM members ORDER BY id LIMIT 20`;
  console.log(JSON.stringify(rows, null, 2));
})().catch((e) => { console.error(e.message); process.exit(1); });
```
Ejecutar:
```bash
cd /Users/luisvalencia/Git/clan-mafia
export DATABASE_URL="$(grep -m1 '^DATABASE_URL=' .env.local | cut -d= -f2- | tr -d '"'"'"'' | tr -d "'")"
NODE_PATH=/Users/luisvalencia/Git/clan-mafia/node_modules node /ruta/scratchpad/q.js
```

## Ejemplos útiles
- Marcar rol socio: insertar en `member_roles` (role_id del `socio`) para el `member_id`.
- Dar admin: upsert en `user_permissions` por `discord_id`/`member_id` (ver `web-members-permissions`).
- Tablas: ver `web-database`.
