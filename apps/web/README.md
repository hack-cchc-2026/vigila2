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

**Planos:** `npm run planos` regenera `public/planos/*.svg` desde `ideas/recursos/.../planos/*.dxf` (script sin dependencias: `scripts/dxf-a-svg.mjs`).

**Coordenadas de `zonas.poligono`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D. El edificio es `[[0,0],[34,0],[34,18],[0,18]]`.

**Pendiente:** responder y firmar en modo en vivo (hoy solo en demo) → evento al orquestador; cámara real del acopio → `functions/vigia`.
