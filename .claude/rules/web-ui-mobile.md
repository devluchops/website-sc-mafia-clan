---
description: Clan MAFIA — tema, estilos inline y diseño móvil/PWA
paths: ["src/**/*.js", "src/app/globals.css", "public/manifest.*", "public/sw.js"]
---

## Clan MAFIA — UI, tema y móvil

### Reglas de estilo
- **Estilos inline** (no CSS modules). Colores con variables del tema, nunca hardcodear fuera de paleta.
- **Nada de `window.confirm/alert/prompt`** en el admin (se ven feos, fuera de estilo). Usar:
  - `askConfirm({ title, message, confirmLabel, danger })` → Promise<bool> para sí/no.
  - `openConfirm({ title, message, buttons:[{label,value,variant}], onClose })` para varios botones
    (p.ej. baja de miembro: *Eliminar y avisar / Eliminar sin avisar / Cancelar*).
  - Mensajes informativos cortos → `showMessage("✅/❌ ...")` (toast). Todo definido en `admin/page.js`.
- Fuente de títulos: **Oxanium** (`'Oxanium', sans-serif`). El admin usa a veces `'Cinzel', serif` en headings.
- **Sin emojis** en textos salvo que el dueño lo pida; excepción ya aceptada: saludos festivos/cumpleaños
  (🎂 🎄 🎆) y los íconos de secciones.

### Paleta
- Público: `--gold #ffc24e`, `--gold-hi #ffd87a`, bg `#090a0f`, `--live #4ee08a`, `--text-muted #8690a6`, `--text-light`.
- Admin (consts en `admin/page.js`): gold `#c9a84c`/`#ffc24e`, darkGold `#242a38`/`#3d3525`, bg `#1e1b18`/`#090a0f`,
  cardBg `#141826`, textLight `#e8dcc0`/`#eef1f8`, textMuted `#8b7b5e`/`#8690a6`.
- Razas: Terran azul, Zerg morado, Protoss dorado. Rol cumpleaños: rosado `#ff6fb5`.

### Móvil / PWA (es una app que se usa sobre todo en el celular)
- **Grids:** usar `repeat(auto-fit, minmax(Npx, 1fr))`, NO columnas fijas (`"1fr 1fr 1fr"`) —
  los fijos no colapsan en pantallas angostas. Ya se migró el admin a auto-fit; mantenerlo así.
- **Gutters:** 16px lateral en móvil (no 24). Paddings de modales/login moderados.
- **Tablas del admin:** clase `.admin-table` → en desktop es tabla, en móvil se apila como tarjetas
  (cada `<td>` necesita `data-label="..."`). No volver a poner `minWidth` grande inline.
- **Tap targets** ≥ ~40px.
- **Inputs de fecha** (`type="date"`): en iOS se ven distintos; normalizar con `WebkitAppearance:"none"`,
  `appearance:"none"`, `textAlign:"left"`, altura fija.
- **Teléfono:** selector de país (bandera + código) + número (miembros del extranjero).

### PWA
- Instalable; splash iOS generado en `src/app/pwa/splash/[size]` (el logo es JPEG, no PNG — detectar mime).
- **Banner de instalación (`InstallBanner`, montado en `layout.js`): es una tarjeta FIJA** para quien no
  tiene la app. Se oculta solo si ya está instalada (modo `standalone`) o si el usuario la cerró **en esta
  sesión** (`sessionStorage mafia_install_snoozed`, no un silencio permanente). Vuelve a salir en la próxima
  visita. Antes usaba un silencio de 7 días (`localStorage`) + timer iOS 2.5s + solo evento nativo en
  Android/escritorio → "no se montaba" cuando el navegador disparaba `beforeinstallprompt` antes del montaje.
- **Fix de la carrera:** un `<script>` inline en `layout.js` captura `beforeinstallprompt` apenas ocurre y lo
  guarda en `window.__bip`; el banner lo lee al montar (y sigue escuchando). Así no se pierde el instalador nativo.
- El botón siempre hace algo: **"Instalar"** dispara el instalador nativo (Android/escritorio) si hay evento;
  si no, **"Cómo instalar"** abre los pasos (iPhone → Safari 3 pasos; Android/otro → menú ⋮ → Instalar app).
- `public/sw.js`: NO cachea (fetch no-op) salvo la lógica de badge; el service worker no sirve JS viejo.
- Meta `apple-mobile-web-app-capable: yes` en el layout para el splash en iOS.
- Un link https **no** abre la PWA en iPhone (ver `web-auth-login`).

### Blog — galería de fotos (hasta 10)
- Un post de tipo imagen admite **hasta 10 fotos**. Se guardan en `posts.images` (JSONB, arreglo de URLs);
  `posts.image` sigue siendo la **portada** (= primera foto) para no tocar las tarjetas ni la lógica previa.
  Posts viejos (solo `image`) siguen funcionando: el front cae a `[image]`. Ver `web-database`.
- **Admin** (`admin/page.js`, modal de post): gestor de galería con input `multiple`, miniaturas con ✕ para
  quitar, contador `X/10` y tope duro de 10. Estado `postImageFiles` (File[] pendientes) + `postModal.post.images`
  (URLs ya subidas). Al guardar, `handleSavePost` sube cada File nuevo por `/api/admin/upload-post-image`
  (en bucle, el endpoint sigue siendo de a una) y manda `images` al `POST /api/admin/posts`.
- **Público** (`page-client.js`, `BlogSection`): en el detalle, 1 foto = imagen grande; varias = **mosaico**
  (grid) y al tocar abre un **visor/lightbox** (estado `lightbox`) con flechas ‹ ›, contador `i/total`,
  swipe en celular y teclado (← → Esc). La tarjeta del blog muestra la portada con un badge "N" si hay más de una.
- `/api/clan` mapea los posts campo por campo: **hay que incluir `images`** ahí (si no, no llega al front).
- La página `/post/[id]` reutiliza `PageClient`/`BlogSection`, así que hereda la galería sin cambios extra.
