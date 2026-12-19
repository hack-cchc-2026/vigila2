> **Histórico.** Este archivo se conserva como antecedente. La arquitectura vigente está en [`REMATCH.md`](../../REMATCH.md) y [`ideas/index.md`](../index.md).

# Vigila2 · Plan maestro

**Referencia final del equipo (v1, 19 de diciembre de 2026).** Junta todas las ideas del repo en un solo sistema: un orquestador y cinco agentes, uno por integrante (Exequiel, Cristofer, Mauricio, Matías y Diego), sobre el problema de la pizarra 2. Donde este documento choca con una propuesta anterior, manda este.

![Plan maestro: problema base, entradas, orquestador con cinco agentes, estado compartido, salidas, continuidad, demo, stack y límites](graficos/plan-maestro.svg)

## La regla de oro: un botón mágico

Para el jefe de obra y el capataz, Vigila2 es **un botón**. Los agentes hacen todo lo demás.

```
  PERSONA                         AGENTES                              PERSONA
  ───────                         ───────                              ───────
  Mantiene el botón,      ──►     Entienden, ordenan, cruzan     ──►   Un toque:
  habla o saca una foto           stock, Gantt y cámara;               ✔ firmar  ✎ corregir  ✖ rechazar
  (o manda un WhatsApp)           avisan a quien corresponde
```

- **Como [Wispr Flow](https://wisprflow.ai/):** mantener, hablar, soltar. Sin formularios, sin escribir, sin abrir otra app.
- **El agente avisa siempre:** qué vio, qué hizo y qué falta, en una línea.
- **La persona solo confirma o firma** lo que compromete a la obra: compras, cambios de programa, reasignaciones, liberar una faena.
- **Si dudamos entre dos diseños, gana el que deja menos trabajo a la persona.**

---

## 1. Problema base

> **Mala gestión de los recursos dentro de la obra:** materiales y tiempo, con muchos actores involucrados.
> ([pizarra 2](pizarra-2-problema.jpeg))

El material llega incompleto, se saca sin registro o se descubre que falta el mismo día en que se necesita, y la cuadrilla espera. La información existe, pero no llega a tiempo a quien tiene que actuar: el terreno sabe primero y el sistema se entera después.

## 2. Caso de trabajo: Obra A · Edificio Mirador Los Aromos

Usamos el paquete ficticio de la organización en [recursos/](recursos/LEEME.md). Es coherente entre sí: las cantidades del presupuesto salen de los planos y el costo está cargado en el Gantt.

| Dato | Valor | Lo usa |
|---|---|---|
| Edificio | 14 pisos + 2 subterráneos, 108 deptos, 8 por piso | todos |
| Planta tipo | 34 × 18 m, DXF en metros con capas `A-MURO-HA`, `A-TABIQUE`, `A-NUCLEO`, `A-EJES` | Vigía (mapa 2D) |
| Fecha de corte del Gantt | **15-dic-2027**: es el "hoy" de la demo | todos |
| Ruta crítica | Obra gruesa piso 7 parte el 15-dic, **holgura 0** | Orquestador, Restricciones |
| Atrasos reales al corte | Tabiquería pisos 1 y 2 al ~80 % de lo planificado | Orquestador, Bodega |
| Presupuesto | Itemizado, cubicaciones, APU: cantidades por partida | Bodega |

La **Obra B** (Condominio Parque Los Boldos, 3 pisos) sirve para mostrar que el sistema no está amarrado a un solo proyecto.

Todos los datos son ficticios. No se cargan datos personales reales.

## 3. Los agentes

| # | Agent | Dueño | Edge Function | Parte del problema |
|---|---|---|---|---|
| 0 | **Orquestador** | Todo el equipo | `orquestador` | Coordina, decide a quién llamar, ve qué frente avanza y pide la firma |
| 1 | **Vigía**: mapa 2D + cámara | **Exequiel** | `vigia` | Materiales: ver qué sale del acopio y preguntar |
| 2 | **Bodega** | **Cristofer** | `bodega` | Materiales: disponible neto y faltantes |
| 3 | **Restricciones** | **Mauricio** | `restricciones` | Tiempo: compromisos de la reunión semanal |
| 4 | **Aviso a tiempo** | **Matías** | `aviso` | Actores: lo que el terreno sabe y no ha dicho |
| 5 | **Escaneo**: guías, vales, QR, planos, avance | **Mauricio** | `escaneo` | Materiales: el papel de terreno se vuelve dato |
| 6 | **WhatsApp** de la obra (Kapso) | **Matías** | `whatsapp` | Actores: la información entra y sale sin apps nuevas |

La asignación sigue lo que cada uno ya trabajó: Mauricio investigó la reunión semanal y las restricciones en [vigila2-example/](vigila2-example/), Matías propuso [aviso-a-tiempo-en-obra.md](aviso-a-tiempo-en-obra.md) y suma WhatsApp con Kapso, la puerta de entrada de casi todo lo demás (los avisos también llegan por ahí). Mauricio suma Escaneo: guías, vales, QR y avance, que alimentan sus restricciones. Diego lleva la presentación, el guion y la demo. Cristofer toma Bodega, usando las reglas de disponibilidad de [sistema-multiagente-para-la-obra.md](sistema-multiagente-para-la-obra.md). Lo que antes era el agente Cuadrillas (frentes habilitados, holgura del Gantt y costo de esperar) pasa al orquestador.

---

## 4. Ficha de cada agente

Cada agente es un agente LangGraph con sus propias herramientas (*tools*) tipadas con Zod. Recibe una **misión** del orquestador y devuelve un **resultado** con evidencia.

### 1 · Vigía: mapa 2D + cámara (Exequiel)

**Qué resuelve:** el material sale del acopio sin vale y nadie lo registra. El agente lo ve, lo cuenta y pregunta en vez de pedir formularios.

**El mapa 2D** (`apps/web`, React + SVG):
- Se dibuja desde el DXF de la planta tipo de la Obra A. Un script convierte las capas de muros, tabiques, núcleo y ejes a SVG una sola vez.
- Encima van las zonas de faena que no están en los planos (acopio A, acopio B, bodega, grúa, caseta), guardadas en la tabla `zonas` con su polígono en metros.
- Selector de piso (−2 a 14) con un **semáforo por frente**: verde se trabaja, amarillo en riesgo, rojo falta algo.
- Pines de restricciones y avisos abiertos, con el stock de cada acopio.
- **Burbujas de pregunta del agente**, con 2 a 4 botones grandes para responder con un toque y con guantes. Ejemplo: *"Salió 1 pallet de planchas del acopio A. ¿A qué piso fue?"* `[Piso 2] [Piso 3] [Otro] [No salió nada]`.

**La cámara** (página `/camara` en un celular o laptop fijo apuntando al acopio):
1. Toma un cuadro cada pocos segundos y lo compara con el anterior en el mismo navegador. Si cambia poco, no hace nada.
2. Si hay un cambio grande en una zona, sube la foto a Storage y crea un evento `foto_acopio`.
3. `vigia` compara la foto con la anterior usando un LLM con visión y salida estructurada: `{ zona, material, antes, despues, confianza }`.
4. Si la salida no estaba programada o la confianza es baja, crea una **pregunta** en el mapa. Si es clara, emite `salida_detectada`.
5. Para no bombardear al equipo, junta en una sola pregunta los cambios de la misma zona y no vuelve a preguntar lo que ya se respondió.

**Tools:** `comparar_fotos`, `registrar_salida_probable`, `preguntar_en_mapa`, `cerrar_pregunta`, `estado_zona`.
**Escucha:** `foto_acopio`, `pregunta_respondida`. **Emite:** `salida_detectada`, `salida_confirmada`, `pregunta_creada`.
**Solo:** mirar, contar, preguntar. **No:** cambiar el stock oficial sin confirmación ni identificar personas. La cámara encuadra solo el material.

### 2 · Bodega (Cristofer)

**Qué resuelve:** el faltante se descubre el día en que se necesita.

- Lleva stock, reservas, pedidos en camino y recepciones por material, desde las cubicaciones del presupuesto de la Obra A.
- Calcula el **disponible neto** para una fecha: stock − reservas + lo que llega con guía confirmada. Una promesa del proveedor no es recepción.
- Proyecta faltantes cruzando la tabla `necesidades` (qué pide cada actividad del Gantt) con lo disponible. Si una cantidad no está en las cubicaciones, la pide a la oficina técnica: no la inventa.
- Una recepción parcial baja la brecha (faltan 20, llegan 12: faltan 8) y bodega confirma el saldo antes de que el frente parta.
- Recibe las guías y vales ya escaneados por Escaneo y los cruza con lo pedido.

**Tools:** `consultar_stock`, `disponible_neto`, `registrar_movimiento`, `registrar_recepcion`, `proyectar_faltantes`.
**Escucha:** `salida_confirmada`, `guia_recibida`, `restriccion_creada`. **Emite:** `faltante_previsto`, `stock_actualizado`.
**Solo:** calcular y avisar. **No:** emitir órdenes de compra (deja el pedido en borrador para que una persona lo firme).

### 3 · Restricciones (Mauricio)

**Qué resuelve:** entre una reunión semanal y la siguiente nadie sigue las restricciones.

- Lee el lookahead (Excel o audio de la reunión) y el Gantt de la Obra A.
- A cada restricción le pone tipo, dueño, frente y **fecha requerida**: inicio de la actividad menos el plazo de entrega.
- La sigue hasta liberarla, pide evidencia (foto de la guía, respuesta a una consulta) y escala si vence.
- Arma la planilla de la próxima reunión con las restricciones en riesgo de las próximas 2 semanas.

**Tools:** `importar_lookahead`, `leer_gantt`, `crear_restriccion`, `pedir_evidencia`, `liberar_restriccion`, `listar_en_riesgo`.
**Escucha:** `reunion_semanal`, `faltante_previsto`, `aviso_creado`. **Emite:** `restriccion_creada`, `restriccion_en_riesgo`, `restriccion_liberada`.
**Solo:** registrar, recordar, insistir. **No:** liberar una faena (eso lo firma una persona). Liberar una restricción de material tampoco autoriza iniciar el trabajo: siguen las aprobaciones habituales de la obra.

### 4 · Aviso a tiempo (Matías)

**Qué resuelve:** quien ve el error o el material equivocado calla para no atrasarse.

- Recibe error, duda o riesgo por voz o foto en menos de 30 segundos. Si no hay señal, el aviso queda en cola en el teléfono.
- Pregunta solo tres cosas: qué, dónde y si hay peligro.
- Lo enruta al rol correcto (capataz, bodega, calidad o prevención) con la regla de cultura justa: se miran los avisos, no a las personas.
- Al cierre de la jornada recuerda los avisos abiertos.
- Línea futura: usar errores de obras anteriores para avisar antes de que se repitan (idea del PDF de prevención de errores).

**Tools:** `crear_aviso`, `transcribir_audio`, `enrutar_aviso`, `cerrar_aviso`, `avisos_abiertos`.
**Escucha:** `aviso_recibido`, `cierre_jornada`. **Emite:** `aviso_creado`, `aviso_cerrado`.
**Solo:** recibir, ordenar, enrutar y recordar. **No:** detener ni reanudar trabajos, ni sancionar.

### 5 y 6 · Escaneo (Mauricio) + WhatsApp (Matías)

> **Reestructuración del 19-dic-2026:** el antiguo Canal de terreno se separa en dos funciones con dueño propio: `escaneo` (Mauricio, junto con Restricciones) y `whatsapp` (Matías, junto con Aviso a tiempo). Diego pasa a presentación, guion y demo.

**Qué resuelve:** en terreno nadie va a instalar otra app ni llenar formularios. La información entra y sale por lo que ya se usa: la cámara del celular y WhatsApp.

**Escaneo** (foto o QR desde el celular, convertido en datos con un LLM con visión y salida estructurada):
- **Guías de despacho y vales de bodega:** material, cantidad, proveedor y número de guía. Pasa a Bodega como `guia_recibida` o `vale_registrado`.
- **QR de materiales:** cada pallet o zona del acopio tiene un QR; escanearlo registra la entrada o salida y la ubica en el mapa.
- **Planos:** lee el DXF o el PDF para sacar zonas del mapa de Vigía y cantidades para la tabla `necesidades`. Si una cantidad no está clara, pregunta a la OT.
- **Avance en terreno:** una foto del frente queda como avance por piso y partida, con evidencia, para Restricciones y el orquestador.

**WhatsApp con [Kapso](https://kapso.ai/whatsapp-api-for-developers)** (SDK en TypeScript `@kapso/whatsapp-cloud-api`, webhooks firmados):
- **Entrada:** el capataz manda texto, audio o foto a un número de la obra. Un webhook de Kapso llega a `functions/whatsapp`, que verifica la firma y clasifica: documento a escanear, aviso (lo pasa a Aviso a tiempo), respuesta a una pregunta o parte diario.
- **Parte diario por voz:** al cierre, un audio de 30 a 60 segundos se convierte en avance, dotación e interferencias. Si falta algo, hace una sola pregunta.
- **Salida:** el reporte del día al jefe de obra (18:00, con `pg_cron`), las preguntas de Vigía y las solicitudes de aprobación con botones de respuesta.
- **Ojo:** WhatsApp solo permite escribir primero con plantillas aprobadas o dentro de las 24 h desde el último mensaje del usuario. Para la demo usamos los números del equipo, que nunca se guardan en el repo.

**Tools:** `escanear_documento`, `leer_qr`, `leer_plano`, `registrar_avance`, `recibir_whatsapp`, `enviar_whatsapp`, `reporte_diario`.
**Escucha:** `whatsapp_recibido`, `pregunta_creada`, `aprobacion_pedida`, `cierre_jornada`. **Emite:** `documento_escaneado`, `guia_recibida`, `vale_registrado`, `qr_leido`, `avance_reportado`, `aviso_recibido`, `pregunta_respondida`, `reporte_enviado`.
**Solo:** leer, transcribir, enrutar y enviar. **No:** dar por recibido un material sin la guía o la confirmación de bodega.

**Límite con Aviso a tiempo:** WhatsApp es la puerta de entrada y salida. Si un mensaje es un error, una duda o un riesgo, WhatsApp lo entrega a Aviso (ambos de Matías), que aplica la cultura justa y decide a quién avisar.

### 0 · Orquestador (todo el equipo)

Un `StateGraph` de LangGraph.js en `functions/orquestador`:

```
clasificar_evento → despachar ──(Send en paralelo)──> agentes
                          ↓
                    consolidar → ¿necesita a una persona?
                                   ├─ no → aplicar → seguimiento
                                   └─ sí → pedir_aprobacion (interrupt) → aplicar → seguimiento
```

- **Un caso = un thread.** El checkpointer Postgres de LangGraph guarda el estado de cada caso. Si una función se reinicia, el caso sigue donde quedó.
- **`interrupt()`** pausa el caso hasta que el jefe de obra aprueba, corrige o rechaza en la bandeja. La respuesta entra con `Command({ resume })`.
- **Una sola voz:** consolida lo que dicen los agentes en una propuesta, no cinco alertas.
- **`pg_cron`** lo despierta cada 15 minutos para retomar casos trabados y cerrar solo con evidencia.
- **Frentes y tiempo** (antes era el agente Cuadrillas): sabe qué frente está habilitado, qué dependencias y cuánta **holgura** tiene cada actividad en el Gantt. Si un sector puede avanzar, no se detiene toda la cuadrilla. Compara el costo de esperar con el de reasignar usando la mano de obra del APU, siempre como **exposición estimada**, nunca como horas ahorradas. Tools: `frentes_habilitados`, `holgura_actividad`, `costo_espera`, `comparar_alternativas`. Proponer sí; reasignar o reprogramar lo aprueba el jefe de obra.

---

## 5. Contrato común (se acuerda en la hora 0)

Es lo único que todos tocan. Vive en `supabase/migrations/` y `supabase/functions/_shared/`, y cualquier cambio va en un PR propio.

**Tablas:**

| Tabla | Para qué |
|---|---|
| `zonas` | Acopios, bodega, frentes y pisos, con polígono en metros sobre el DXF |
| `inventario` | Stock por material y zona |
| `necesidades` | Qué material pide cada actividad del Gantt, cuánto y para cuándo (desde las cubicaciones; si falta, se pregunta a la OT) |
| `movimientos` | Entradas y salidas: guía, salida detectada o confirmada, con evidencia |
| `restricciones` | Tipo, frente, dueño, fecha requerida, estado y evidencia |
| `avisos` | Qué, dónde, si hay peligro, foto o audio, rol asignado, estado |
| `preguntas` | Lo que el agente pregunta en el mapa: zona, texto, opciones y respuesta |
| `aprobaciones` | Lo que firma una persona, con el `thread` del caso |
| `eventos` | Todo lo que entra al sistema; un *webhook* llama al orquestador |
| `auditoria` | Qué hizo cada agente, con qué datos y por qué |

**Formato de misión y resultado** (Zod, en `_shared/contrato.ts`):

```ts
const Mission = z.object({
  caseId: z.string(),
  agente: z.enum(["vigia", "bodega", "restricciones", "aviso", "escaneo", "whatsapp"]),
  request: z.string(),             // qué necesita saber el orquestador
  context: z.record(z.unknown()), // ids de zona, material, actividad, etc.
});

const Result = z.object({
  caseId: z.string(),
  agente: Mission.shape.agente,
  summary: z.string(),            // una frase para el jefe de obra
  data: z.record(z.unknown()),
  evidence: z.array(z.string()), // ids de fotos, guías, filas del Gantt
  humanAction: z.boolean(),
});
```

**Tipos de evento:** `foto_acopio`, `salida_detectada`, `salida_confirmada`, `pregunta_creada`, `pregunta_respondida`, `guia_recibida`, `stock_actualizado`, `faltante_previsto`, `reunion_semanal`, `restriccion_creada`, `restriccion_en_riesgo`, `restriccion_liberada`, `aviso_recibido`, `aviso_creado`, `aviso_cerrado`, `whatsapp_recibido`, `documento_escaneado`, `vale_registrado`, `qr_leido`, `avance_reportado`, `reporte_enviado`, `frente_bloqueado`, `frente_habilitado`, `alternativa_propuesta`, `aprobacion_pedida`, `aprobacion_resuelta`, `cierre_jornada`.

---

## 6. Stack: TypeScript en todo el repo

**Decisión: TypeScript, no Python.** Razones:

1. **Un solo lenguaje con React.** El front, los agentes y el contrato comparten los mismos tipos Zod: si alguien cambia un campo, el error aparece en el editor y no en la demo.
2. **Las Edge Functions de Supabase son TypeScript (Deno).** Con Python habría que levantar otro servidor.
3. **LangChain.js y LangGraph.js tienen lo que necesitamos:** `StateGraph`, `Send`, `interrupt`, checkpointer Postgres y el agente prebuilt `createReactAgent`.
4. **La visión la hace el LLM**, no OpenCV ni YOLO. Python solo ganaría si necesitáramos visión clásica, y para la demo no hace falta.

| Pieza | Tecnología |
|---|---|
| Front | React + Vite en `apps/web`: mapa 2D (SVG), bandeja de aprobaciones, página de cámara |
| Agents | Supabase Edge Functions (Deno), una por agente |
| IA | LangChain.js + LangGraph.js, con un LLM con visión y *tool calling* |
| WhatsApp | [Kapso](https://docs.kapso.ai/docs/whatsapp/introduction): SDK TypeScript `@kapso/whatsapp-cloud-api` y webhooks con firma HMAC hacia `functions/whatsapp` |
| Datos | Supabase: Postgres, Storage (fotos, guías, planos), Realtime, `pg_cron` |
| Contrato | Zod en `supabase/functions/_shared/` |
| Secretos | `supabase secrets set` o `.env` (ya ignorado). Nunca en el repo: es público |

**Riesgo a probar en la primera hora:** que LangGraph.js y su checkpointer Postgres corran en el runtime de Edge Functions. **Plan B:** el orquestador corre en un servidor Node pequeño (`apps/orquestador`) con el mismo código, y los agentes siguen como Edge Functions.

## 7. Estructura del repo

```
apps/
  web/                    ← React: mapa 2D, cámara, bandeja (Exequiel lidera el mapa)
supabase/
  migrations/             ← contrato: tablas (todo el equipo)
  seed/                   ← datos de la Obra A: zonas, inventario, Gantt
  functions/
    _shared/              ← contrato.ts, llm.ts, db.ts (todo el equipo)
    orquestador/          ← todo el equipo
    vigia/                ← Exequiel
    bodega/               ← Cristofer
    restricciones/        ← Mauricio
    aviso/                ← Matías
    escaneo/              ← Mauricio (guías, vales, QR, planos, avance)
    whatsapp/             ← Matías (Kapso: entrada, salida, reporte 18:00)
scripts/
  dxf-a-mapa.ts           ← convierte el DXF de la planta a SVG para el mapa
ideas/                    ← propuestas y material de referencia
```

## 8. Cómo trabajamos en paralelo

1. **Contrato primero.** Nadie escribe su agente hasta que estén las tablas y `_shared/contrato.ts`.
2. **Una rama por agente** (`agente/vigia`, `agente/bodega`…), commits pequeños y PR a `main`. Nada de `push --force`.
3. **Cada agente se prueba solo** con `supabase functions serve <agente>` y una misión de ejemplo en JSON, sin esperar al resto.
4. **Datos de demo compartidos** en `supabase/seed/`, sacados de la Obra A.
5. **Integrar temprano:** apenas haya dos agentes, se cierra un ciclo completo con el orquestador.

## 9. Plan hasta la entrega

| Cuándo | Qué | Quién |
|---|---|---|
| Sábado, primera hora | Contrato, `supabase init`, esqueleto de las 6 funciones, prueba de LangGraph en Edge | Todos |
| Sábado, mañana y tarde | Cada agente con sus tools y datos de la Obra A; mapa 2D desde el DXF | Cada dueño |
| Sábado, cierre | **Control de avance**: un ciclo Vigía → Bodega → Orquestador funcionando | Todos |
| Sábado, noche | Sumar Restricciones, Aviso, Escaneo y WhatsApp; aprobación con `interrupt()` | Todos |
| Domingo, mañana | Demo completa de la sección 10, ensayo del pitch, README final | Todos |
| Domingo, antes del cierre | Entrega en el repo y material de presentación | Todos |

## 10. La demo

Obra A, **15-dic-2027**, fecha de corte del Gantt. Datos ficticios.

1. **8:00 · Restricciones.** La tabiquería del piso 3 parte hoy y necesita 120 planchas de yeso-cartón.
2. **8:05 · Bodega.** Hay 130 en stock, pero 30 están reservadas: faltan 20. El frente del piso 3 se pone amarillo en el mapa.
3. **11:00 · Vigía.** La cámara ve salir un pallet del acopio A, que no estaba programado. Aparece una pregunta en el mapa.
4. **11:02 · Capataz.** La pregunta le llega por WhatsApp y responde con un botón: fue al piso 2, que viene atrasado. El faltante sube y el piso 3 se pone rojo en el mapa.
5. **11:05 · Orquestador.** La tabiquería del piso 3 tiene holgura en el Gantt; la obra gruesa del piso 7 no. Propone cerrar el piso 2 primero y dejar el pedido de planchas en borrador.
6. **11:10 · Jefe de obra.** Aprueba en la bandeja o por WhatsApp. El orquestador retoma el caso, el mapa se actualiza y queda el seguimiento hasta que llegue la guía.
7. **Al día siguiente · Escaneo.** Llega el camión; bodega fotografía la guía, Escaneo la lee y Bodega cierra la brecha con evidencia.
8. **18:00 · WhatsApp.** El jefe de obra recibe por WhatsApp el reporte del día: avance, faltantes, restricciones y avisos abiertos.

En paralelo, un maestro avisa por voz *"me entregaron fierro de otro diámetro"*. Aviso a tiempo lo enruta a bodega y al capataz del piso 7, que está en la ruta crítica.

**Qué medimos** (sin presentar horas hipotéticamente ahorradas como resultado):

- **Anticipación del aviso:** cuántas horas antes de la necesidad se detectó el faltante.
- **Restricciones liberadas a tiempo:** cuántas se resolvieron antes de su fecha requerida.
- **Horas efectivamente esperadas** por las cuadrillas.
- **Salidas sin registro** que la cámara detectó y que alguien confirmó en el mapa.

## 11. Las cinco preguntas de las bases

| Pregunta | Respuesta del sistema |
|---|---|
| ¿Quién es su dueño? | El jefe de obra. Capataces y bodega lo usan a diario. |
| ¿Cuándo actúa? | Cuando entra un evento (foto, guía, aviso, reunión) y cada 15 minutos para el seguimiento. |
| ¿Hasta dónde llega solo? | Mira, cuenta, calcula, pregunta, avisa y sigue. Comprar, reprogramar, reasignar y detener los firma una persona. |
| ¿Cómo se corrige? | Respondiendo la pregunta del mapa, corrigiendo un dato o rechazando la propuesta. El caso se recalcula y queda en la auditoría. |
| ¿Qué necesita en una empresa real? | El Excel del lookahead, el Gantt, el stock de bodega, una cámara en el acopio, el plano de planta, un número de WhatsApp de la obra y un responsable que firme. |

## 12. De dónde sale cada pieza

| Idea | Lo que aporta al plan |
|---|---|
| [Pizarras](pizarra-1-arquitectura.jpeg) | Problema base, orquestador con agentes y un solo repo |
| [Libera](libera_presentacion.html) | Cámara en el acopio, semáforo por frente y planilla de la reunión |
| [Obra Continua](obra-continua.html) | Estado compartido, misiones, costo de esperar y aprobación humana |
| [Sistema multiagente](sistema-multiagente-para-la-obra.md) | Disponible neto, una sola voz y no inventar cantidades |
| [Aviso a tiempo](aviso-a-tiempo-en-obra.md) | Aviso por voz o foto sin conexión y cultura justa |
| Parte diario por voz ([vigila2-example](vigila2-example/4-Propuesta/AGENTES-PROPUESTOS.md)) | El reporte de las 18:00 por WhatsApp |
| [vigila2-example](vigila2-example/) | Rutina real, actores, flujos y restricciones del Track 02 |
| [Prevención de errores (PDF)](Agent%20auto%CC%81nomo%20de%20prevencio%CC%81n%20de%20errores%20en%20obra.pdf) | Aprender de errores anteriores (línea futura de Aviso) |
| [Arquitectura con Edge Functions](arquitectura-edge-functions.md) | Un agente por función y continuidad en Postgres |
| [Recursos de la organización](recursos/LEEME.md) | La Obra A como caso, con planos, presupuesto y Gantt |
