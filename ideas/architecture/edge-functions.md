---
id: edge-functions
status: current
source: REMATCH.md §4
verified_at: 2026-12-19
---

# Edge Functions

| Ruta | Qué hace |
|---|---|
| `site-monitoring` | Observación demo del acopio; `humanAction: "question"` |
| `inventory` | Saldos, faltantes y pedido en borrador |
| `planning` | Restricciones, Gantt y propuesta de liberación |
| `document-processing` | Lectura demo de guía |
| `case-management` | Reparte el evento, escribe auditoría, crea pregunta o aprobación |
| `field-reports` | Aviso demo |
| `reporting` | «¿cómo vamos?» con datos de la base; el faltante lo calcula inventory |
| `whatsapp` | Webhook Kapso y envío |

Cada `index.ts` importa la implementación en `_shared/`.
