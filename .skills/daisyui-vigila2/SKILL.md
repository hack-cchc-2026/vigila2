---
name: daisyui-vigila2
description: Usar con la documentación oficial de daisyUI (MCP daisyui-gitmcp) cuando se cambie la interfaz de apps/web. Aplica Raleway, el prefijo dui-, el tema claro con la paleta #362AEE/#772BED y los límites de la obra.
---

# Interfaz de Vigila2: Raleway + daisyUI

La sintaxis oficial está en el MCP `daisyui-gitmcp` (`.mcp.json`). Esta skill dice cómo usarla en este repo. La regla corta está en `AGENTS.md` → «Interfaz».

## Orden

1. Consulta en el MCP `daisyui-gitmcp` la guía oficial del componente que vas a usar.
2. Si el cambio es un flujo (captura, pregunta, firma, estados), sigue `.skills/ux-workflows/SKILL.md`.
3. Aplica las clases con prefijo `dui-`.
4. Respeta las reglas de abajo.

## Tipografía: Raleway

| Qué | Dónde |
|---|---|
| Paquete | `@fontsource-variable/raleway` (OFL-1.1, alojado; sin Google Fonts ni CDN) |
| Carga | `apps/web/src/main.tsx` → `import "@fontsource-variable/raleway"` |
| Token | `apps/web/src/app/daisyui.css` → `@theme static { --font-sans: "Raleway Variable", … }` |
| Uso en CSS | `font-family: var(--font-sans)` o heredar. Utilidad Tailwind: `font-sans` |
| Uso en canvas | `"Raleway Variable", Raleway, sans-serif` (un canvas no hereda CSS) |

Pesos: 400 texto · 500 etiquetas y campos · 600 botones y pestañas · 700 títulos · 800 cifras clave.
No agregues otra familia. Los planos (`public/drawings/*.svg`) se ven como imagen y no cargan fuentes de la página: quedan con la suya.

## Prefijo

La web configura `prefix: "dui-"`. Las clases oficiales se escriben con ese prefijo:

| Oficial | En Vigila2 |
|---|---|
| `btn btn-primary` | `dui-btn dui-btn-primary` |
| `card` + `card-body` | `dui-card` + `dui-card-body` |
| `tab tab-active` | `dui-tab dui-tab-active` |
| `modal` | no usar: diálogos con `<dialog>` nativo (`.skills/ux-workflows/SKILL.md`) |

Sin prefijo, daisyUI choca con clases propias de los mapas y del dashboard.

## Componentes

| Necesidad | Componente |
|---|---|
| Acción | `dui-btn` (+ `dui-btn-primary` solo para la acción principal de la vista; `dui-btn-ghost`, `dui-btn-outline`, `dui-btn-soft`, `dui-btn-circle`, tamaños `dui-btn-sm`/`-xs`) |
| Navegación entre vistas | Sidebar global: `dui-drawer lg:dui-drawer-open` + `dui-menu` (`app/AppShell.tsx`). Vistas nuevas: solo en `app/navigation.ts` |
| Pestañas dentro de una vista | `dui-tabs dui-tabs-box` + `dui-tab` |
| Barra superior | `dui-navbar` |
| Bloque de contenido | `dui-card` + `dui-card-body` + `dui-card-title` |
| Estado corto | `dui-badge` (`-success`, `-warning`, `-error`, `-info`, `-ghost`) |
| Mensaje | `dui-alert` |
| Cifras | `dui-stats` + `dui-stat` |
| Tabla de datos | `dui-table` |
| Avance | `dui-progress` / `dui-radial-progress` |
| Campo | `dui-input`, `dui-select`, `dui-textarea`, `dui-file-input`, `dui-toggle`, `dui-range` |
| Cargando | `dui-loading` |
| Chat | `dui-chat` |
| Botones juntos | `dui-join` |

Todo `<button>` lleva `dui-btn` (o `dui-tab`). No crees variantes de botón en CSS. Para ajustes usa utilidades de Tailwind; CSS propio solo para posición o tamaño que daisyUI y Tailwind no cubren.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Documentación oficial | MCP `daisyui-gitmcp` |
| Flujos y estados | `.skills/ux-workflows/SKILL.md` |
| Tema, prefijo y fuente | `apps/web/src/app/daisyui.css` |
| Tema de la página | `apps/web/index.html` → `data-theme="vigila2"` (claro, para todas las vistas) |
| Tema oscuro opcional | `vigila2-noche`: no se aplica salvo que se pida una vista oscura |
| MCP Claude Code | `.mcp.json` |

Servidor MCP: GitMCP `https://gitmcp.io/saadeghi/daisyui`. Sin claves. Blueprint oficial pide licencia y no va en el repo.

## Reglas de la obra

- Tema claro `vigila2` por defecto en todas las vistas. Paleta: blanco suave `#FAFAFD` (base), `#362AEE` (`primary`), `#772BED` (`secondary`), texto `#1E1B3A`.
- Bordes apenas redondeados: `--radius-selector` 4 px, `--radius-field` 6 px, `--radius-box` 8 px (`daisyui.css`). En CSS, `var(--radius-*)`; en clases, `rounded-box`/`-field`/`-selector`. Nada de `rounded-full` salvo puntos y avatares.
- `primary` solo para la acción principal de cada vista; `secondary` para acciones de apoyo y acentos.
- Colores semánticos del tema, nunca el hex de la marca escrito a mano. Hex fijo solo para datos de dominio (semáforo, agentes, flujos), y series de gráficos.
- Textos de la interfaz en español. Roles de obra, nunca nombres de personas.
- Regla de oro: un botón. Hablar, foto o firma.
- Mapas SVG, canvas 3D y planos conservan su render: daisyUI es para barras, tarjetas, botones, tablas y formularios.
- Botones de firma: conservar `disabled` y sus textos exactos.
- No actives Preflight de Tailwind: rompe los mapas.
- `dui-stats` usa `grid-auto-flow: column`. Si las cifras deben partir en varias filas, fija `grid-auto-flow: row` en tu CSS.
- Las cuentas (stock, faltantes) siguen en código.
- Ninguna vista identifica personas.
- No instales otra librería de UI ni otra fuente.
- Iconos: solo `lucide-react` (`import { Camera } from "lucide-react"`). Heredan color y tamaño del texto (`.lucide` en `apps/web/src/app/styles.css`). Puntos de estado: `<Circle className="punto tono-ok" />` (`tono-ok`, `tono-riesgo`, `tono-error`, `tono-apagado`, mapeados a `success`, `warning`, `error` y `base-content/40` del tema). Botón de solo icono: lleva `aria-label`. Los emojis quedan solo en textos que salen por WhatsApp o voz.

## Verificar

```bash
npm --prefix apps/web run build
node apps/web/tests/navigation.ts   # BROWSER_PATH=<chromium> fuera de Windows
```

Abre `http://localhost:5173` y recorre desde el sidebar las ocho vistas (`?view=2d`, `3d`, `dashboard`, `cases`, `inventory`, `planning`, `operations`, `simulation`), también a 360 px. Las vistas desconocidas vuelven al mapa 2D.
