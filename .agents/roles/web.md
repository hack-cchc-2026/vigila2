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
- No identificar personas en cámara.
- Interfaz: sigue la sección «Interfaz» de `AGENTS.md` (Raleway + daisyUI 5 con prefijo `dui-`). Lee `.skills/daisyui/SKILL.md` (oficial) y `.skills/daisyui-vigila2/SKILL.md`.

## Verificación

```bash
npm --prefix apps/web run build
```

```bash
node apps/web/tests/navigation.ts
```

Abrir `?view=2d`, `?view=3d`, `?view=dashboard`, `?view=3d&scanner=1` y `?sender`.
