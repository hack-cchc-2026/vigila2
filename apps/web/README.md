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
| **Núcleos** | Vista de los núcleos de la obra | `?vista=nucleos` |

## Modelo 3D · Mirador Los Aromos (`?vista=mirador`)

Modelo Three.js de la Obra A, derivado de planos y acompañado por un contexto sintético, local y explícitamente ficticio; no usa georreferenciación. Permite recorrer planta/orbital, mostrar u ocultar el contexto, consultar cortes horizontales y verticales de ARQ-03 y ubicar una incidencia de demostración por piso y sector.

La vista completa la geometría del modelo; la vista según plan usa las fechas y categorías de tareas de la fuente Gantt, sin representar avance ejecutado. La fecha inicial es 15-dic-2027. Datos del modelo y plan: `public/modelos/mirador-los-aromos/`; código: `src/mirador/`.

**Prueba de navegador:** con Vite disponible, `node scripts/pruebas-mirador/visor.mjs` verifica navegación, la vista Mirador, controles y presentación móvil mediante Edge y CDP nativo. Acepta `MIRADOR_URL` para apuntar al preview local; el valor predeterminado es `http://127.0.0.1:5196/`.

### Red de cámaras en la WiFi (`npm run camaras`)

Cada notebook y cada celular del equipo es una cámara en un punto distinto del mapa 3D. **Todos en la misma WiFi.**

| Quién | Qué hace |
|---|---|
| Cada notebook | `npm run camaras` y abrir `https://localhost:5173/?vista=3d` (aceptar el aviso del certificado: es local) |
| Para usar su propia cámara | Clic en una miniatura del mapa → **🎥 Usar la cámara de este equipo**. Queda en vivo en el mapa aunque cierres la ventana; se apaga con el aviso rojo de abajo |
| Cada celular | Escanear el QR del muro **🎥 Cámaras** (`https://<ip>:5173/?emisor`) y aceptar el aviso del certificado |
| Desde cualquier notebook | En **📡 Equipos en la WiFi** elegir el punto y **Encender**, **Mover** o **Apagar** la cámara de cualquier equipo |

- **Los notebooks se enlazan solos.** Cada servidor se anuncia en la WiFi (UDP 47474) y se conecta con los demás (TCP 47474): todos ven las mismas cámaras aunque cada uno corra su propio servidor. El muro muestra **🛜 Notebooks enlazados**.
- **Con `npm run dev` no hay red:** el servidor queda solo en ese notebook y el muro lo dice. Para verse hay que correr `npm run camaras`.
- **Si no se encuentran:** la WiFi no deja que los equipos se vean entre sí, o el firewall de Windows bloquea a Node. Basta con que un notebook deje entrar a Node; en los demás se escribe su IP en «Enlazar». Si ni eso funciona, usen el hotspot de un celular.
- Un equipo aparece en la lista solo cuando su dueño encendió su cámara una vez o abrió la página del QR. La primera vez el navegador pide permiso en ese mismo equipo.
- YOLO corre en cada equipo. Viaja una miniatura ya anotada, con las personas difuminadas, más el conteo.
- Es para una WiFi de confianza: no hay clave. Solo acepta direcciones de red privada.
- Solo funciona con el servidor de desarrollo. En el sitio publicado cada equipo ve únicamente su propia cámara.
- Prueba del enlace sin navegador: `node scripts/probar-enlace.mjs`.

**Modelo de materiales:** `public/modelos/yolo-obra.onnx` es YOLO-World (`yolov8s-worldv2`) exportado con el vocabulario de `src/red/vocabulario-obra.json` (20 materiales del presupuesto de la Obra A). Se regenera con `python scripts/exportar-yolo-obra.py` (necesita `ultralytics`). Reconoce bien sacos, camiones y mixer; **fierro y andamios todavía no**: para eso hay que entrenar con fotos de obra.

### PWA

`public/manifest.webmanifest` + `public/sw.js`: la web se instala en el celular y tiene un atajo «Cámara de la obra» (`/?emisor`). El service worker guarda en caché modelos y recursos solo en el sitio publicado; en desarrollo no guarda nada.

### Pestaña Arquitectura (`?vista=arq`)

Qué usamos, dónde está en el repo, qué función cumple y de quién es; y en qué archivo escribe cada uno su parte con el modelo. Datos en `src/arquitectura/datos.ts`.

**Modelo YOLO:** `public/modelos/yolov8n.onnx` (COCO genérico, licencia AGPL-3.0 de Ultralytics). Ve personas, vehículos y objetos comunes; para sacos y pallets hay que entrenar un YOLO propio. El runtime `onnxruntime-web` se copia a `public/ort/` en `predev`/`prebuild` (`scripts/copiar-ort.mjs`, ignorado en git).

**Planos:** `npm run planos` regenera `public/planos/*.svg` desde `ideas/recursos/.../planos/*.dxf` (script sin dependencias: `scripts/dxf-a-svg.mjs`).

**Coordenadas de `zonas.poligono`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D. El edificio es `[[0,0],[34,0],[34,18],[0,18]]`.

**Pendiente:** responder y firmar en modo en vivo (hoy solo en demo) → evento al orquestador; cámara real del acopio → `functions/vigia`.
