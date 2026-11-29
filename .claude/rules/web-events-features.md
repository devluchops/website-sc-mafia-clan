---
description: Clan MAFIA — funciones de Eventos (RSVP, calendario, cumpleaños computados)
paths: ["src/components/CalendarSection.js", "src/components/EventRsvp.js", "src/app/event/**", "src/app/api/events/**", "src/app/api/clan/**", "src/lib/rsvp.js"]
---

## Clan MAFIA — Funciones de Eventos

Complementa `web-events-centric` (la decisión de nav). Aquí, las funciones.

### RSVP (asistencia)
- En la página del evento (`/event/[id]`), componente `EventRsvp`: botones **Voy / Tal vez / No voy**
  con contadores en vivo. Requiere sesión para confirmar.
- API `/api/events/rsvp` (GET contadores + mi voto; POST set). Tabla `event_rsvps` (`src/lib/rsvp.js`).

### Calendario (CalendarSection)
- Recibe `events` y **`members`** (pasar siempre ambos: en el sitio público y en el admin).
- **Cumpleaños computados:** NO se guardan como filas de evento; se calculan de `members.birth_date`
  para el mes visible (tipo `cumple`, rosado). Si el miembro cambia/borra su fecha, el calendario y el
  aviso lo reflejan solos. Al tocar un cumple lleva a `/#roster` (no es editable).
- `/api/clan` debe devolver `birth_date` en el mapeo de members (lo usa el calendario).
- **Fechas especiales fijas** (Navidad 25-dic, Año Nuevo 1-ene) también se muestran computadas en el
  calendario (tipo `especial`, rosa-rojo, no clickeables). Para agregar otra, editar `specialEvents` en CalendarSection.

### Recordatorios
- Al **crear** un evento se manda push al instante. Los **recordatorios previos** (remind_before_min) y
  los saludos de cumpleaños/fechas especiales los dispara el cron — ver `web-notifications`.
