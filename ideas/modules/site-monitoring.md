---
id: M1
status: demo
module: site-monitoring
source: REMATCH.md
verified_at: 2026-12-19
---

# M1 · site-monitoring

Mira zonas, mapas y cámara. No modifica existencias ni identifica personas.

- API: `serveAgent("site-monitoring", observe)`
- Evento: `stockpile_photo` → pregunta de destino
- Tablas de lectura en la web: `zones`, `inventory`, `questions`, `approvals`
- Web: `apps/web/src/modules/site-monitoring/`
- Pendiente: comparar fotos y emitir `outbound_movement_detected`
