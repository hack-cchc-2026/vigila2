# Vigila2 · instrucciones para agentes de código

Hack CChC 2026 · Track 02 «Agentes para la obra». Repo **público**. Entrega: domingo 20-dic-2026 antes de las 14:00.

Arquitectura vigente: `REMATCH.md` · índice: `ideas/index.md` · equipo y ramas: `PLANNING.md`.

## Regla de oro

Para la persona en obra, **un botón**: habla o saca una foto, y firma. Los agentes miran, cuentan, cruzan, preguntan y proponen.
Si dudas entre dos diseños, gana el que deja menos trabajo a la persona.

## Sistema

Tres módulos de negocio. Seis rutas de transporte. WhatsApp y voz son canales. `site-monitoring` (M1) y `document-processing` (M4) se retiraron el 20-dic-2026 (`PLANNING.md` §3): no agregues código para ellos.

| ID | Módulo | Ruta | Rama | Dueño · apoyo |
|---|---|---|---|---|
| M2 | `inventory` | `supabase/functions/inventory` | `feature/inventory` | Cristofer · Diego |
| M3 | `planning` | `supabase/functions/planning` | `feature/planning` | Mauricio · Cristofer |
| M5 | `case-management` | `supabase/functions/case-management` | `feature/case-management` | Matías · Exequiel |
| M5 · avisos | `field-reports` | `supabase/functions/field-reports` | `feature/case-management` | Matías |
| M5 · informes | `reporting` | `supabase/functions/reporting` | `feature/case-management` | Exequiel |
| M5 · canal | `whatsapp` | `supabase/functions/whatsapp` | `feature/case-management` | Matías |

Web común (sin agente): `apps/web/src/app/` con los mapas 2D/3D en `app/site-map/` y el dashboard. Coordina Exequiel.

Las reglas viven en `supabase/functions/_shared/modules/<module>/`. Cada `index.ts` valida el transporte y delega.
Trabaja solo en la carpeta del módulo que te pidieron. No toques la de otro dueño sin que lo pidan.

## Contrato

- Tablas: `zones`, `inventory`, `requirements`, `stock_movements`, `constraints`, `field_reports`, `questions`, `approvals`, `events`, `audit_log`. Migración histórica `20261219000000_contrato.sql`; traducción `20261219180000_translate_contract.sql`.
- Tipos Zod 3: `supabase/functions/_shared/contracts/mission.ts` → `Mission` (`caseId`, `agent`, `request`, `context`) y `Result` (`summary`, `data`, `evidence`, `humanAction`).
- `humanAction`: `"none" | "question" | "approval"`. Solo `approval` abre una aprobación. Una pregunta (de `inventory`, `planning` o `case-management`) crea una pregunta, no una aprobación.
- Cada agente se sirve con `serveAgent(name, resolve)` de `_shared/infrastructure/serve-agent.ts`.
- Cliente de base: `db()` de `_shared/infrastructure/supabase.ts` (service role, solo en el servidor).
- `zones.polygon`: metros, origen en el cruce eje 1 / eje A de la Obra A; x hacia el eje 9, y hacia el eje D.
- Correspondencia completa: `ideas/architecture/contracts.md`. Mapa de rutas: `ideas/decisions/path-map.md`.

### Contratos que ya usa la web

- `inventory` · POST a `functions/v1/inventory` (proxy de Vite en dev/preview) para el estado de Bodega y las respuestas del capataz.
- `whatsapp` · pregunta → POST a `functions/v1/reporting` con `{question}` → `{text}`; `whatsapp` reenvía `text` por Kapso.

## Modelo

- Claude, SDK oficial, solo a través de `supabase/functions/_shared/infrastructure/model.ts`: `extract`, `draft`, `withTools`.
- Esquemas del modelo: Zod 4 exportado por `model.ts`. El contrato sigue en Zod 3.
- Modelo por defecto `claude-opus-5-5` (`AGENT_MODEL`). Clave en `ANTHROPIC_API_KEY`. Sin clave, `hasLLM()` es false y el agente devuelve su demo.
- Las cuentas (stock neto, faltantes, holguras) las hace el código, no el modelo.
- Grafo: `_shared/modules/case-management/orchestration/graph.ts`. La versión servida está en `serve.ts`.

## Interfaz (obligatorio)

Toda la interfaz de `apps/web` se construye así. Detalle y ejemplos: `.skills/daisyui-vigila2/SKILL.md`.

- **Tipografía: Raleway**, alojada en el repo (`@fontsource-variable/raleway`, importada en `src/main.tsx`). Nada de Google Fonts ni CDN.
- Una sola fuente: `--font-sans` (`src/app/daisyui.css`). En CSS usa `var(--font-sans)` o hereda; en canvas, `"Raleway Variable", sans-serif`. No escribas otra familia.
- Pesos: 400 texto · 500 etiquetas · 600 botones y pestañas · 700 títulos · 800 cifras clave.
- **Componentes: daisyUI 5** con prefijo `dui-` (`dui-btn`, `dui-card`, `dui-tabs`, `dui-badge`, `dui-alert`, `dui-table`, `dui-stats`, `dui-progress`, `dui-input`, `dui-select`…). Si daisyUI tiene el componente, se usa; si no, utilidades de Tailwind 4. CSS propio solo para lo que ninguno de los dos cubre.
- Todo `<button>` lleva `dui-btn` (o `dui-tab` dentro de `dui-tabs`). Sin variantes caseras de botón.
- **Tema claro por defecto en todas las vistas**: `vigila2` (`data-theme` en `index.html`). No pongas `data-theme` oscuro en contenedores; `vigila2-noche` existe solo si se pide una vista oscura.
- **Paleta de marca**: blanco suave (no `#FFFFFF`) como base, **`#362AEE`** (`primary`) y **`#772BED`** (`secondary`).

  | Token | Color | Uso |
  |---|---|---|
  | `base-100` / `base-200` / `base-300` | `#FAFAFD` / `#F2F2F8` / `#E4E3EF` | fondos, tarjetas, bordes |
  | `base-content` | `#1E1B3A` | texto |
  | `primary` | `#362AEE` | acción principal (una por vista), marca, agente |
  | `secondary` | `#772BED` | acciones de apoyo, acentos |
  | `success` · `warning` · `error` · `info` | del tema | estados |

- En código usa los tokens (`bg-base-100`, `text-primary`, `dui-btn-secondary`, `var(--color-primary)`…), nunca el hex. Hex fijo solo para datos de dominio (semáforo, agentes, flujos), y series de gráficos.
- **Bordes apenas redondeados**: radios del tema `--radius-selector` 4 px · `--radius-field` 6 px · `--radius-box` 8 px. Usa `rounded-box`/`rounded-field`/`rounded-selector` o `var(--radius-*)`; sin `rounded-full` ni radios grandes fijos (salvo puntos y avatares circulares).
- Excepciones: mapa SVG, planos (`public/drawings`) y canvas 3D (Three.js) mantienen su render; sus controles y paneles sí usan daisyUI.
- No actives Preflight de Tailwind. No instales otra librería de UI ni otra fuente.
- Navegación: sidebar global (`app/AppShell.tsx`, `dui-drawer` + `dui-menu`). Las vistas se declaran solo en `app/navigation.ts`; cada módulo expone su página desde su `index.ts` (`CasesView`, `InventoryView`, `PlanningView`). Dentro de una vista, adapta el diseño con consultas de contenedor, no de viewport: el sidebar ocupa parte de la pantalla.
- Todo cambio de interfaz o de flujo lee primero su ficha en `ideas/ux/` (índice `ideas/ux/index.md`) y la actualiza en el mismo PR: pasos, criterios de aceptación, brechas y `verified_at`.
- Antes de entregar: `npm --prefix apps/web run build` y `node apps/web/tests/navigation.ts`; recorre `?view=2d`, `?view=3d`, `?view=dashboard`, `?view=cases`, `?view=inventory`, `?view=planning`, `?view=operations` y `?view=simulation`.

## Límites (no negociables)

- Proponer sí; **comprar, liberar faenas, cambiar stock oficial o reasignar cuadrillas lo firma una persona**.
- Todo resultado lleva `evidence`. Si falta un dato, se pregunta: no se inventa.
- Ninguna vista ni agente identifica personas. Avisos con cultura justa.

## Tarea → ruta → skill

| Tarea | Ruta | Skill |
|---|---|---|
| Implementar o corregir un módulo | `_shared/modules/<module>/` y `apps/web/src/modules/<module>/` | `.skills/implement-module/SKILL.md` |
| Cambiar el contrato | `_shared/contracts/`, migraciones, `seed.sql` | `.skills/change-contract/SKILL.md` |
| Verificar la demo | raíz del repo | `.skills/verify-demo/SKILL.md` |
| Cambiar la interfaz | `apps/web/` | sección «Interfaz», `.skills/daisyui-vigila2/SKILL.md` y MCP `daisyui-gitmcp` |
| Diseñar o revisar un flujo (UX/UI) | `apps/web/` | `.skills/ux-workflows/SKILL.md` |
| Subir cambios | rama de la tarea | `.agents/prompts/submit-changes.md` |

Roles de asistentes: `.agents/roles/{web,backend,reviewer}.md`.

## Comandos

```bash
npx -y deno@2 check supabase/functions/inventory/index.ts supabase/functions/planning/index.ts supabase/functions/case-management/index.ts supabase/functions/field-reports/index.ts supabase/functions/reporting/index.ts supabase/functions/whatsapp/index.ts
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/
npm --prefix apps/web run build
node --test apps/web/tests/site-environment.test.ts
node apps/web/tests/navigation.ts
node scripts/check-english.ts apps/web/src/app apps/web/src/shared supabase/functions/_shared/infrastructure
```

Web: `cd apps/web && npm install && npm run dev`. Vistas (sidebar): General `?view=dashboard`, `2d`, `3d` · Módulos `cases` (M5), `inventory` (M2), `planning` (M3) · Sistema agéntico `operations` · Simulación `simulation` (Modo Dios). Ctrl + clic abre una vista en otra ventana. URLs de vistas retiradas y desconocidas vuelven al mapa 2D.

## Demo

Obra A · Edificio Mirador Los Aromos (ficticia), corte 15-dic-2027. Fuentes: `ideas/sources/site-a/`.
Caso: tabiquería piso 3 necesita 120 planchas; 130 en stock − 30 reservadas = 100 utilizables; faltan 20.

## Git y seguridad

- Nadie trabaja directo en `main`. Una tarea = una rama. Commit claro. Push. Pull request.
- **Nunca** `git push --force`, nunca subir `.env`, claves, tokens ni números de teléfono.
- Sin datos personales reales. `_laboratorio/` es local y no se sube.
- `scripts/connect-kapso.mts` cambia Kapso real: solo con permiso de Matías.

### Commits

- Por defecto, [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) **en inglés**: `<type>(<scope>): <description>`.
- Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Scope opcional, recomendado: el módulo o la ruta (`planning`, `inventory`, `web`, `whatsapp`…).
- Descripción en imperativo, minúscula y sin punto final. Cambio incompatible: `!` tras el tipo o pie `BREAKING CHANGE:`.

```text
feat(planning): add weekly lookahead import
fix(inventory): exclude reserved stock from available quantity
docs: update architecture overview
```

## Estilo

- Inglés en archivos, carpetas, identificadores, comentarios, clases CSS, SQL, eventos y rutas. El texto que ve la persona (vistas, mensajes, voz, WhatsApp) sigue en español.
- Revisor: `node scripts/check-english.ts <ruta>` (usa el TypeScript de `apps/web`). Cada dueño deja su módulo sin hallazgos en su rama `feature/*`. Una excepción revisada (nombre propio, formato de intercambio, dato heredado) se marca con `lang-ok` en la línea o en la anterior.
- Inglés en los mensajes de commit (Conventional Commits).
- Español en textos para la persona y respuestas al equipo.
- Respuestas cortas, directas y visuales (tablas, listas).
