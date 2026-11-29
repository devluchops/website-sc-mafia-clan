---
name: clan-ship
description: Flujo para construir, subir y mergear un cambio en Clan MAFIA (rama, build, PR, merge, sync)
tags: [git, deploy, vercel, workflow]
---

# Clan MAFIA — Ship (build + PR + merge)

Flujo estándar para llevar un cambio a producción. Identidad **personal** (devluchops).
Ver reglas `web-git-deploy` y `web-architecture`.

## Antes de empezar
- Confirma la identidad git: `git config user.email` → `lvalencia1286@gmail.com`.
- Si vas a construir sobre algo recién mergeado por squash, **rama nueva desde `origin/main`** (no re-proponer commits squasheados).

## Pasos
```bash
# 1. Rama desde el remoto
git fetch origin -q
git checkout -B feat/<descripcion> origin/main

# 2. (hacer los cambios de código + actualizar la regla/skill afectada — ver web-keep-updated)

# 3. Build (debe decir "Compiled successfully"; warnings de web-push / Dynamic server usage son benignos)
NODE_ENV=production npm run build 2>&1 | grep -iE "Failed to compile|Error: |Compiled successfully" | head

# 4. Commit (sin atribución a Claude) + push personal
git add <archivos>
git commit -q -m "feat(area): descripcion breve"
GITHUB_TOKEN="" git push -u origin feat/<descripcion>

# 5. PR + merge squash
GITHUB_TOKEN="" gh pr create --repo devluchops/website-sc-mafia-clan --base main --head feat/<descripcion> \
  --title "feat(area): ..." --body "..."
GITHUB_TOKEN="" gh pr merge feat/<descripcion> --repo devluchops/website-sc-mafia-clan --squash --delete-branch

# 6. Sync local
git fetch origin -q; git checkout main -q; git pull origin main -q; git branch -D feat/<descripcion>
```

## Notas
- Si `gh pr merge` lo bloquea el clasificador: reintentar o pedir al dueño que mergee desde GitHub (no forzar).
- Cambios de env var en Vercel requieren **redeploy** para tomar efecto.
- Al terminar, si hubo trabajo real, actualizar el daily note personal (vault iCloud `obsidian-personal`).
