# apps/web · Mapa del Vigía (Exequiel)

Mapa 2D de la Obra A desde el DXF real + corte con semáforo por piso + la pregunta del Vigía (un toque) + la firma del jefe de obra.

```bash
cd apps/web
npm install
npm run dev            # http://localhost:5173
```

| Modo | Cómo |
|---|---|
| Demo (sin claves) | Botón ▶ avanza la historia. `?paso=1..4` salta directo: 1 faltante · 2 pregunta · 3 respondida · 4 firmada |
| En vivo | Copiar `.env.example` a `.env.local` con la URL y la anon key de Supabase. Lee `zonas`, `preguntas`, `aprobaciones`, `inventario` y se actualiza con Realtime |

## Mapa 3D · Libera (`?vista=3d`)

La faena de `ideas/libera_presentacion.html` en 3D (three.js): torre con pisos 2, 3 y losa 4, andamio, acopios A/B, cámara, bodega, oficina, prevención, bomba y acceso. Recorre los 9 pasos de Libera con pines, semáforo por frente, flujos animados y la burbuja del agente; los pasos con firma no avanzan hasta aprobar. `?vista=3d&paso3d=1..9` salta a un paso.

Fondo: `PredictiveArcCanvas` de `@designcodeio/threeui` (es un efecto de fondo, no dibuja el mapa). Código en `src/libera/`.

### Lo nuevo del 3D

| Qué | Cómo se ve | URL directa |
|---|---|---|
| **Agente visible** | Orbe sobre la faena con líneas a las zonas que está mirando + red ORQ/5 agentes (HUD) | `?vista=3d&paso3d=8` |
| **Ficha de zona** | Clic en una zona: estado, ⏸ paros (h × personas = HH), 📍 restricciones, 🤖 historial del agente | `?vista=3d&zona=p3` |
| **Cámara YOLO** | Webcam o foto/video → YOLOv8n en el navegador (ONNX, WASM), en tiempo real. Personas **difuminadas y no contadas** | `?vista=3d&yolo=/foto.jpg` |
| **Escáner de guía/factura** | Foto → `functions/escaneo` (`escanear_documento`) → cruce con el pedido. Sin Supabase usa una lectura demo | `?escaner=1` |
| **Voz** | Mantener 🎙 y preguntar ("¿cómo vamos?", "¿qué falta para el jueves?"); responde y lo lee en voz alta | barra inferior |
| **Dashboard + WhatsApp** | KPIs, PPC por semana, paros por zona, restricciones por estado; chat que contesta el informe (en vivo: Kapso → `functions/whatsapp` → `functions/informe`) | `?vista=dash` |

**Modelo YOLO:** `public/modelos/yolov8n.onnx` (COCO genérico, licencia AGPL-3.0 de Ultralytics). Ve personas, vehículos y objetos comunes; para sacos y pallets hay que entrenar un YOLO propio. El runtime `onnxruntime-web` se copia a `public/ort/` en `predev`/`prebuild` (`scripts/copiar-ort.mjs`, ignorado en git).

**Planos:** `npm run planos` regenera `public/planos/*.svg` desde `ideas/recursos/.../planos/*.dxf` (script sin dependencias: `scripts/dxf-a-svg.mjs`).

**Coordenadas de `zonas.poligono`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D. El edificio es `[[0,0],[34,0],[34,18],[0,18]]`.

**Pendiente:** responder y firmar en modo en vivo (hoy solo en demo) → evento al orquestador; cámara real del acopio → `functions/vigia`.
