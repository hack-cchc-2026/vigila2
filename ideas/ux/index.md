---
status: current
source: apps/web (rama design)
verified_at: 2026-12-20
---

# Flujos de usuario · consola de Vigila2

Qué puede hacer cada persona desde la consola de la web, paso a paso, y qué parte es real, demo o falta.
Base: lectura del código de `apps/web` y de `supabase/functions` al 20-dic-2026. Plantilla: [`.skills/ux-workflows/references/flow-spec.md`](../../.skills/ux-workflows/references/flow-spec.md).

## Consola (sidebar)

La navegación es un sidebar global (`app/AppShell.tsx`) con las vistas declaradas en `app/navigation.ts`. WhatsApp y voz son canales disponibles dentro de las vistas. Detalle en [`navigation.md`](navigation.md).

| Grupo | Entrada | Destino | Ficha |
|---|---|---|---|
| **General** | Dashboard | `?view=dashboard` | [`views/dashboard.md`](views/dashboard.md) |
| | Mapa 2D (vista por defecto) | `?view=2d` | [`views/map-2d.md`](views/map-2d.md) |
| | Gemelo digital 3D | `?view=3d` | [`views/map-3d.md`](views/map-3d.md) |
| **Módulos** | Gestión de casos (M5) | `?view=cases` | [`modules/case-management.md`](modules/case-management.md) |
| | Inventario (M2) | `?view=inventory` | [`modules/inventory.md`](modules/inventory.md) |
| | Planificación (M3) | `?view=planning` | [`modules/planning.md`](modules/planning.md) |
| **Sistema agéntico** | Centro de operaciones | `?view=operations` | [`navigation.md`](navigation.md#pantallas-base) |
| **Simulación** | Modo Dios | `?view=simulation` | [`navigation.md`](navigation.md#pantallas-base) |
| **Canales** | WhatsApp | panel en `?view=dashboard` | [`channels.md`](channels.md) |
| | Voz | barra inferior en `?view=3d` | [`channels.md`](channels.md) |

Los recorridos que cruzan módulos (faltante → pregunta → firma) están en [`cross-module-flows.md`](cross-module-flows.md).

## Estado de cada flujo

| Flujo | Rol | Decisión humana | Demo | En vivo |
|---|---|---|---|---|
| [2D · Faltante de planchas](views/map-2d.md) | jefe de obra, capataz | pregunta y posible aprobación | «Corregir» solo registra la decisión | «Enterado» para faltantes; firma **deshabilitada** |
| [3D · Semana de Libera](views/map-3d.md) | jefe de obra, bodeguero | 3 firmas y 1 confirmación | la URL deja saltar pasos (B10) | no existe |
| [Dashboard · ¿Cómo vamos?](views/dashboard.md) | jefe de obra, oficina técnica | ninguna | completo, sin enlace a la firma (B5) | indicadores simulados |
| [Bodega · Confirmar salida](modules/inventory.md#flujo-1--confirmar-una-salida-observada-historia-3d) | bodeguero | confirmación | completo | no existe |
| [Bodega · Consultar obra](modules/inventory.md#flujo-2--consultar-la-obra-en-vivo) | bodeguero, jefe de obra | ninguna | — | sí (`forecast_shortages`) |
| [Bodega · Simulación](modules/inventory.md#flujo-3--simulación-local-de-bodega) | bodeguero | confirmación + firma simulada | servidor local | — |
| [Planificación · Liberar restricción](modules/planning.md) | oficina técnica, jefe de obra | aprobación | solo lectura en `?view=planning`; firma dentro del 3D | **sin conexión** |
| [Casos · Responder y firmar](modules/case-management.md) | capataz, jefe de obra | pregunta + aprobación | pregunta y firma en `?view=cases` y en el 2D | firma **sin endpoint** |
| [Aviso de terreno](cross-module-flows.md#flujo-c--aviso-de-terreno-voz-o-foto--caso) | capataz, trabajador | ninguna | — | **no crea caso**: WhatsApp responde un texto fijo |
| [WhatsApp · Preguntar a la obra](channels.md#whatsapp) | jefe de obra | ninguna | completo | `reporting`, con caída silenciosa |
| [Voz · Mantén y pregunta](channels.md#voz) | jefe de obra | ninguna | completo | no existe |

**Demo**: sin credenciales. **En vivo**: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` habilitan las consultas indicadas (`src/shared/site-data.ts:177-179`). La historia de Libera y los indicadores del dashboard siguen siendo ficticios.

## Brechas que cortan un flujo

| # | Brecha | Flujo | Dónde |
|---|---|---|---|
| B1 | Firmar, corregir y rechazar están deshabilitados en vivo, y `case-management` no tiene un pedido para decidir una aprobación | 2D, Casos | `components/SignatureCard.tsx` · `orchestration/serve.ts:128-141` |
| B2 | **Parcial.** Un error al responder ya se ve, con «Reintentar», y Casos dice «Cargando…». Siguen en silencio el aviso de faltantes (`.catch(() => undefined)`) y los errores de `useObraEnVivo` (listas vacías); el 2D muestra la demo con la insignia «en vivo» mientras carga | 2D, Casos, Bodega | `app/useObraA.ts` · `shared/site-data.ts` · `InventoryPanel.tsx:37` |
| B3 | WhatsApp cae a la respuesta demo sin decirlo | WhatsApp | `integrations/whatsapp/WhatsAppPanel.tsx:29` |
| B4 | **Parcial.** Planificación tiene pantalla de solo lectura con datos de demo (usa `RestrictionsPanel` y `slackOf`). No llama a `askPlanning` ni permite proponer o firmar una liberación | Planificación | `modules/planning/PlanningView.tsx` |
| B5 | El dashboard cuenta «por firmar» sin enlace a la firma. Desde «Gestión de casos» sí se llega con «Revisar en el gemelo» | Dashboard | `app/Dashboard.tsx:64` |
| B6 | **Parcial.** `step3d` se escribe en la URL y la demo de planchas se conserva al cambiar de vista. `zone` y `step` se leen y no se actualizan (cerrar una zona y volver al 3D la reabre). Recargar borra las firmas simuladas | 2D, 3D | `app/Root.tsx` · `app/useObraA.ts` · `site-map/SiteMap3D.tsx` |
| B7 | «Corregir» registra la decisión pero no abre ninguna edición | 2D | `SiteView.tsx:166` · `site-data.ts:163-174` |
| B8 | No hay aviso de terreno en la web (voz o foto → caso) | Aviso | falta |
| B9 | **Parcial.** `QuestionCard` y `SignatureCard` ya se usan en Casos y en el 2D; `useCase` sigue sin uso | Casos | `modules/case-management/hooks/useCase.ts` |
| B10 | **Parcial.** Chips, teclado, selector del dashboard y Modo Dios ya se detienen en la decisión pendiente. Abrir `?step3d=9` todavía muestra el paso sin firmas y habilita los chips anteriores | 3D, Dashboard | `app/Root.tsx:22-24` |

Cerradas: **B11** (el KPI, el informe y «¿Qué tengo por firmar?» usan `approvalsThrough`, `demo/scenarios/libera.ts`; comprobado el 20-dic-2026).

La auditoría de UX con prioridades está en [`.skills/ux-workflows/references/audit.md`](../../.skills/ux-workflows/references/audit.md). Al cerrar una brecha, actualiza esta tabla y la ficha del flujo.

## Cómo se comprueba

| Qué | Cómo | Cubre |
|---|---|---|
| Navegación | `npm --prefix apps/web run build` y `node apps/web/tests/navigation.ts` (`BROWSER_PATH=<chromium>` fuera de Windows) | las 8 vistas, rutas retiradas → 2D, historial, firma y reinicio, confirmación de salida pendiente, sin desbordes a 360-1440 px, foco del menú móvil |
| Entorno 3D | `node --test apps/web/tests/site-environment.test.ts` | capa ficticia del 3D |
| Recorridos | criterios de aceptación de cada ficha, a mano | pasos, decisiones y cierres |

La prueba de navegación cubre la primera firma de Libera; ningún recorrido completo (responder, confirmar y las tres firmas) está automatizado. Los criterios de cada ficha están escritos para convertirse en esas pruebas.

## Cómo mantener estas fichas

- Un flujo por sección, con la plantilla de `flow-spec.md`: tarea, rol, entrada, salida, decisión humana, gestos, pasos, datos, estados y criterios.
- Cita archivo y línea. Si cambias el código de un flujo, actualiza su ficha en el mismo PR y la fecha `verified_at`.
- Roles de obra, nunca nombres. Textos de botones exactos, entre comillas latinas.
