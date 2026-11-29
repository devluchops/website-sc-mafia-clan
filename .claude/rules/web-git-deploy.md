---
description: Clan MAFIA — identidad git personal, flujo de PR/merge y deploy en Vercel
paths: [".github/**", "vercel.json", "package.json", ".claude/**"]
---

## Clan MAFIA — Git, PR y despliegue

### Identidad PERSONAL (crítico)
Proyecto personal **devluchops**. Los commits van con:
- `user.name = "Luis Valencia"`, `user.email = "lvalencia1286@gmail.com"`.
- Verificar: `git -C . config user.email` → debe ser el personal, nunca el de trabajo.
- Push con `GITHUB_TOKEN=""` (usa el remoto `github-personal.com`). Repo: `devluchops/website-sc-mafia-clan`.
- **Nunca** mezclar con CMI/OVG (Jira, Confluence, JumpCloud, Teams, obsidian OVG). El daily note va al
  **vault personal** (iCloud `obsidian-personal`), no al de OVG.

### Flujo de cambios
1. Nunca commitear directo a `main`. Rama desde `origin/main`:
   `git checkout -B feat/xxx origin/main`.
2. Build **`NODE_ENV=production npm run build`** debe quedar verde (ver `web-architecture`).
3. Commit (sin atribución a Claude), push con `GITHUB_TOKEN=""`, PR con `gh pr create`, merge `--squash --delete-branch`.
4. Volver a `main`, `git pull`, borrar la rama local.

### Gotcha del squash-merge
Tras un squash-merge, re-proponer la misma rama deja la BD de PRs en estado raro. Si hay que seguir
construyendo sobre algo ya mergeado: **rama nueva desde `origin/main`** y traer solo lo nuevo
(`git checkout origin-branch -- archivos` o cherry-pick de los commits nuevos). No re-proponer commits ya squasheados.

### Fricción con el clasificador
`gh pr merge` y los `DELETE` en BD a veces los bloquea el clasificador de Claude Code ("Destructive/Unwanted").
A veces pasan, a veces no. Si bloquea: reintentar o pedirle al dueño que mergee desde GitHub. No forzar.

### Vercel
- Proyecto `website-sc-mafia-clan` (team `lvalencia1286-2164s-projects`). IDs en `CLAUDE.md`.
- Env vars sensibles (CRON_SECRET, GOOGLE_*, VAPID, DATABASE_URL, RESEND, CHALLONGE, BLOB) viven en Vercel.
  Cambiar una env requiere **redeploy** para que tome efecto. Las `sensitive` no se pueden ver luego (poner valor nuevo).
- `NEXT_PUBLIC_*`: cuidado con saltos de línea/espacios al final — usar `.trim()` al leerlas (ej. `NEXT_PUBLIC_SITE_URL`).
