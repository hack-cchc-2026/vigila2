---
id: contracts
status: current
source: REMATCH.md §6
verified_at: 2026-12-19
---

# Contrato técnico

Definición única: `supabase/functions/_shared/contracts/mission.ts`.

## Misión y resultado

| Campo | Tipo |
|---|---|
| `caseId` | string |
| `agent` | `site-monitoring` \| `inventory` \| `planning` \| `document-processing` \| `field-reports` \| `whatsapp` |
| `request` | string |
| `context` | objeto |
| `summary` | string |
| `data` | objeto |
| `evidence` | string[] |
| `humanAction` | `none` \| `question` \| `approval` |

`reporting` no usa `Mission`: POST `{question}` → `{text, data}`.
`case-management` acepta un evento directo o `{ record }` y normaliza `case_id` a `caseId`.

## Eventos

`stockpile_photo`, `outbound_movement_detected`, `outbound_movement_confirmed`, `question_created`, `question_answered`, `delivery_note_received`, `voucher_recorded`, `qr_read`, `document_scanned`, `stock_updated`, `shortage_forecast`, `weekly_meeting`, `constraint_created`, `constraint_at_risk`, `constraint_released`, `field_report_received`, `field_report_created`, `field_report_closed`, `whatsapp_received`, `progress_reported`, `report_sent`, `front_blocked`, `front_enabled`, `alternative_proposed`, `approval_requested`, `approval_resolved`, `shift_closed`.

## Pedidos frecuentes

| Módulo | `request` |
|---|---|
| inventory | `query_stock`, `net_available`, `forecast_shortages`, `shortage_forecast`, `weekly_meeting`, `constraint_created`, `prepare_order`, `query` |
| planning | `weekly_meeting`, `import_lookahead`, `list_at_risk`, `review_due_dates`, `shortage_forecast`, `outbound_movement_confirmed`, `record_evidence`, `release_constraint`, `approval_resolved` |
| document-processing | `scan_document` |
| whatsapp | `send_whatsapp`, `daily_report`, `report_sent`, `verify_simulated_exit` |

## SQL

Tablas: `zones`, `inventory`, `requirements`, `stock_movements`, `constraints`, `field_reports`, `questions`, `approvals`, `events`, `audit_log`.

`stock_movements.confirmed_at` registra el instante en que un movimiento pasa a
confirmado. Filas históricas sin ese dato quedan pendientes de conciliación: la
migración no inventa la fecha. Inventory compara ese corte con
`inventory.updated_at`; no usa `created_at` para decidir si el saldo oficial ya
incorporó el movimiento. Un trigger actualiza `updated_at` cuando cambia `stock`
o `reserved`.

`read_inventory_snapshot()` devuelve `inventory`, `requirements` y los movimientos
confirmados dentro de una sola instantánea de PostgreSQL. Solo `service_role` puede
ejecutarla.

Valores: `open`/`at_risk`/`released`, `approved`/`corrected`/`rejected`, `green`/`yellow`/`red`, `stockpile`/`warehouse`/`front`/`floor`/`work`.

IDs históricos de zona (`bodega`, `acopio-a`) se conservan.

Migración histórica: `20261219000000_contrato.sql`. Traducción:
`20261219180000_translate_contract.sql`. Consistencia de inventory:
`20261219221500_inventory_consistency.sql`.

## Web

`?view=dashboard|2d|3d|cases|inventory|planning|operations|simulation`, `?step=`, `?step3d=`, `?zone=`, `?inventory=simulation`. Las vistas retiradas vuelven al mapa 2D; los modos retirados (`sender`, `scanner`, `mode`) se ignoran. Detalle: [`ideas/ux/navigation.md`](../ux/navigation.md).

## Simulación local de inventory

`http://127.0.0.1:8787/inventory` · retorno WhatsApp `/inventory/whatsapp` · cabecera `x-inventory-token`.
