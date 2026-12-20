---
project: vigila2
status: in-progress
baseline: 5ca961b316f30892ae41f188ce70121698ec8ef2
target: /REMATCH.md
release: single-cutover
modules: [site-monitoring, inventory, planning, document-processing, case-management]
code_language: en
product_language: es-CL
---

# REMATCH · Reorganización de Vigila2

**Objetivo:** cinco módulos de negocio, una sola definición para cada regla y una única entrega que cambie código, datos y consumidores a inglés. Conservar los textos en español y los flujos actuales, incluso los de demostración.

## 1. Instrucciones para quien ejecute el plan

1. Leer `AGENTS.md` para conocer los límites del proyecto. Usar este archivo para elegir la tarea y sus criterios de aceptación. Consultar `ideas/index.md` para encontrar contexto adicional una vez creado.
2. Verificar el cambio de `main` desde `5ca961b` antes de mover archivos. Las rutas de origen de este plan corresponden a ese commit. Incorporar cualquier alta o modificación posterior al inventario.
3. Buscar el módulo en §2, las rutas en §3–5 y el contrato en §6. Trabajar solo en el alcance de la tarea autorizada. Mantener los cambios de contrato sujetos a revisión propia.
4. Ejecutar las tareas de §8 en orden de dependencias. Los pasos de preparación se pueden revisar por separado. **Publicar una sola versión coordinada**, sin contratos bilingües en servicio.
5. Informar qué cambió, pruebas con resultado y pendientes. Marcar una tarea completada únicamente cuando haya evidencia. Este documento describe un destino; no certifica funcionalidad ya implementada.

**Decisiones cerradas:** `AGENTS.md`, `REMATCH.md` y `PLANNING.md` serán los únicos Markdown en la raíz. La documentación se concentra en `ideas/`. `.agents/` y `.skills/` son para asistentes de desarrollo. WhatsApp conserva su integración. Aviso e Informe se incorporan a la gestión de casos. No se retira ninguna capacidad por dejar de ser un módulo independiente.

## 2. Cinco módulos y sus límites

| ID | Directorio | Responsabilidad exclusiva | Entrada → salida | Fuera de su alcance |
|---|---|---|---|---|
| M1 | `site-monitoring` | Zonas, frentes, mapas 2D/3D, modelo de edificio, observaciones de cámara | Imagen o señal de terreno → observación con zona y evidencia | Modificar existencias |
| M2 | `inventory` | Existencias, reservas, movimientos, recepciones, conciliación, faltantes y pedidos en borrador | Necesidad + saldo + movimientos válidos → disponibilidad y propuesta de pedido | Comprar o inferir la cantidad de un pallet |
| M3 | `planning` | Gantt, actividades, fechas, dependencias, holguras, restricciones y compromisos | Calendario + disponibilidad + evidencia → impacto y acciones posibles | Liberar la faena |
| M4 | `document-processing` | Captura y extracción de guías, vales, facturas, QR, planos y fotos de avance | Documento → tipo, campos, ítems, confianza y evidencia | Aceptar entregas o contabilizarlas |
| M5 | `case-management` | Orquestación, avisos, preguntas, confirmaciones, propuestas, firma, informes y auditoría | Eventos + resultados de M1–M4 → caso trazable y decisión humana | Recalcular reglas de inventario o planificación |

**Cobertura de las diez funciones originales** (`ideas/plan-maestro2.md` y `apps/web/src/nucleos/datos.ts`):

| Función actual | Responsable | Participación |
|---|---|---|
| 01. Mapa y frentes | M1 | M2 y M3 aportan saldo y bloqueos. |
| 02. Inventario y reservas | M2 | M1 presenta los saldos. |
| 03. Movimientos y recepciones | M2 | M1 observa, M4 extrae y M5 pide confirmación. |
| 04. Necesidades y faltantes | M2 | M3 define actividad, cantidad requerida y fecha; M2 calcula la diferencia. |
| 05. Gantt y restricciones | M3 | M2 y M4 aportan disponibilidad y evidencia. |
| 06. Avisos de terreno | M5 | `field-reports/` recibe y deriva errores, dudas o riesgos. |
| 07. Preguntas y confirmaciones | M5 | M1 inicia la consulta. Web, voz o WhatsApp recogen la respuesta. |
| 08. Comunicaciones y reportes | M5 | `reporting/` compone la respuesta; los canales la entregan. |
| 09. Propuestas y aprobaciones | M5 | M2 y M3 entregan alternativas; una persona decide. |
| 10. Casos, evidencia y auditoría | M5 | Cada módulo adjunta sus fuentes y el identificador del caso. |

**Flujo:** una acción de la persona en obra inicia el caso. M5 coordina a los módulos necesarios por sus interfaces públicas. La observación de M1 y la lectura de M4 son evidencia independiente. M2 concilia los movimientos. M3 evalúa plazos. M5 formula una sola propuesta, solicita la firma y registra el resultado.

### Estado comprobado en la base de referencia

- 189 archivos versionados. La web React/Vite presenta seis vistas y un modo emisor de cámara. Su catálogo agrupa siete núcleos. Supabase tiene ocho puntos de entrada y diez tablas de negocio.
- `vigia`, `bodega`, `aviso` y `escaneo` devuelven resultados fijos en sus Edge Functions. La web tiene mapas, cámaras y un flujo de escaneo propios. Mantener claramente identificado el modo demo.
- `restricciones` incluye reglas, repositorio y pruebas. `informe` consulta la base y calcula disponibilidad. `whatsapp` integra Kapso y consulta `informe`; la derivación completa de avisos y fotos queda pendiente de verificación funcional.
- `orquestador/index.ts` y `orquestador/grafo.ts` representan flujos diferentes. El grafo usa memoria. Conservar el flujo servido y sus pruebas; activar persistencia o completar agentes es trabajo funcional separado.
- La revisión fue estática. Los archivos fuente binarios se inventariaron por ruta y formato. Comprobar integridad y despliegues durante la ejecución.

## 3. Árbol de destino

Mantener el proyecto web en `apps/web` y los puntos de entrada que Supabase despliega en `supabase/functions`. Cada entorno utiliza los mismos cinco nombres. La web aporta presentación y clientes; el servidor es responsable de las reglas y operaciones oficiales.

```text
/
├── AGENTS.md
├── REMATCH.md
├── PLANNING.md
├── .env.example
├── .gitignore
├── .agents/
│   ├── roles/
│   │   ├── web.md
│   │   ├── backend.md
│   │   └── reviewer.md
│   └── prompts/
│       └── submit-changes.md
├── .skills/
│   ├── implement-module/SKILL.md
│   ├── change-contract/SKILL.md
│   ├── verify-demo/SKILL.md
│   ├── daisyui-vigila2/SKILL.md
│   └── ux-workflows/SKILL.md
├── apps/web/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── app/                       # Routing, providers, cross-module screens
│   │   ├── modules/
│   │   │   ├── site-monitoring/       # index.ts, types.ts, api/, hooks/, components/
│   │   │   ├── inventory/
│   │   │   ├── planning/
│   │   │   ├── document-processing/
│   │   │   └── case-management/
│   │   ├── integrations/              # Voice, camera transport, WhatsApp UI
│   │   ├── shared/                    # UI primitives and infrastructure
│   │   └── demo/                      # fixtures/ and scenarios/
│   ├── plugins/
│   ├── public/{icons,models,drawings}/
│   ├── scripts/
│   └── tests/
├── supabase/
│   ├── functions/
│   │   ├── _shared/
│   │   │   ├── contracts/
│   │   │   ├── modules/
│   │   │   │   ├── site-monitoring/   # domain/, application/, infrastructure/
│   │   │   │   ├── inventory/
│   │   │   │   ├── planning/
│   │   │   │   ├── document-processing/
│   │   │   │   └── case-management/
│   │   │   ├── integrations/whatsapp/
│   │   │   └── infrastructure/
│   │   ├── site-monitoring/index.ts
│   │   ├── inventory/index.ts
│   │   ├── planning/index.ts
│   │   ├── document-processing/index.ts
│   │   ├── case-management/index.ts
│   │   ├── field-reports/index.ts
│   │   ├── reporting/index.ts
│   │   └── whatsapp/index.ts
│   ├── migrations/
│   └── seed.sql
├── scripts/
└── ideas/
    ├── index.md
    ├── getting-started/
    ├── architecture/
    ├── modules/
    ├── decisions/
    ├── research/
    ├── demo/
    ├── presentations/
    ├── assets/
    ├── sources/
    └── archive/
```

El árbol omite archivos de configuración y manifiestos que permanecen junto a su herramienta. Las llaves enumeran carpetas hermanas. Crear directorios solo cuando tengan contenido.

### Reglas de importación

- **Web:** `app/` compone pantallas. Cada módulo publica su interfaz en `index.ts`. Añadir `components/`, `hooks/`, `api/`, `types.ts` y pruebas junto al código según se necesiten. Evitar importaciones de archivos internos entre módulos.
- **Servidor:** cada `index.ts` desplegable valida el transporte y delega. En `_shared/modules/<name>/`, separar reglas puras, casos de uso y repositorios donde existan. M5 utiliza interfaces de M1–M4; estos devuelven resultados sin importar M5. Las dependencias entre dominios viajan como datos explícitos.
- **Contratos:** una definición de referencia en `_shared/contracts/`. Generar tipos para el cliente o compartir solo tipos portables. Prohibido incluir SDK de servidor, claves o código Deno en el paquete web.
- **Integraciones:** Kapso, voz y transporte de cámara adaptan protocolos. Las reglas sobre qué hacer con un evento pertenecen al módulo. `shared/` se reserva para utilidades sin conocimiento del negocio.
- **Demo:** separar escenarios, respuestas simuladas y conectores reales. Los mapas y el dashboard leen el mismo estado del escenario. M2 define la disponibilidad y M3 la holgura. Verificar los ejemplos locales con los mismos casos de prueba que el servidor.

## 4. Mapa de migración de código

### Web

Rutas relativas a `apps/web/src/`, salvo que se indique otra base.

| Origen | Destino / extracción |
|---|---|
| `main.tsx`, `Raiz.tsx`, `estilos.css` | `main.tsx`, `app/Root.tsx`, `app/styles.css`. Conservar carga diferida y modo emisor. |
| `App.tsx`, `Mapa.tsx`, `datos.ts` | `app/SiteView.tsx`, M1 `SiteMap.tsx`, M2 saldos, M3 restricciones, M5 preguntas y firma. Separar geometría, consultas y `demo/fixtures/`. |
| `libera/Mapa3D.tsx`, `escena.ts`, `entornoFicticio.ts`, `mapa3d.css` | M1 `map-3d/` con `SiteMap3D.tsx`, `scene.ts`, `site-environment.ts`, `map-3d.css`. Componer escáner, asistente y reportes desde `app/`. |
| `libera/datos.ts`, `libera/informe.ts` | Separar `demo/scenarios/`, tipos de zona de M1, pedidos de M2, programación de M3 y presentación de informes de M5. Extraer el estado compartido del componente 3D. |
| `mirador/` | M1 `building-model/` con `BuildingViewer.tsx`, `scene.ts`, `model.ts`, `viewer.css`. Mantener el nombre propio visible. |
| `camara/`, `red/` | M1 `cameras/` para observaciones y visualización; `integrations/camera-network/` para emisión, protocolo y vocabulario. |
| `escaner/Escaner.tsx` | M4 `components/DocumentScanner.tsx`. M2 compara el resultado con la orden. |
| `dashboard/`, `voz/` | `app/Dashboard.tsx`, M5 `reporting/`, `integrations/whatsapp/` y `integrations/voice/`. |
| `nucleos/`, `arquitectura/` | `app/views/modules/`, `app/views/architecture/`. Mostrar cinco módulos y su relación con las funciones, canales y estado de implementación. |
| `apps/web/plugins/{enlace,red-camaras}.ts` | `plugins/{camera-link,camera-network}.ts`. Actualizar Vite, configuración, clientes y pruebas al mismo tiempo. |
| `apps/web/public/{iconos,planos,modelos}/` | `public/{icons,drawings,models}/`. Usar `site-a/`, `stages.json`, `site-a.glb`, `site-detector.onnx` y su JSON. Conservar `yolov8n.onnx`. Actualizar manifiesto, caché y cargadores. |
| `apps/web/scripts/` | `copy-ort.mjs`, `dxf-to-svg.mjs`, `export-site-detector.py`, `site-a/`, `tests/`. Traducir también auxiliares Python, JS y CJS. Revisar rutas relativas de importación y generación. |
| `scripts/conectar-kapso.mjs` | `scripts/connect-kapso.mjs`. Mantener los nombres y formatos impuestos por Kapso. |

### Supabase

Las ocho rutas se conservan como interfaces de transporte en la nueva versión. El número de rutas es independiente de los cinco módulos. La columna central indica el nuevo segmento bajo `/functions/v1/`.

| Función anterior | Ruta de destino | Implementación |
|---|---|---|
| `vigia` | `site-monitoring` | M1: observaciones |
| `bodega` | `inventory` | M2: saldos, movimientos y faltantes |
| `restricciones` | `planning` | M3: restricciones, Gantt, reglas, repositorios y pruebas |
| `escaneo` | `document-processing` | M4: lectura de documentos |
| `orquestador` | `case-management` | M5: `orchestration/{router,graph}.ts`, propuestas y firma |
| `aviso` | `field-reports` | M5: `field-reports/` |
| `informe` | `reporting` | M5: `reporting/`, con cálculo de disponibilidad delegado a M2 |
| `whatsapp` | `whatsapp` | `integrations/whatsapp/`, con webhook entrante y misiones salientes de M5 |

Mover `_shared/contrato.ts` a `contracts/`, `_shared/agente.ts` a `infrastructure/serve-agent.ts` y los clientes de Supabase y modelo a `infrastructure/`. Mantener el SDK oficial en un único adaptador, la validación de contrato Zod 3 y los esquemas del modelo Zod 4. Conservar las pruebas. Mover `extraer_gantt.py` a `scripts/extract_schedule.py`, el resultado generado a M3 y documentar cómo regenerarlo.

## 5. Documentación y contexto para modelos

### Fuentes de autoridad

| Ruta | Contenido y uso |
|---|---|
| `AGENTS.md` | Entrada corta: lenguaje, reglas de seguridad, comandos vigentes, límites de cambios y tabla tarea → ruta → skill. Sustituir la instrucción antigua de programar en español. |
| `REMATCH.md` | Decisiones de migración, mapa de rutas, orden, pruebas y estado. Al terminar, marcar `status: completed` y enlazar la arquitectura vigente. |
| `.agents/roles/*.md` | Por rol: objetivo, rutas permitidas, límites, entradas, salida y verificación. Separar los asistentes de desarrollo de los agentes desplegados. |
| `.agents/prompts/submit-changes.md` | Flujo revisado de `.pi/prompts/subir.md` (carpeta `.pi/` retirada el 19-dic-2026; el archivo está en el historial de git). Respetar autorizaciones de Git. |
| `.skills/<name>/SKILL.md` | Procedimiento reutilizable con `name`, `description`, cuándo aplicarlo, pasos, comandos y resultado esperado. Adaptar `.pi/skills/agente-vigila2/SKILL.md` (también en el historial) a `implement-module`. |
| `ideas/index.md` | Índice breve por tarea y módulo. Enlazar fuentes y distinguir material vigente, propuesto e histórico. |
| `ideas/modules/<module>.md` | Una ficha por ID de §2: responsabilidad, API, eventos, tablas, dependencias, errores, evidencia, estado y pruebas. |

Referenciar `.agents/` y `.skills/` explícitamente desde `AGENTS.md`. Comprobar el descubrimiento en las herramientas utilizadas. Si alguna requiere `.pi/` u otra ruta convencional, configurar un enlace o adaptador mínimo hacia la fuente canónica. `.pi/` ya se retiró; validar el resto antes de retirar la configuración anterior. Retirar `CLAUDE.md` tras comprobar que las instrucciones sigan accesibles desde `AGENTS.md`.

**Formato:** Markdown UTF-8, títulos descriptivos, rutas relativas, IDs estables, tablas para correspondencias y listas verificables. Para fichas nuevas, usar metadatos `id`, `status`, `module`, `source` y `verified_at` cuando se conozcan. Evitar instrucciones contradictorias, copias del contrato y bloques largos de contexto repetido. Conservar la prosa y los textos del producto en español. Usar nombres técnicos en inglés.

### Reubicación de contenidos

| Origen | Destino bajo `ideas/` |
|---|---|
| `README.md`, `EMPEZAR.md` | `index.md`, `getting-started/setup.md` |
| `apps/web/README.md`, guía del modelo 3D, `restricciones/README.md` | `getting-started/web.md`, `demo/building-model.md`, `modules/planning.md` |
| `plan-maestro.md`, `plan-maestro2.md`, `arquitectura-edge-functions.md`, `sistema-multiagente-para-la-obra.md` | Sintetizar lo vigente en `architecture/{overview,edge-functions,contracts}.md`. Conservar originales como `archive/{master-plan,module-matrix,edge-functions,multi-agent-system}.md` con aviso histórico. |
| `aviso-a-tiempo-en-obra.md`, `ideas.txt`, `odd/tasks/` | `research/field-reports.md`, `research/notes.md`, `archive/tasks/site-a-model.md` |
| `vigila2-example/` | `research/{context,stakeholders,field-operations,proposal}/`, `research/chile-construction.md` y `presentations/example.md` |
| Presentaciones HTML, `agentes-de-obra/`, `design/agentes-de-obra/` | `presentations/{team,mentors,continuous-work,site-agents,libera}.md`. Mantener las versiones visuales y archivos de diseño en `assets/presentations/` con carpetas de origen distintas. Revisar `handoffs.json`, CSS, JS y enlaces. |
| `graficos/`, pizarras | `assets/{diagrams,screenshots,whiteboards}/` con nombres descriptivos en inglés |
| Documentos del concurso y `recursos/` | `sources/{competition,site-a,site-b}/`. Separar `drawings/`, `budget.xlsx`, `schedule.xlsx`, `schedule.xml`, `property-assessment.xlsx`, `project-brief.{docx,pdf}`. Crear `sources/index.md` con procedencia y enlaces. |

Toda guía editable tendrá versión Markdown. Conservar formatos fuente de planos, documentos, presentaciones y modelos para reproducir la demo. No sustituir un binario por un archivo con extensión `.md`. Identificar recursos por proyecto, disciplina y número de lámina, por ejemplo `site-a/drawings/arq-01-typical-floor.dxf`. Conservar códigos externos de lámina y nombres propios en los datos. Comparar hashes al mover originales. Registrar cada ruta antigua y nueva en `ideas/decisions/path-map.md` durante la ejecución.

## 6. Inglés y contrato técnico

**Inglés obligatorio:** nombres de archivos y carpetas, identificadores, comentarios, clases CSS, claves de JSON propias, comandos, pruebas, estados, eventos, rutas, variables propias, SQL y código de scripts o presentaciones. Usar `kebab-case` para rutas y archivos generales, `PascalCase` para componentes y tipos, `camelCase` para variables y funciones TypeScript, `snake_case` para Python, SQL y eventos, `UPPER_SNAKE_CASE` para entorno. Respetar las convenciones obligatorias de herramientas, incluidas `SKILL.md`, `index.ts` y los prefijos de migración.

**Texto y datos:** preservar etiquetas, mensajes, voz, ejemplos, respuestas y textos destinados a la persona en español. Mantener el reconocimiento de entradas en español, nombres propios, identificadores históricos y vocabulario de origen. Separar valores de máquina de sus etiquetas localizadas. Conservar claves que pertenezcan a APIs externas. Traducir las instrucciones técnicas internas y especificar el idioma de la respuesta.

### Contratos de referencia

| Antes | Después |
|---|---|
| `Mision`, `Resultado`, `Agente`, `TipoEvento` | `Mission`, `Result`, `Agent`, `EventType` |
| `casoId`, `agente`, `pedido`, `contexto` | `caseId`, `agent`, `request`, `context` |
| `resumen`, `datos`, `evidencia`, `requierePersona` | `summary`, `data`, `evidence`, `humanAction` (ver regla siguiente) |
| `enviar_whatsapp`, `reporte_diario`, `reporte_enviado` | `send_whatsapp`, `daily_report`, `report_sent` |
| `escanear_documento`, `imagen` | `scan_document`, `image` |
| `tipo`, `numero`, `proveedor`, `fecha`, `items`, `confianza` | `type`, `number`, `supplier`, `date`, `items`, `confidence` |
| `material`, `cantidad`, `unidad` | `material`, `quantity`, `unit` |
| `pregunta` → `texto` | `question` → `text` |
| `salida_detectada`, `salida_confirmada`, `faltante_previsto` | `outbound_movement_detected`, `outbound_movement_confirmed`, `shortage_forecast` |
| `?view=`, `paso`, `paso3d`, `zona`, `emisor`, `modo` | `?view=`, `step`, `step3d`, `zone`, `sender`, `mode` |
| `2d`, `3d`, `dash`, `nucleos`, `arq`, `mirador` | `2d`, `3d`, `dashboard`, `modules`, `architecture`, `building` |
| `AGENT_MODEL`, scripts `planos` y `camaras` | `AGENT_MODEL`, `drawings` y `cameras` |

**Separar pregunta y firma.** En `5ca961b`, Vigía usa `humanAction: "approval"` para preguntar por un destino y el orquestador interpreta ese valor como una solicitud de firma. Sustituirlo por `humanAction: "none" | "question" | "approval"`. Solo `approval` abre una aprobación; `question` crea una pregunta. Si un caso contiene ambas, conservar las dos y resolver la información faltante antes de autorizar. Clasificar los registros pendientes según su propuesta y origen. Detener la migración de cualquier registro ambiguo para revisión humana.

La tabla define ejemplos obligatorios. Antes de cambiar consumidores, completar en `ideas/architecture/contracts.md` la correspondencia de **todos** los eventos, pedidos, tipos anidados, claves de configuración, protocolos de cámara y valores persistidos.

Separar el identificador de módulo de los identificadores de agente y ruta. `reporting` mantiene su contrato de consulta, `whatsapp` su webhook y las misiones su esquema común. `case-management` acepta eventos directos y el sobre `{ record }` de Supabase; normalizar `case_id` a `caseId` en esa frontera. Sustituir la interpolación de `agente` en la URL por una correspondencia explícita y probada entre agentes y rutas. Actualizar validadores, grafo, enrutador, consumidores HTTP, datos de prueba y web juntos.

### Base de datos

| Tabla anterior | Tabla final | Tabla anterior | Tabla final |
|---|---|---|---|
| `zonas` | `zones` | `inventario` | `inventory` |
| `necesidades` | `requirements` | `movimientos` | `stock_movements` |
| `restricciones` | `constraints` | `avisos` | `field_reports` |
| `preguntas` | `questions` | `aprobaciones` | `approvals` |
| `eventos` | `events` | `auditoria` | `audit_log` |

1. Registrar la versión SQL aplicada y comprobar cómo controla Supabase el nombre del archivo. Preservar el SQL histórico ya aplicado y su versión `20261219000000`. Renombrar el sufijo a `contract.sql` solo si la verificación de historial lo permite. Mantener el original inmutable si la herramienta exige identidad exacta y documentar la excepción. Añadir una migración nueva, versionada, `*_translate_contract.sql`.
2. Renombrar tablas, columnas, índices, restricciones, políticas, vistas y referencias técnicas con SQL transaccional. Traducir `CHECK`, valores existentes y predeterminados juntos: `en_riesgo` → `at_risk`, `aprobada` → `approved`. Mantener RLS, claves, permisos, unicidad y relaciones.
3. Revisar JSONB, tipos de evento, prefijos de deduplicación, rutas de evidencia y referencias de almacenamiento. Transformar solo campos estructurados conocidos. En aprobaciones pendientes, migrar `propuesta.resultados[].datos.propuesta.restricciones` a `proposal.results[].data.proposal.constraints` sin perder IDs. Preservar evidencia original, texto libre y registros históricos íntegros; documentar cómo se leen versiones históricas sin volver a emitir contratos antiguos.
4. Actualizar `seed.sql`, consultas, funciones, generadores y tipos. Comprobar tanto una base limpia como una copia con datos anteriores. Comparar recuentos, relaciones, saldos, permisos y pruebas de deduplicación.

## 7. Límites funcionales

- Comprar, cambiar stock oficial, liberar faenas, reprogramar o reasignar cuadrillas exige aprobación humana. Confirmar una observación y autorizar una operación son decisiones distintas.
- Adjuntar evidencia a cada resultado. Preguntar por datos faltantes. No inferir cantidad a partir de una imagen ni registrar dos veces el mismo movimiento.
- El código calcula saldos, faltantes y holguras. El modelo extrae, consulta y redacta. Mantener el modo de demostración sin credenciales.
- Mantener el origen de coordenadas de la obra A, unidades en metros y orientación de ejes. Las cámaras observan materiales. No identificar personas ni usar avisos para perfilar trabajadores.
- Claves de servicio solo en servidor. Mantener secretos y datos personales fuera de Git, la documentación y los ejemplos.

## 8. Ejecución y publicación

| ID | Depende de | Trabajo | Evidencia para cerrar |
|---|---|---|---|
| T01 | — | Actualizar el inventario desde `main`, registrar rutas, enlaces, consumidores, datos, variables y pruebas de referencia. | Cada archivo versionado tiene destino o justificación. Cada contrato tiene productor y consumidores. |
| T02 | T01 | Actualizar instrucciones, contexto para modelos e índice de documentación. Trasladar fuentes y corregir enlaces, rutas de scripts y presentaciones. | Índice navegable, recursos íntegros, instrucciones y skills accesibles. |
| T03 | T01 | Cerrar el diccionario técnico completo, migración SQL, transformación de datos y contrato validado. Revisar en un PR propio sobre la rama de integración. | Migración probada en limpio y sobre datos previos; restauración ensayada. |
| T04 | T03 | Extraer módulos de servidor, trasladar Aviso e Informe a M5, conservar Kapso y separar adaptadores. | Ocho entradas compilan; contratos, pruebas y respuestas demo verificadas. |
| T05 | T02, T03 | Separar web, escenarios, integraciones y recursos. Actualizar enlaces, QR, Vite, scripts, almacenamiento del navegador y service worker. | Compilación correcta, seis vistas y emisor funcionales. |
| T06 | T04, T05 | Ensayar la versión completa en un entorno aislado, con integraciones simuladas y revisión de cambios. | Pruebas de §9 documentadas y discrepancias resueltas. |
| T07 | T06 | Publicar en una ventana coordinada después de la autorización de despliegue. | Versión única en web, base, funciones y consumidores. Reversión disponible. |

**Cambio en bloque:** preparar todo en una rama de integración. Congelar escrituras y entregas externas durante el cambio, registrar eventos pendientes y tomar copia restaurable. Aplicar SQL, desplegar funciones y web, actualizar variables, URLs, enlaces de cámara, QR y webhook. Renovar la caché de la PWA y coordinar la recarga de clientes antiguos. Verificar el flujo completo antes de reanudar el tráfico. Retirar rutas antiguas al cerrar la ventana. Ningún consumidor activo debe depender del contrato anterior.

**Reversión:** si fallan integridad de datos, firma, permisos, enlaces críticos o pruebas de humo, mantener las escrituras pausadas. Restaurar base, funciones, web, configuración y webhook de la misma versión anterior. Verificar saldos y eventos pendientes antes de reabrir. Si ya entraron nuevas escrituras, conciliarlas antes de restaurar para evitar pérdida o doble aplicación.

## 9. Aceptación

### Verificación técnica

Ejecutar desde la raíz después de la migración. Usar dependencias instaladas y un entorno de prueba sin credenciales reales.

```bash
npm --prefix apps/web run build
node --test apps/web/tests/site-environment.test.mjs
node apps/web/tests/camera-link.mjs
node apps/web/tests/building-model.mjs
npx -y deno@2 check supabase/functions/*/index.ts
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/
```

En T05 trasladar las pruebas de entorno, enlace y modelo a las rutas indicadas. Usar Node 24 o compatible con lectura directa de TypeScript. En `tests/building-viewer.mjs`, sustituir la ruta fija de Edge en Windows por `BROWSER_PATH` y `MIRADOR_URL` por `VIEWER_URL`. Con ambas variables definidas y el servidor web disponible, ejecutar `node apps/web/tests/building-viewer.mjs`.

- [ ] Probar generación de planos, modelo 3D, carga de ONNX, conexión de cámaras y apertura del escáner. Verificar escenarios de red local, PWA y recarga tras el cambio. Hecho: `building-model.mjs`, `camera-link.mjs`, `site-environment.test.mjs`, `site-a/acceptance.cjs`, emisor `?sender=acA` con YOLO. Falta: `npm run drawings`, abrir el escáner en el mapa, PWA en celular.
- [x] Abrir `?view=2d`, `?view=3d`, `?view=dashboard`, `?view=modules`, `?view=architecture`, `?view=building` y `?sender=<camera-id>`. Cambiar de 3D al dashboard mantiene paso y firmas. Evidencia: navegador local, 19-dic-2026. Paso 3 de Libera se conservó al pasar a dashboard.
- [x] Probar misiones, consulta de informe y webhook con datos ficticios. Simular Kapso y comprobar recepción, envío y reporte diario sin duplicados. Validar mensajes en español y respuestas de demo sin clave. Evidencia: `deno test` 48/48, incluye `whatsapp_test` con Kapso simulado.
- [ ] Comprobar en el grafo y el orquestador servido que una pregunta de Vigía no crea una aprobación. Migrar una firma pendiente de M3 y verificar que solo la decisión almacenada permite resolver las restricciones originales. Hecho: `graph_test` y `constraints_test`. Falta aplicar `20261219180000_translate_contract.sql` sobre una base real (este equipo no tiene Docker).
- [x] Comprobar nombres ingleses en rutas, identificadores y contratos activos. Revisar coincidencias antiguas en SQL histórico, documentación, datos originales y textos legítimos de forma separada. Evidencia: contrato, rutas y vistas. Internos de inventory/planning aún mapean algunos campos en el repositorio.
- [x] Verificar que `AGENTS.md`, `REMATCH.md` y `PLANNING.md` sean los únicos Markdown raíz, que las guías estén en `ideas/` y que ningún enlace o import quede roto. Comprobar que ambos entornos exponen exactamente los cinco módulos. Evidencia: raíz con esos tres Markdown; build web y `deno check` de las ocho entradas.

### Casos de negocio

| Caso | Result esperado |
|---|---|
| Obra A, tabiquería piso 3, actividad `4.3.1` | Se necesitan 120 planchas. Con 130 disponibles en almacén antes de reservas y 30 reservadas, quedan 100 utilizables y faltan 20. Mapa, caso e informe coinciden para el mismo escenario. **demo** · `shortages_test` y mapa 2D. |
| La cámara observa una posible salida | Se pregunta por destino y cantidad. El stock oficial permanece intacto hasta la autorización correspondiente. |
| Llegan 12 planchas sin otras salidas | Tras validar y autorizar la recepción, faltan 8. Reprocesar la guía no vuelve a sumar 12. |
| Se informa un diámetro de fierro equivocado | El aviso queda asociado al caso, con evidencia. No se registra una recepción conforme. |
| El jefe aprueba, corrige o rechaza | La decisión queda trazada. Cerrar una restricción no libera por sí solo una faena. |

Registrar por caso `live`, `demo` o `pending` con evidencia. Exigir paridad con la versión base en la migración. Las funciones pendientes de implementación se mantienen visibles como pendientes; una respuesta fija no demuestra que un flujo esté operativo en producción.
