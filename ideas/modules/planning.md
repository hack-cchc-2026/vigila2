---
id: M3
status: current
module: planning
source: REMATCH.md
verified_at: 2026-12-19
---

# M3 · planning

Sigue cada restricción del lookahead hasta proponer su liberación. **Registra, recuerda e insiste; no libera faenas.**

| Archivo | Qué hace |
|---|---|
| `supabase/functions/planning/index.ts` | Sirve el agente (`serveAgent`) con el repositorio de Supabase |
| `_shared/modules/planning/constraints.ts` | Lógica: un manejador por pedido |
| `_shared/modules/planning/rules.ts` | Tipos, responsables por rol, fecha requerida, estado, impacto en la holgura |
| `_shared/modules/planning/gantt.ts` · `site-a-schedule.ts` | Días hábiles, lookahead y predecesoras · Gantt de la Obra A |
| `scripts/extract_schedule.ts` | Regenera `site-a-schedule.ts` desde el `.xlsx`: `npm --prefix scripts install` y `node scripts/extract_schedule.ts ideas/sources/site-a/schedule.xlsx supabase/functions/_shared/modules/planning/site-a-schedule.ts` |
| `_shared/modules/planning/repository.ts` · `memory.ts` | Acceso a Supabase · repositorio en memoria para las pruebas |
| `_shared/modules/planning/simulation/` | Simulación de 52 semanas ([README](../../supabase/functions/_shared/modules/planning/simulation/README.md)) |

## Pedidos

| `request` | `context` | Result |
|---|---|---|
| `weekly_meeting`, `import_lookahead` | `semanas?`, `compromisos?` | Crea restricciones; escala las vencidas; devuelve la planilla |
| `list_at_risk` | `semanas?` | Planilla de las próximas 2 semanas, solo lectura |
| `review_due_dates` | `fecha?` | Escala las vencidas |
| `shortage_forecast` | `material`, `faltan` o `necesita/stock/reservado` | Restricción de material. Sin plazo, pregunta; con `faltan: 0`, propone liberar |
| `outbound_movement_confirmed` | `material`, `cantidad?`, `destino?` | Anota la salida |
| `field_report_created`, `field_report_received` | `id`, `que`, `zone_id?` | Restricción desde un aviso |
| `delivery_note_received`, `voucher_recorded`, `document_scanned`, `record_evidence` | `items` o `material` | Suma evidencia; si basta, propone liberar |
| `progress_reported` | `actividad`, `avance` | Si la predecesora llegó al 100 %, propone liberar |
| `approval_resolved` | `id` de la fila de `approvals` | Lee la decisión **en la base**; si es `approved`, libera solo las restricciones de esa propuesta |
| `release_constraint` | `restriccionId` o `restricciones` | Sin firma: propone liberar o pide evidencia |

- Responsable: solo roles del catálogo, nunca nombres.
- La fecha "hoy" es `context.fecha` o el corte del Gantt (15-dic-2027).
- Emite `constraint_created`, `constraint_at_risk` y `constraint_released` en `events`.

## Probar

```bash
npx -y deno@2 test supabase/functions/_shared/modules/planning/
npx -y deno@2 check supabase/functions/planning/index.ts
curl -X POST http://localhost:54321/functions/v1/planning -H "Content-Type: application/json" \
  -d '{"caseId":"demo-1","agent":"planning","request":"shortage_forecast","context":{"material":"plancha-yeso-carton-15mm","faltan":20}}'
```
