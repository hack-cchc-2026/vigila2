---
name: daisyui-vigila2
description: Usar junto con la skill oficial de daisyUI cuando se cambie la interfaz de apps/web. Aplica el prefijo dui-, los temas del proyecto y los límites de la obra.
---

# daisyUI en Vigila2

La sintaxis oficial está en `.skills/daisyui/SKILL.md`. Esta skill solo dice cómo usarla en este repo.

## Orden

1. Lee `.skills/daisyui/SKILL.md`.
2. Lee la guía oficial del componente que vas a usar (`usage`, `colors`, `config` o `components/`).
3. Aplica las clases con prefijo `dui-`.
4. Respeta las reglas de abajo.

## Prefijo

La web configura `prefix: "dui-"`. Las clases oficiales se escriben con ese prefijo:

| Oficial | En Vigila2 |
|---|---|
| `btn btn-primary` | `dui-btn dui-btn-primary` |
| `card` + `card-body` | `dui-card` + `dui-card-body` |
| `tab tab-active` | `dui-tab dui-tab-active` |
| `modal` | no usar: la web ya tiene `.modal` para cámara y escáner |

Sin prefijo, daisyUI choca con clases propias y el escáner queda invisible.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Skill oficial | `.skills/daisyui/SKILL.md` |
| Tema y prefijo | `apps/web/src/app/daisyui.css` |
| Tema de la página | `apps/web/index.html` → `data-theme="vigila2"` |
| Vistas oscuras (3D, dashboard, módulos, arquitectura) | `data-theme="vigila2-noche"` en el contenedor |
| MCP Cursor | `.cursor/mcp.json` |
| MCP Claude Code | `.mcp.json` |
| MCP Grok Build | `.grok/config.toml` |

Servidor MCP: GitMCP `https://gitmcp.io/saadeghi/daisyui`. Sin claves. Blueprint oficial pide licencia y no va en el repo.

## Reglas de la obra

- Temas: `vigila2` (claro, mapa 2D) y `vigila2-noche` (oscuro).
- Textos de la interfaz en español. Roles de obra, nunca nombres de personas.
- Regla de oro: un botón. Hablar, foto o firma.
- Mapas SVG, canvas 3D, YOLO y planos: daisyUI es para barras, tarjetas, botones, tablas y formularios.
- No actives Preflight de Tailwind: rompe los mapas.
- `dui-stats` usa `grid-auto-flow: column`. Si las cifras deben partir en varias filas, fija `grid-auto-flow: row` en tu CSS.
- Las cuentas (stock, faltantes) siguen en código.
- Cámara: encuadra material, nunca identifica personas.
- No instales otra librería de UI.
- Iconos: solo `lucide-react` (`import { Camera } from "lucide-react"`). Heredan color y tamaño del texto (`.lucide` en `apps/web/src/app/styles.css`). Puntos de estado: `<Circle className="punto tono-ok" />` (`tono-ok`, `tono-riesgo`, `tono-error`, `tono-apagado`). Botón de solo icono: lleva `aria-label`. Los emojis quedan solo en textos que salen por WhatsApp o voz.

## Verificar

```bash
npm --prefix apps/web run build
```

Abre `http://localhost:5173` y recorre `?view=2d`, `?view=3d`, `?view=dashboard` y `?view=3d&scanner=1`. Las vistas desconocidas vuelven al mapa 2D; el escáner tiene que verse.
