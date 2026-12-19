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
- Interfaz: lee `.skills/daisyui/SKILL.md` (oficial) y `.skills/daisyui-vigila2/SKILL.md`. Clases con prefijo `dui-`.

## Verificación

```bash
npm --prefix apps/web run build
```

Abrir `?view=2d`, `3d`, `dashboard`, `modules`, `architecture`, `building` y `?sender`.
