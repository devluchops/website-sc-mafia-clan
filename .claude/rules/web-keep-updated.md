---
description: Clan MAFIA — mantener SIEMPRE actualizadas estas reglas y skills en cada cambio
---

## Clan MAFIA — Las reglas y skills se actualizan en CADA cambio (obligatorio)

Esta regla no lleva `paths`: está **siempre activa**. Cada vez que se hace algo en este repo
(`clan-mafia`) que cambie comportamiento, convenciones o arquitectura, **en el mismo cambio** se
actualiza la regla/skill que corresponda. No es opcional y no se deja "para después".

### Qué cuenta como "algo que obliga a actualizar"
- Una **feature** nueva o modificada (auth, miembros, notificaciones, eventos, UI, etc.).
- Un **cambio de convención** o decisión del dueño (cómo se hace algo, qué se oculta, qué es obligatorio).
- Un **gotcha** descubierto (algo que rompió, una limitación, un paso no obvio) — igual de valioso que un acierto.
- Un **número/dato verificado** (una tabla nueva, un env var, un flujo de despliegue).
- Un **archivo/flujo nuevo** (endpoint, componente, script, cron, integración).

### Cómo se aplica (en el mismo PR del cambio)
1. Identifica la(s) regla(s) afectada(s) por el mapa de abajo.
2. Edita esa regla: agrega/corrige lo que cambió, en lenguaje claro. Si fue una decisión, di **por qué**.
   Si fue un error/gotcha, dilo con el **porqué**, que es lo que evita repetirlo.
3. Si el cambio no encaja en ninguna regla, **crea una nueva** `.claude/rules/web-<topic>.md`
   (frontmatter `description` + `paths`) y enlázala desde las relacionadas con `[[nombre]]`.
4. Si es un procedimiento repetible de Claude, crea/actualiza un skill en `.claude/skills/`.
5. Verifica que `CLAUDE.md` (doc para humanos) siga coherente; si el cambio es relevante para humanos, actualízalo también.
6. Commitea la actualización de la regla **junto con** el cambio de código, no en un PR aparte.

### Mapa área → regla
| Si tocaste… | Actualiza |
|---|---|
| Stack, estructura, build, deploy base | `web-architecture` |
| Login, vinculación, sesión, proveedores | `web-auth-login` |
| Roles, permisos, finanzas, perfil, alta de miembro | `web-members-permissions` |
| Push, campana, badge, cron, recordatorios, cumpleaños, feriados | `web-notifications` |
| RSVP, calendario, cumpleaños en calendario, detalle de evento | `web-events-features` / `web-events-centric` |
| Tema, estilos, móvil, PWA, tablas responsive | `web-ui-mobile` |
| Neon, secretos, scripts de BD, tablas | `web-database` |
| Git, identidad, PR/merge, Vercel, env vars | `web-git-deploy` |
| Un workflow repetible de Claude | un skill en `.claude/skills/` |

### Regla de oro
Si terminaste una tarea y **no** tocaste ninguna regla/skill, pregúntate si de verdad no cambió nada
documentable. Casi siempre sí: entonces actualízala antes de dar la tarea por cerrada.

### Por qué existe
Para que estas reglas no envejezcan (como pasó con otros proyectos donde la doc quedó desfasada y
hubo que redescubrir decisiones). La actualización es **parte de terminar el trabajo**, no un extra.
