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

**Planos:** `npm run planos` regenera `public/planos/*.svg` desde `ideas/recursos/.../planos/*.dxf` (script sin dependencias: `scripts/dxf-a-svg.mjs`).

**Coordenadas de `zonas.poligono`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D. El edificio es `[[0,0],[34,0],[34,18],[0,18]]`.

**Pendiente:** responder y firmar en modo en vivo (hoy solo en demo) → evento al orquestador; cámara real del acopio → `functions/vigia`.
