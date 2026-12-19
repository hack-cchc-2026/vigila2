# apps/web · mapa, dashboard y canales

```bash
cd apps/web
npm install
npm run dev            # http://localhost:5173
```

| Modo | Cómo |
|---|---|
| Demo (sin claves) | Botón ▶ avanza la historia. `?step=1..4` salta directo: 1 faltante · 2 pregunta · 3 respondida · 4 firmada |
| En vivo | Copiar `.env.example` a `.env.local` con la URL y la anon key de Supabase. Lee `zones`, `questions`, `approvals`, `inventory` |

## Mapa 3D · Libera (`?view=3d`)

`?view=3d&step3d=1..9` salta a un paso. Código: `src/modules/site-monitoring/map-3d/`.

| Qué | URL directa |
|---|---|
| Agente visible | `?view=3d&step3d=8` |
| Ficha de zona | `?view=3d&zone=p3` |
| Cámara YOLO | `?view=3d&yolo=/foto.jpg` |
| Escáner de guía/factura | Foto → `functions/v1/document-processing` (`scan_document`) | `?view=3d&scanner=1` |
| Simulación de inventory | `?view=3d&inventory=simulation` |
| Voz | barra inferior |
| Dashboard + WhatsApp | `?view=dashboard` |
| Módulos | `?view=modules` |

## Modelo 3D · Mirador Los Aromos (`?view=building`)

Código: `src/modules/site-monitoring/building-model/`. Datos: `public/models/site-a/`. Guía: [`../demo/building-model.md`](../demo/building-model.md).

Prueba de navegador: `BROWSER_PATH` y `VIEWER_URL` definidos, luego `node apps/web/tests/building-viewer.mjs`.

### Red de cámaras (`npm run cameras`)

Cada notebook y celular del equipo es una cámara. Todos en la misma WiFi.

| Quién | Qué hace |
|---|---|
| Cada notebook | `npm run cameras` y abrir `https://localhost:5173/?view=3d` |
| Cada celular | Escanear el QR (`https://<ip>:5173/?sender`) |
| Desde cualquier notebook | Encender, mover o apagar la cámara de otro equipo |

Prueba del enlace: `node apps/web/tests/camera-link.mjs`.

**Modelo de materiales:** `public/models/site-detector.onnx` con el vocabulario de `src/integrations/camera-network/site-vocabulary.json`. Se regenera con `python scripts/export-site-detector.py`.

### PWA

`public/manifest.webmanifest` + `public/sw.js`. Atajo de cámara: `/?sender`.

### Pestaña Arquitectura (`?view=architecture`)

Datos en `src/app/views/architecture/data.ts`.

**Planos:** `npm run drawings` regenera `public/drawings/*.svg` desde `ideas/sources/site-a/drawings/`.

**Coordenadas de `zones.polygon`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D.
