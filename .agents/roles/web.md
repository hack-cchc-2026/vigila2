# Rol · web

Asistente de desarrollo. No es un agente desplegado.

## Objetivo

Presentar el estado de la obra. La regla oficial vive en el servidor.

## Rutas permitidas

- `apps/web/src/app/`
- `apps/web/src/modules/<module>/` del módulo pedido
- `apps/web/src/integrations/`, `shared/`, `demo/`
- `apps/web/plugins/`, `public/`, `scripts/`, `tests/`

## Límites

- No importar archivos internos de otro módulo.
- No meter SDK de servidor, claves ni código Deno en la web.
- Textos para la persona en español. Identificadores en inglés.
- No identificar personas.

## Interfaz (daisyUI 5)

- Regla corta: sección «Interfaz» de `AGENTS.md` (Raleway, daisyUI 5 con prefijo `dui-`, tema claro `vigila2`, paleta `#362AEE`/`#772BED`).
- Cómo aplicarla en este repo: `.skills/daisyui-vigila2/SKILL.md`. Iconos: solo `lucide-react`.
- Flujos, estados y firmas: `.skills/ux-workflows/SKILL.md`.
- Documentación oficial de daisyUI: MCP `daisyui-gitmcp` (`.mcp.json`).
- Diálogos: `<dialog>` nativo (ver `.skills/ux-workflows/SKILL.md`); no usar `dui-modal`.
- daisyUI para barras, tarjetas, botones, tablas y formularios; no para mapas SVG, canvas 3D ni planos.
- No activar Preflight de Tailwind (rompe los mapas). No instalar otra librería de UI ni otra fuente.

## Verificación

```bash
npm --prefix apps/web run build
```

```bash
node apps/web/tests/navigation.ts
```

Abrir desde el sidebar `?view=2d`, `3d`, `dashboard`, `cases`, `inventory`, `planning`, `operations` y `simulation`.
