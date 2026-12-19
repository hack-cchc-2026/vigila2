# Vigila2 · instrucciones para agentes de código (Pi, Claude, etc.)

Hack CChC 2026 · Track 02 «Agentes para la obra». Repo **público**. Entrega: domingo 20-dic-2026 antes de las 14:00.
Plan completo: `ideas/plan-maestro.md` · Cómo partir: `EMPEZAR.md` · Reorganización prevista: `REMATCH.md` (aún sin ejecutar) · Equipo, ramas y validación: `PLANNING.md`.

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

`REMATCH.md` está en `status: planned`: **las carpetas de esta sección todavía no existen**. Es el destino acordado. Las rutas vigentes son las de **Sistema** y **Comandos**. Un módulo agrupa una regla de negocio con un solo responsable; los demás reutilizan su resultado.

| ID | Módulo | Agente de hoy | Dueño | Estado en `main` |
|---|---|---|---|---|
| M1 | `site-monitoring` | Vigía + mapas y cámaras de la web | Exequiel | Web hecha; el agente responde una demo fija |
| M2 | `inventory` | Bodega | Cristofer | Implementado y con pruebas |
| M3 | `planning` | Restricciones | Mauricio | Implementado, con pruebas y simulación |
| M4 | `document-processing` | Escaneo + escáner de la web | Mauricio (agente) · Exequiel (web) | Escáner web hecho; el agente responde una demo fija |
| M5 | `case-management`, con `field-reports` y `reporting` | Orquestador, Aviso e Informe | Todos · Matías · Exequiel | Orquestador v0 servido; Aviso demo fija; Informe hecho |
| — | Integración `whatsapp` | WhatsApp | Matías | Webhook de Kapso y envío en el código; derivar avisos y fotos, pendiente |

WhatsApp, voz y cámara son **canales**, no módulos: adaptan el protocolo y entregan el evento al módulo que tiene la regla. Cobertura de las diez funciones del plan maestro 2: `REMATCH.md` §2.

### M1 · `site-monitoring` · zonas, mapas y cámara

- **Fuentes:** planos ARQ-01 (planta tipo) y ARQ-03 (corte) de la Obra A, convertidos a SVG con `npm run planos` · tabla `zonas` (polígono en metros y semáforo) · cámaras del equipo con YOLO en el navegador, con un vocabulario de 20 materiales del presupuesto · modelo 3D del edificio · evento `foto_acopio`. Para mostrar, la web lee además `inventario`, `preguntas` y `aprobaciones` (clave anon + Realtime).
- **Funciones:** mapa 2D con semáforo por piso, mapa 3D, visor del edificio, ficha de zona, conteo de materiales por cámara y la pregunta de un toque («¿a qué piso fue?»). Pendiente: comparar fotos, emitir `salida_detectada` y dejar el movimiento sin confirmar.
- **Actores:** capataz (responde destino y cantidad) · bodega (acopio observado) · jefe de terreno y jefe de obra (leen el mapa).
- **Límite:** mira, cuenta y pregunta. No modifica existencias ni identifica personas.

### M2 · `inventory` · existencias, movimientos y faltantes

- **Fuentes:** tablas `inventario` (stock, reservado, corte `actualizado`), `necesidades` (actividad, cantidad, fecha) y `movimientos` (solo confirmados y con evidencia), todas en **solo lectura** · cubicaciones y APU del presupuesto de la Obra A, origen de `necesidades` · lecturas de M4 y respuestas confirmadas de terreno, que solo cuentan cuando existen como fila de `movimientos` (`contexto.movimientoId`).
- **Funciones** (`pedido`): `consultar_stock`, `disponible_neto`, `proyectar_faltantes`, `faltante_previsto`, `reunion_semanal`, `restriccion_creada`, `preparar_pedido` (borrador → `requierePersona: true`), `consulta` (Claude elige la herramienta; los números los calcula TypeScript) y los eventos `salida_confirmada`, `guia_recibida`, `documento_escaneado`, `vale_registrado`. Detalle en el README del agente.
- **Actores:** bodega (confirma recepciones y saldo) · capataz (confirma salidas) · oficina técnica (cantidades que faltan en las cubicaciones) · jefe de obra (firma el pedido en borrador) · adquisiciones y proveedores (compran y despachan, fuera del sistema).
- **Límite:** calcula y propone. No compra, no cambia el stock oficial y no supone cuánto trae un pallet.

### M3 · `planning` · Gantt, restricciones y compromisos

- **Fuentes:** Carta Gantt de la Obra A, convertida a datos TypeScript por un script, corte 15-dic-2027 · compromisos de la reunión semanal (`contexto.compromisos`) · tablas `restricciones` (lee y escribe), `necesidades`, `zonas` y `aprobaciones` (lee la decisión en la base) · faltantes de M2, evidencia de M4 y avisos de M5 · investigación del Track 02.
- **Funciones** (`pedido`): `reunion_semanal` / `importar_lookahead`, `listar_en_riesgo`, `revisar_vencimientos`, `faltante_previsto`, `salida_confirmada`, `aviso_creado`, `guia_recibida` y afines, `avance_reportado`, `aprobacion_resuelta`, `liberar_restriccion`. Escribe `preguntas`, `eventos` y `auditoria`. Detalle en el README del agente.
- **Actores:** jefe de obra (dirige la reunión y firma la liberación) · oficina técnica (programa y lookahead) · jefe de terreno, capataces y subcontratistas (compromisos) · adquisiciones, proveedor, proyectista, ITO y mandante (dueños externos de una restricción). Responsable = **rol del catálogo** del agente, nunca un nombre.
- **Límite:** registra, recuerda e insiste. No libera faenas; cerrar una restricción no autoriza iniciar el trabajo.

### M4 · `document-processing` · guías, vales, QR, planos y avance

- **Fuentes:** foto de guía, vale o factura tomada con el escáner de la web (`contexto.imagen`, dataURL JPEG). Previstas: QR de pallets y zonas, planos DXF/PDF de la obra y fotos de avance.
- **Funciones:** `escanear_documento` → `{tipo, numero, proveedor, fecha, items, confianza}`. Previstas: `leer_qr`, `leer_plano`, `registrar_avance` y emitir `guia_recibida` o `vale_registrado`.
- **Actores:** bodega (fotografía la guía) · capataz (vale y avance) · proveedor (emite la guía) · oficina técnica (aclara cantidades del plano).
- **Límite:** lee y entrega evidencia. No acepta entregas ni las contabiliza: eso es de M2 con confirmación de bodega.

### M5 · `case-management` · casos, avisos, firma e informes

- **Fuentes:** tabla `eventos` (evento directo o sobre `{ record }` de Supabase) · `Resultado` de M1–M4 · tablas `aprobaciones`, `preguntas`, `avisos` y `auditoria` · mensajes de texto, audio transcrito o foto por el webhook firmado de Kapso · voz del navegador. Informe lee `restricciones`, `avisos`, `aprobaciones`, `inventario`, `necesidades` y `zonas`.
- **Funciones:** el Orquestador reparte cada evento a los agentes necesarios, los llama en paralelo, escribe `auditoria` y crea la fila de `aprobaciones` · Aviso (`field-reports`) responde hoy una demo fija (previsto: qué, dónde, si hay peligro y derivar al rol) · Informe (`reporting`) responde `{pregunta}` → `{texto, datos}` · WhatsApp verifica la firma, clasifica (pregunta, aviso, guía), responde y atiende `enviar_whatsapp` y `reporte_diario`.
- **Actores:** jefe de obra (dueño del sistema: aprueba, corrige o rechaza) · capataz y maestros (avisan y responden) · bodega, calidad y prevención (reciben avisos según rol).
- **Límite:** coordina y propone con una sola voz. No recalcula las reglas de M2 ni de M3.
- **Pendiente conocido:** `requierePersona` mezcla «pregunta» y «firma». El REMATCH lo separa en `humanAction: "none" | "question" | "approval"` (§6). Hoy el Orquestador crea una aprobación con cualquier `requierePersona: true`, incluida la pregunta de Vigía.

## Actores de la obra

Siempre **roles, nunca nombres**. Fuente: mapa de actores de la investigación del Track 02.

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

## Carpetas del REMATCH: qué va en cada una y qué regla aplica

Árbol completo y mapa de migración: `REMATCH.md` §3–§5. `<module>` es uno de los cinco nombres de la tabla de módulos.

| Carpeta | Contenido | Directriz |
|---|---|---|
| `/` | `AGENTS.md`, `REMATCH.md`, `PLANNING.md`, `.env.example` | Son los únicos Markdown de la raíz. Nunca `.env` ni claves |
| `.agents/` | `roles/` y `prompts/` | Para asistentes de código, no para los agentes desplegados. Cada rol declara rutas permitidas, límites y verificación |
| `.skills/` | `implement-module`, `change-contract`, `verify-demo` | Un procedimiento por carpeta, con cuándo aplicarlo, pasos, comandos y resultado esperado |
| `apps/web/src/app/` | Rutas, proveedores y pantallas que cruzan módulos | Compone pantallas; no contiene reglas de negocio |
| `apps/web/src/modules/<module>/` | Componentes, hooks, clientes y tipos de un módulo | Publica su interfaz en `index.ts`. Ningún módulo importa archivos internos de otro. Solo presentación: la regla oficial vive en el servidor |
| `apps/web/src/integrations/` | Voz, transporte de cámara e interfaz de WhatsApp | Adaptan protocolos. Qué hacer con un evento lo decide el módulo |
| `apps/web/src/shared/` | Primitivas de interfaz e infraestructura | Sin conocimiento del negocio |
| `apps/web/src/demo/` | Datos fijos y escenarios guiados | Separados de los conectores reales y siempre marcados como demo. Mapas y dashboard leen el mismo escenario |
| `apps/web/plugins/` | `camera-link`, `camera-network` | Solo en desarrollo y en una WiFi de confianza |
| `apps/web/public/` | `icons/`, `models/`, `drawings/` | Los planos se regeneran desde la fuente: no se editan a mano |
| `apps/web/scripts/`, `apps/web/tests/` | Generación de recursos y pruebas de la web | Sin datos reales |
| `supabase/functions/<ruta>/index.ts` | Ocho entradas: `site-monitoring`, `inventory`, `planning`, `document-processing`, `case-management`, `field-reports`, `reporting`, `whatsapp` | Valida el transporte y delega. Sin reglas de negocio |
| `supabase/functions/_shared/contracts/` | Definición única de misión, resultado y eventos | PR propio. Sin copias del contrato. Nada de SDK de servidor, claves ni código Deno hacia la web |
| `supabase/functions/_shared/modules/<module>/` | Reglas puras, casos de uso y repositorios, con sus pruebas | M5 usa las interfaces de M1–M4; estos no importan M5. Lo que cruza de un módulo a otro viaja como datos explícitos. Las cuentas las hace el código |
| `supabase/functions/_shared/integrations/whatsapp/` | Webhook entrante y misiones salientes de Kapso | Único lugar que habla con Kapso. Sin teléfonos en el repo |
| `supabase/functions/_shared/infrastructure/` | `serve-agent`, cliente de Supabase y adaptador del modelo | El SDK del modelo se usa en un solo adaptador. Service role solo en el servidor |
| `supabase/migrations/`, `supabase/seed.sql` | Contrato SQL y datos de la Obra A | PR propio. No reescribir una migración aplicada: agregar otra. Solo datos ficticios |
| `scripts/` | `connect-kapso.mjs` | Cambia la configuración real de Kapso: solo con permiso de Matías |
| `ideas/` | `index.md`, `getting-started/`, `architecture/`, `modules/`, `decisions/`, `research/`, `demo/`, `presentations/`, `assets/`, `archive/` | Toda guía editable va aquí, en Markdown. Una ficha por módulo en `modules/`. Distinguir vigente, propuesto e histórico |
| `ideas/sources/` | Paquete original de la CChC: presupuesto, Gantt, memorias y planos de las obras A y B | Fuente de verdad de la demo. Conservar los formatos originales y no modificarlos |

Idioma al ejecutar el REMATCH: nombres de archivos, carpetas, identificadores y comentarios en inglés; textos para la persona en español (`REMATCH.md` §6). Hasta entonces rige **Estilo**.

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

## Equipo, ramas y validación (`PLANNING.md`)

`PLANNING.md` está en `status: planned`: las ramas `feature/*`, la CI y las protecciones **todavía no existen** (pasos B01–B09 de su §9). Flujo: `feature/<module>` → `develop` → `main`.

| ID | Módulo | Rama | Principal | Apoyo (revisa sus PR) |
|---|---|---|---|---|
| M1 | `site-monitoring` | `feature/site-monitoring` | Exequiel | Diego |
| M2 | `inventory` | `feature/inventory` | Cristofer | Mauricio |
| M3 | `planning` | `feature/planning` | Mauricio | Cristofer |
| M4 | `document-processing` | `feature/document-processing` | Diego (propuesta, por confirmar) | Mauricio |
| M5 | `case-management` | `feature/case-management` | Matías | Exequiel |

Hasta confirmar M4, rige la tabla de **Módulos del REMATCH**: Mauricio es dueño del agente Escaneo y Exequiel del escáner web.

- **Ramas:** `main` = producción, solo recibe `develop` o `hotfix/*`. `develop` = integración, solo recibe `feature/*`, `task/*`, `chore/*` y back-merges de `main`. Tareas cortas: `task/<module>-<topic>`; **nunca** `feature/<module>/<algo>` (Git no admite ambas a la vez).
- **Sincronizar** con `git merge origin/develop`, nunca con rebase + force push. Integra seguido.
- **Puerta 1 (`feature/*` → `develop`):** `deno check` y `deno test` del módulo, `npm run build` si cambió la web, pruebas web del módulo, escaneo de secretos y 1 aprobación del apoyo. Rutas y comandos por módulo: `PLANNING.md` §6.
- **Puerta 2 (`develop` → `main`):** todas las funciones y pruebas, build web, base limpia con migraciones y seed, humo de la demo en modo demo (faltan 20), flujo de firma, demo guiada por Diego y 2 aprobaciones de módulos distintos. Detalle: `PLANNING.md` §5.2.
- **Contrato** (`_shared/`, migraciones, `seed.sql`): rama `chore/contract-<topic>` desde `develop`, PR propio, suite completa y aprobación de los dueños afectados.
- **Hotfix:** `hotfix/<topic>` desde `main` → PR a `main` → PR `main` → `develop` en seguida.
- **Fusión:** merge commit para `feature/*` → `develop`, `develop` → `main` y `hotfix/*`; squash solo para `task/*` → `feature/*`.

## Git y seguridad (obligatorio)

- Commits pequeños y PR según el flujo de **Equipo, ramas y validación**. Mientras las ramas `feature/*` no existan, rama por tarea y PR a `main` como hasta ahora. Antes de subir: `git pull` de la rama de destino.
- **Nunca** `git push --force`, nunca subir `.env`, claves, tokens ni números de teléfono. Las claves van en `.env` (ignorado) o `npx supabase secrets set`.
- Sin datos personales reales: el repo es público y las bases lo prohíben. Datos de demo ficticios.
- `_laboratorio/` es local y no se sube.

## Estilo

- Español en código, comentarios, commits y textos de la interfaz.
- Respuestas al equipo: cortas, directas y visuales (tablas, listas). Sin rodeos.
