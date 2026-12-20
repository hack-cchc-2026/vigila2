---
status: current
source: apps/web (rama flows)
verified_at: 2026-12-20
---

# Flujos de usuario · consola de Vigila2

Qué puede hacer cada persona desde la consola de la web, paso a paso, y qué parte es real, demo o falta.
Base: lectura del código de `apps/web` y de `supabase/functions` al 20-dic-2026. Plantilla: [`.skills/ux-workflows/references/flow-spec.md`](../../.skills/ux-workflows/references/flow-spec.md).

## Consola propuesta (sidebar)

Hoy la web tiene una barra de pestañas (`app/Root.tsx`) y un panel lateral (`<aside>`) distinto en cada vista. La propuesta organiza la navegación en **Vistas** y **Módulos**. WhatsApp y voz son canales disponibles dentro de las vistas. Detalle en [`navigation.md`](navigation.md).

| Grupo | Entrada | Destino hoy | Ficha |
|---|---|---|---|
| **Vistas** | Mapa 2D · Obra | `?view=2d` | [`views/map-2d.md`](views/map-2d.md) |
| | Mapa 3D · Libera | `?view=3d` | [`views/map-3d.md`](views/map-3d.md) |
| | Dashboard | `?view=dashboard` | [`views/dashboard.md`](views/dashboard.md) |
| **Módulos** | Bodega (`inventory`) | `?view=3d&zone=bod` · `?view=3d&inventory=simulation` | [`modules/inventory.md`](modules/inventory.md) |
| | Planificación (`planning`) | sin destino | [`modules/planning.md`](modules/planning.md) |
| | Casos (`case-management`) | tarjeta del `aside` en `?view=2d` | [`modules/case-management.md`](modules/case-management.md) |
| **Canales** | WhatsApp | panel en `?view=dashboard` | [`channels.md`](channels.md) |
| | Voz | barra inferior en `?view=3d` | [`channels.md`](channels.md) |

Los recorridos que cruzan módulos (faltante → pregunta → firma) están en [`cross-module-flows.md`](cross-module-flows.md).

## Estado de cada flujo

| Flujo | Rol | Decisión humana | Demo | En vivo |
|---|---|---|---|---|
| [2D · Faltante de planchas](views/map-2d.md) | jefe de obra, capataz | pregunta y posible aprobación | «Corregir» solo registra la decisión | «Enterado» para faltantes; firma **deshabilitada** |
| [3D · Semana de Libera](views/map-3d.md) | jefe de obra, bodeguero | 3 firmas y 1 confirmación | se pueden saltar pasos (B10) | no existe |
| [Dashboard · ¿Cómo vamos?](views/dashboard.md) | jefe de obra, oficina técnica | ninguna | el informe puede omitir firmas (B11) | indicadores simulados |
| [Bodega · Confirmar salida](modules/inventory.md#flujo-1--confirmar-una-salida-observada-historia-3d) | bodeguero | confirmación | completo | no existe |
| [Bodega · Consultar obra](modules/inventory.md#flujo-2--consultar-la-obra-en-vivo) | bodeguero, jefe de obra | ninguna | — | sí (`forecast_shortages`) |
| [Bodega · Simulación](modules/inventory.md#flujo-3--simulación-local-de-bodega) | bodeguero | confirmación + firma simulada | servidor local | — |
| [Planificación · Liberar restricción](modules/planning.md) | oficina técnica, jefe de obra | aprobación | dentro del 3D | **sin interfaz** |
| [Casos · Responder y firmar](modules/case-management.md) | capataz, jefe de obra | pregunta + aprobación | dentro del 2D | firma **sin endpoint** |
| [Aviso de terreno](cross-module-flows.md#flujo-c--aviso-de-terreno-voz-o-foto--caso) | capataz, trabajador | ninguna | — | **no crea caso**: WhatsApp responde un texto fijo |
| [WhatsApp · Preguntar a la obra](channels.md#whatsapp) | jefe de obra | ninguna | completo | `reporting`, con caída silenciosa |
| [Voz · Mantén y pregunta](channels.md#voz) | jefe de obra | ninguna | completo | no existe |

**Demo**: sin credenciales. **En vivo**: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` habilitan las consultas indicadas (`src/shared/site-data.ts:177-179`). La historia de Libera y los indicadores del dashboard siguen siendo ficticios.

## Brechas que cortan un flujo

| # | Brecha | Flujo | Dónde |
|---|---|---|---|
| B1 | Firmar, corregir y rechazar están deshabilitados en vivo, y `case-management` no tiene un pedido para decidir una aprobación | 2D, Casos | `app/SiteView.tsx:165-167` · `orchestration/serve.ts:128-141` |
| B2 | Fallas en vivo silenciosas: `.catch(() => undefined)` al responder y avisar faltantes; `useObraEnVivo` sin manejo de error: muestra la demo con la insignia «en vivo» mientras carga, o listas vacías si Supabase devuelve error | 2D, Bodega | `SiteView.tsx:31-33,88` · `site-data.ts:188-230` · `InventoryPanel.tsx:37` |
| B3 | WhatsApp cae a la respuesta demo sin decirlo | WhatsApp | `integrations/whatsapp/WhatsAppPanel.tsx:29` |
| B4 | Planificación no tiene pantalla: la web no usa `RestrictionsPanel`, `slackOf` ni `askPlanning` | Planificación | `modules/planning/` |
| B5 | El dashboard cuenta «por firmar» sin enlace a la firma | Dashboard | `app/Dashboard.tsx:62` |
| B6 | `step`, `step3d` y `zone` se leen al abrir y no se actualizan. Salir del 2D reinicia su demo al volver; recargar borra las firmas simuladas del 3D | 2D, 3D, Dashboard | `app/Root.tsx:15-16,38-41` · `SiteView.tsx:18-21` · `site-map/SiteMap3D.tsx:30` |
| B7 | «Corregir» registra la decisión pero no abre ninguna edición | 2D | `SiteView.tsx:166` · `site-data.ts:163-174` |
| B8 | No hay aviso de terreno en la web (voz o foto → caso) | Aviso | falta |
| B9 | `QuestionCard`, `SignatureCard` y `useCase` no se usan | Casos | `modules/case-management/` |
| B10 | En la demo se pueden saltar firmas y conteo desde los botones de paso, la URL o el selector del dashboard | 3D, Dashboard | `site-map/SiteMap3D.tsx:92` · `Root.tsx:15` · `Dashboard.tsx:50` |
| B11 | El indicador «por firmar» acumula los pendientes. El informe del día solo considera la firma del paso actual | Dashboard, canales | `Dashboard.tsx:26` · `reporting/report.ts:22,46-48` |

La auditoría de UX con prioridades está en [`.skills/ux-workflows/references/audit.md`](../../.skills/ux-workflows/references/audit.md). Al cerrar una brecha, actualiza esta tabla y la ficha del flujo.

## Cómo se comprueba

| Qué | Cómo | Cubre |
|---|---|---|
| Navegación | `npm --prefix apps/web run build` y `node apps/web/tests/navigation.ts` (`BROWSER_PATH=<chromium>` fuera de Windows) | 3 pestañas, vistas retiradas → 2D, modos ignorados, contenido de cada vista |
| Entorno 3D | `node --test apps/web/tests/site-environment.test.ts` | capa ficticia del 3D |
| Recorridos | criterios de aceptación de cada ficha, a mano | pasos, decisiones y cierres |

Ninguna prueba automática recorre todavía un flujo completo (responder, firmar, confirmar). Los criterios de cada ficha están escritos para convertirse en esas pruebas.

## Cómo mantener estas fichas

- Un flujo por sección, con la plantilla de `flow-spec.md`: tarea, rol, entrada, salida, decisión humana, gestos, pasos, datos, estados y criterios.
- Cita archivo y línea. Si cambias el código de un flujo, actualiza su ficha en el mismo PR y la fecha `verified_at`.
- Roles de obra, nunca nombres. Textos de botones exactos, entre comillas latinas.
