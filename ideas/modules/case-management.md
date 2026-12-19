---
id: M5
status: current
module: case-management
source: REMATCH.md
verified_at: 2026-12-19
---

# M5 · case-management

Coordina el caso. No recalcula inventario ni holgura.

- Orquestación: `_shared/modules/case-management/orchestration/`
- Avisos: `field-reports`
- Informes: `reporting` → `{question}` → `{text, data}`
- Solo `humanAction: "approval"` crea una fila en `approvals`
- `humanAction: "question"` crea una fila en `questions`
