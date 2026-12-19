# Vigila2 · instrucciones para agentes de código (Pi, Claude, etc.)

Hack CChC 2026 · Track 02 «Agentes para la obra». Repo **público**. Entrega: domingo 20-dic-2026 antes de las 14:00.
Plan completo: `ideas/plan-maestro.md` · Cómo partir: `EMPEZAR.md` · Reorganización prevista: `REMATCH.md` (aún sin ejecutar).

## Regla de oro

Para la persona en obra, **un botón**: habla o saca una foto, y firma. Los agentes miran, cuentan, cruzan, preguntan y proponen.
Si dudas entre dos diseños, gana el que deja menos trabajo a la persona.

## Sistema

Un orquestador + 6 agentes, cada uno una Supabase Edge Function (Deno + TypeScript):

| Función | Agente | Dueño |
|---|---|---|
| `supabase/functions/orquestador` | Reparte, consolida en una voz, holgura del Gantt, pide la firma | Todos |
| `supabase/functions/vigia` + `apps/web` | Mapa 2D/3D + cámara del acopio | Exequiel |
| `supabase/functions/bodega` | Disponible neto, faltantes, pedidos en borrador | Cristofer |
| `supabase/functions/restricciones` | Reunión semanal + Gantt, sigue cada restricción | Mauricio |
| `supabase/functions/aviso` | Error, duda o riesgo por voz o foto, cultura justa | Matías |
| `supabase/functions/escaneo` | Guías, vales, facturas, QR, planos y avance con foto | Mauricio |
| `supabase/functions/whatsapp` | WhatsApp de la obra con Kapso: entra, clasifica, responde, reporte 18:00 | Matías |
| `supabase/functions/informe` | Responde "¿cómo vamos?" con datos de la base (web, voz y WhatsApp) | Exequiel |

Trabaja solo en la carpeta del agente que te pidieron. No toques la de otro dueño sin que lo pidan.

## Contrato (no lo cambies sin un PR propio)

- Tablas: `supabase/migrations/20261219000000_contrato.sql` (zonas, inventario, necesidades, movimientos, restricciones, avisos, preguntas, aprobaciones, eventos, auditoria).
- Tipos Zod: `supabase/functions/_shared/contrato.ts` → `Mision` (lo que pide el orquestador) y `Resultado` (lo que devuelve el agente: `resumen`, `datos`, `evidencia`, `requierePersona`).
- Cada agente se sirve con `servirAgente(nombre, resolver)` de `_shared/agente.ts`. Solo implementas `resolver(mision)`.
- Cliente de base de datos: `db()` de `_shared/supabase.ts` (service role, solo en el servidor).
- `zonas.poligono`: metros, origen en el cruce eje 1 / eje A de la Obra A; x hacia el eje 9, y hacia el eje D.

**Diego:** presentación, guion y demo (`ideas/presentacion-*.html`). Roles reestructurados el 19-dic-2026: `canal` se separó en `escaneo` y `whatsapp`.

### Contratos que ya usa la web

- `escaneo` · `pedido: "escanear_documento"`, `contexto.imagen` (dataURL JPEG) → `Resultado.datos` = `{tipo, numero, proveedor, fecha, items:[{material,cantidad,unidad}], confianza}`.
- `whatsapp` · mensaje con una pregunta → POST a `functions/v1/informe` con `{pregunta}` → `{texto}`; `whatsapp` reenvía `texto` por Kapso. Si es un error o riesgo → evento `aviso_recibido`; si es una foto de guía → `escaneo`.

## Modelo y parte agéntica

- El modelo es Claude, con el SDK oficial, y se usa solo a través de `supabase/functions/_shared/llm.ts`:
  `extraer(esquema, {...})` (texto o foto → objeto validado), `redactar({...})` (texto) y `conHerramientas({...})` (el modelo consulta tus funciones).
- Los esquemas que van al modelo usan el `z` que exporta `llm.ts` (Zod 4). El contrato sigue en Zod 3.
- Modelo por defecto `claude-opus-5-5` (secreto `MODELO_AGENTES`). Clave en `ANTHROPIC_API_KEY`. Sin clave, `hayLLM()` es false y el agente devuelve su demo.
- Las cuentas (stock neto, faltantes, holguras) las hace el código, no el modelo.
- Orquestador: `orquestador/grafo.ts` (LangGraph.js: reparte, una voz, `interrupt()` para la firma). `index.ts` sigue con la versión 0 hasta tener el checkpointer Postgres.
- Mapa de quién escribe dónde: pestaña **Arquitectura** de la web (`?vista=arq`).

## Límites de los agentes (no negociables)

- Proponer sí; **comprar, liberar faenas, cambiar stock oficial o reasignar cuadrillas lo firma una persona** (`requierePersona: true` → tabla `aprobaciones`).
- Todo resultado lleva `evidencia` (foto, guía, fila del Gantt). Si falta un dato, se pregunta a la persona: no se inventa.
- La cámara encuadra material, **nunca identifica personas**. Avisos con cultura justa: se miran avisos, no personas.

## Módulos del REMATCH (M1–M5)

`REMATCH.md` está en `status: planned`: **nada se ha movido todavía**. Los nombres en inglés son el destino; hoy se trabaja en las rutas actuales de esta tabla. Un módulo agrupa una regla de negocio con un solo responsable; los demás reutilizan su resultado.

| ID | Módulo (destino) | Hoy en el repo | Dueño | Estado en `main` |
|---|---|---|---|---|
| M1 | `site-monitoring` | `supabase/functions/vigia` + `apps/web/src/{App,Mapa}.tsx`, `libera/`, `mirador/`, `camara/`, `red/` | Exequiel | Web hecha; función `vigia` responde una demo fija |
| M2 | `inventory` | `supabase/functions/bodega` | Cristofer | Implementado y con pruebas |
| M3 | `planning` | `supabase/functions/restricciones` | Mauricio | Implementado, con pruebas y simulación |
| M4 | `document-processing` | `supabase/functions/escaneo` + `apps/web/src/escaner` | Mauricio (función) · Exequiel (web) | Escáner web hecho; función responde una demo fija |
| M5 | `case-management` | `supabase/functions/orquestador`, `aviso` (→ `field-reports`), `informe` (→ `reporting`) | Todos · Matías · Exequiel | Orquestador v0 servido; `aviso` demo fija; `informe` hecho |
| — | Integración `whatsapp` | `supabase/functions/whatsapp` | Matías | Webhook de Kapso y envío en el código; derivar avisos y fotos, pendiente |

WhatsApp, voz y cámara son **canales**, no módulos: adaptan el protocolo y entregan el evento al módulo que tiene la regla. Cobertura de las diez funciones del plan maestro 2: `REMATCH.md` §2.

### M1 · `site-monitoring` · zonas, mapas y cámara

- **Fuentes:** planos `ARQ-01_Planta_Tipo.dxf` y `ARQ-03_Corte.dxf` de `ideas/recursos/A_…/planos/` (→ `apps/web/public/planos/*.svg` con `npm run planos`) · tabla `zonas` (polígono en metros y semáforo) · cámaras del equipo con YOLO en el navegador (`public/modelos/yolo-obra.onnx`, vocabulario de 20 materiales del presupuesto en `src/red/vocabulario-obra.json`) · modelo del edificio en `public/modelos/mirador-los-aromos/` · evento `foto_acopio`. Para mostrar, la web lee además `inventario`, `preguntas` y `aprobaciones` (clave anon + Realtime).
- **Funciones:** mapa 2D con semáforo por piso, mapa 3D, visor Mirador, ficha de zona, conteo de materiales por cámara y la pregunta de un toque («¿a qué piso fue?»). Pendiente: comparar fotos, emitir `salida_detectada` y dejar el movimiento sin confirmar.
- **Actores:** capataz (responde destino y cantidad) · bodega (acopio observado) · jefe de terreno y jefe de obra (leen el mapa).
- **Límite:** mira, cuenta y pregunta. No modifica existencias ni identifica personas.

### M2 · `inventory` · existencias, movimientos y faltantes

- **Fuentes:** tablas `inventario` (stock, reservado, corte `actualizado`), `necesidades` (actividad, cantidad, fecha) y `movimientos` (solo confirmados y con evidencia), todas en **solo lectura** · cubicaciones y APU de `01_Presupuesto_A_….xlsx`, origen de `necesidades` · lecturas de M4 y respuestas confirmadas de terreno, que solo cuentan cuando existen como fila de `movimientos` (`contexto.movimientoId`).
- **Funciones** (`pedido`): `consultar_stock`, `disponible_neto`, `proyectar_faltantes`, `faltante_previsto`, `reunion_semanal`, `restriccion_creada`, `preparar_pedido` (borrador → `requierePersona: true`), `consulta` (Claude elige la herramienta; los números los calcula TypeScript) y los eventos `salida_confirmada`, `guia_recibida`, `documento_escaneado`, `vale_registrado`. Detalle en `supabase/functions/bodega/README.md`.
- **Actores:** bodega (confirma recepciones y saldo) · capataz (confirma salidas) · oficina técnica (cantidades que faltan en las cubicaciones) · jefe de obra (firma el pedido en borrador) · adquisiciones y proveedores (compran y despachan, fuera del sistema).
- **Límite:** calcula y propone. No compra, no cambia el stock oficial y no supone cuánto trae un pallet.

### M3 · `planning` · Gantt, restricciones y compromisos

- **Fuentes:** `02_Carta_Gantt_A_….xlsx` → `restricciones/gantt_obra_a.ts` (se regenera con `extraer_gantt.py`), corte 15-dic-2027 · compromisos de la reunión semanal (`contexto.compromisos`) · tablas `restricciones` (lee y escribe), `necesidades`, `zonas` y `aprobaciones` (lee la decisión en la base) · faltantes de M2, evidencia de M4 y avisos de M5 · investigación en `ideas/vigila2-example/`.
- **Funciones** (`pedido`): `reunion_semanal` / `importar_lookahead`, `listar_en_riesgo`, `revisar_vencimientos`, `faltante_previsto`, `salida_confirmada`, `aviso_creado`, `guia_recibida` y afines, `avance_reportado`, `aprobacion_resuelta`, `liberar_restriccion`. Escribe `preguntas`, `eventos` y `auditoria`. Detalle en `supabase/functions/restricciones/README.md`.
- **Actores:** jefe de obra (dirige la reunión y firma la liberación) · oficina técnica (programa y lookahead) · jefe de terreno, capataces y subcontratistas (compromisos) · adquisiciones, proveedor, proyectista, ITO y mandante (dueños externos de una restricción). Responsable = **rol del catálogo** de `reglas.ts`, nunca un nombre.
- **Límite:** registra, recuerda e insiste. No libera faenas; cerrar una restricción no autoriza iniciar el trabajo.

### M4 · `document-processing` · guías, vales, QR, planos y avance

- **Fuentes:** foto de guía, vale o factura (`contexto.imagen`, dataURL JPEG desde `apps/web/src/escaner/Escaner.tsx`). Previstas: QR de pallets y zonas, planos DXF/PDF de `ideas/recursos/` y fotos de avance.
- **Funciones:** `escanear_documento` → `{tipo, numero, proveedor, fecha, items, confianza}`. Previstas: `leer_qr`, `leer_plano`, `registrar_avance` y emitir `guia_recibida` o `vale_registrado`.
- **Actores:** bodega (fotografía la guía) · capataz (vale y avance) · proveedor (emite la guía) · oficina técnica (aclara cantidades del plano).
- **Límite:** lee y entrega evidencia. No acepta entregas ni las contabiliza: eso es de M2 con confirmación de bodega.

### M5 · `case-management` · casos, avisos, firma e informes

- **Fuentes:** tabla `eventos` (evento directo o sobre `{ record }` de Supabase) · `Resultado` de M1–M4 · tablas `aprobaciones`, `preguntas`, `avisos` y `auditoria` · mensajes de texto, audio transcrito o foto por el webhook firmado de Kapso · voz del navegador. `informe` lee `restricciones`, `avisos`, `aprobaciones`, `inventario`, `necesidades` y `zonas`.
- **Funciones:** `orquestador` reparte según `ruta.ts`, llama a los agentes en paralelo, escribe `auditoria` y crea la fila de `aprobaciones` · `aviso` responde hoy una demo fija (previsto: qué, dónde, si hay peligro y derivar al rol) · `informe` responde `{pregunta}` → `{texto, datos}` · `whatsapp` verifica la firma, clasifica (pregunta, aviso, guía), responde y atiende `enviar_whatsapp` y `reporte_diario`.
- **Actores:** jefe de obra (dueño del sistema: aprueba, corrige o rechaza) · capataz y maestros (avisan y responden) · bodega, calidad y prevención (reciben avisos según rol).
- **Límite:** coordina y propone con una sola voz. No recalcula las reglas de M2 ni de M3.
- **Pendiente conocido:** `requierePersona` mezcla «pregunta» y «firma». El REMATCH lo separa en `humanAction: "none" | "question" | "approval"` (§6). Hoy el orquestador crea una aprobación con cualquier `requierePersona: true`, incluida la pregunta de Vigía.

## Actores de la obra

Siempre **roles, nunca nombres**. Fuente: `ideas/vigila2-example/2-Actores/MAPA-DE-ACTORES.md`.

| Actor | Qué hace con el sistema | Módulos |
|---|---|---|
| Jefe de obra / administrador | Dueño. Firma compras, reprogramaciones y liberaciones. Recibe el reporte del día | M5, M2, M3 |
| Jefe de terreno | Lee el mapa y coordina frentes | M1, M3 |
| Oficina técnica | Gantt, lookahead y cubicaciones. Responde cuando falta una cantidad | M3, M2, M4 |
| Capataz | Responde la pregunta del acopio, avisa y reporta avance | M1, M5, M3 |
| Maestros y cuadrilla | Avisan un error, una duda o un riesgo | M5 |
| Bodega | Recibe con guía, entrega con vale y confirma el saldo | M2, M4 |
| Calidad y prevención | Reciben los avisos que les corresponden | M5 |
| Subcontratistas | Comprometen y cumplen lo de la semana | M3 |
| Externos: proveedores, proyectistas, ITO, mandante, adquisiciones | No usan el sistema. Originan guías, restricciones y órdenes de compra | M2, M3, M4 |

## Carpetas: qué hay y qué regla aplica

| Carpeta | Contenido | Directriz | Destino REMATCH |
|---|---|---|---|
| `/` | `AGENTS.md`, `REMATCH.md`, `README.md`, `EMPEZAR.md`, `CLAUDE.md`, `.env.example` | No agregar Markdown nuevos a la raíz. Nunca `.env` | Solo `AGENTS.md` y `REMATCH.md`; el resto pasa a `ideas/` |
| `.pi/` | Prompt `/subir` y skill `agente-vigila2` | Son para asistentes de código, no agentes desplegados | `.agents/`, `.skills/` |
| `apps/web/src/` | Una carpeta por vista: `libera/`, `mirador/`, `camara/`, `red/`, `escaner/`, `dashboard/`, `voz/`, `nucleos/`, `arquitectura/` | Solo presentación y clientes; la regla oficial vive en el servidor. Solo variables `VITE_` con clave anon. Marcar lo que es demo | `app/`, `modules/<módulo>/`, `integrations/`, `shared/`, `demo/` |
| `apps/web/plugins/` | Red de cámaras y enlace entre notebooks | Solo desarrollo y WiFi de confianza | `camera-network`, `camera-link` |
| `apps/web/public/` | `planos/`, `modelos/`, `iconos/`, manifiesto y `sw.js` | No editar los SVG a mano: regenerar. `public/ort/` no se sube | `drawings/`, `models/`, `icons/` |
| `apps/web/scripts/` | Conversión DXF → SVG, exportar YOLO, modelo Mirador y pruebas | Scripts de generación; sin datos reales | Mismos, con nombres en inglés |
| `supabase/migrations/` | Contrato SQL: 10 tablas, RLS y Realtime | PR propio. No reescribir una migración aplicada: agregar otra | Migración nueva `*_translate_contract.sql` |
| `supabase/seed.sql` | Datos de la Obra A | Solo datos ficticios | Se actualiza junto con la migración |
| `supabase/functions/_shared/` | `contrato.ts`, `agente.ts`, `supabase.ts`, `llm.ts` | PR propio para el contrato. El modelo se usa solo por `llm.ts`. Service role solo aquí | `contracts/`, `infrastructure/`, `modules/` |
| `supabase/functions/<agente>/` | Un agente por carpeta; `index.ts` es la entrada | Solo la toca su dueño. `index.ts` valida y delega; reglas puras separadas de la base y del modelo; pruebas junto al código | Ocho rutas: `site-monitoring`, `inventory`, `planning`, `document-processing`, `case-management`, `field-reports`, `reporting`, `whatsapp` |
| `supabase/functions/bodega/` | `dominio/` (reglas), `aplicacion/` (resolver, propuestas), `infraestructura/` (base y demo), `ia/`, `pruebas/` | Solo lectura de la base. Un error de Supabase nunca se reemplaza por la demo | `_shared/modules/inventory/` |
| `supabase/functions/restricciones/` | `reglas.ts`, `gantt*.ts`, `repositorio.ts`, `memoria.ts`, `simulacion/` | `gantt_obra_a.ts` es generado: no editar a mano | `_shared/modules/planning/` |
| `supabase/functions/orquestador/` | `index.ts` (v0 servida), `ruta.ts`, `grafo.ts` | Qué agentes atiende cada evento se define solo en `ruta.ts` | `_shared/modules/case-management/orchestration/` |
| `supabase/functions/whatsapp/` | Webhook de Kapso y misiones de envío | Único lugar que habla con Kapso. Sin teléfonos en el repo | `integrations/whatsapp/` |
| `scripts/` | `conectar-kapso.mjs` | Cambia la configuración real de Kapso: solo con permiso de Matías | `connect-kapso.mjs` |
| `ideas/` | Plan maestro, propuestas, investigación y presentaciones | Manda `plan-maestro.md`. Presentaciones: Diego | `architecture/`, `modules/`, `research/`, `presentations/`, `archive/` |
| `ideas/recursos/` | Paquete original de la CChC: presupuesto, Gantt, memorias y planos de las obras A y B | Fuente de verdad de la demo. No modificar los originales | `ideas/sources/{site-a,site-b}/` |
| `design/`, `odd/` | Diseño de la presentación y tarea del modelo Mirador | Material de apoyo | `ideas/assets/`, `ideas/archive/` |
| `_laboratorio/` | Borradores de cada uno | Local. No se sube | — |

Reglas de importación del destino (web, servidor, contratos, integraciones y demo): `REMATCH.md` §3.

## Comandos

```bash
# agentes (Deno vía npx; no hace falta instalar nada)
npx -y deno@2 check supabase/functions/<agente>/index.ts
npx supabase functions serve <agente> --env-file .env
curl -X POST http://localhost:54321/functions/v1/<agente> -H "Content-Type: application/json" \
  -d '{"casoId":"demo-1","agente":"<agente>","pedido":"faltante_previsto","contexto":{}}'

# pruebas del modelo (API simulada) y del grafo
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/_shared/ supabase/functions/orquestador/

# web (React + Vite)
cd apps/web && npm install && npm run dev      # ?vista=3d para el mapa 3D de Libera
(cd apps/web && npm run build)                              # revisa tipos y compila; tsc solo existe dentro de apps/web
(cd apps/web && npm run camaras)                            # red de cámaras: abierto a la WiFi y enlazado con los otros notebooks
```

Antes de decir «listo»: corre el check o el build de lo que tocaste y prueba el caso de la demo.

## Datos de la demo

Obra A · Edificio Mirador Los Aromos (ficticia), corte del Gantt 15-dic-2027. Fuentes en `ideas/recursos/`.
Caso principal: tabiquería piso 3 necesita 120 planchas; 130 en stock − 30 reservadas = faltan 20; la cámara ve salir un pallet; el capataz responde; el orquestador propone; el jefe de obra firma.

## Git y seguridad (obligatorio)

- Rama nueva por tarea (`agente/<nombre>`, `idea/<tema>`), commits pequeños, PR a `main`. Antes de subir: `git pull` de `main`.
- **Nunca** `git push --force`, nunca subir `.env`, claves, tokens ni números de teléfono. Las claves van en `.env` (ignorado) o `npx supabase secrets set`.
- Sin datos personales reales: el repo es público y las bases lo prohíben. Datos de demo ficticios.
- `_laboratorio/` es local y no se sube.

## Estilo

- Español en código, comentarios, commits y textos de la interfaz.
- Respuestas al equipo: cortas, directas y visuales (tablas, listas). Sin rodeos.
