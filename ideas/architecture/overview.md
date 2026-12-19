---
id: overview
status: current
source: REMATCH.md
verified_at: 2026-12-19
---

# Arquitectura vigente

Cinco módulos. Ocho rutas de transporte. La web presenta; el servidor calcula.

```text
persona → web / WhatsApp / cámara
        → case-management
        → site-monitoring · inventory · planning · document-processing
        → pregunta o firma
```

- M1 mira, cuenta y pregunta.
- M2 calcula disponible neto y faltantes.
- M3 sigue restricciones y holgura.
- M4 lee documentos y entrega evidencia.
- M5 reparte, junta en una voz y pide la firma.

Detalle de carpetas: `REMATCH.md` §3. Edge Functions: [`edge-functions.md`](edge-functions.md).
