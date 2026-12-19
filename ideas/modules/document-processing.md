---
id: M4
status: demo
module: document-processing
source: REMATCH.md
verified_at: 2026-12-19
---

# M4 · document-processing

Lee guías, vales y facturas. No acepta entregas ni las contabiliza.

- API: `request: "scan_document"`, `context.image`
- `data`: `{type, number, supplier, date, items, confidence}`
- Web: `apps/web/src/modules/document-processing/components/DocumentScanner.tsx`
- Pendiente: QR, planos y avance con foto
