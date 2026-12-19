# Agente Restricciones · Mauricio

Sigue cada restricción del lookahead hasta liberarla. **Registra, recuerda e insiste; no libera faenas.**

| Archivo | Qué hace |
|---|---|
| `index.ts` | Sirve el agente (`servirAgente`) con el repositorio de Supabase |
| `restricciones.ts` | Lógica: un manejador por pedido |
| `reglas.ts` | Tipos, responsables por rol, fecha requerida, estado, impacto en la holgura |
| `gantt.ts` · `gantt_obra_a.ts` | Días hábiles, lookahead y predecesoras · Gantt de la Obra A como datos |
| `extraer_gantt.py` | Regenera `gantt_obra_a.ts` desde el `.xlsx` (solo biblioteca estándar) |
| `repositorio.ts` · `memoria.ts` | Acceso a Supabase · repositorio en memoria para las pruebas |
| `simulacion/` | Simulación masiva de 52 semanas con datos ficticios, validación del agente y Excel de obra ([README](simulacion/README.md)) |

## Pedidos

| `pedido` | `contexto` | Resultado |
|---|---|---|
| `reunion_semanal`, `importar_lookahead` | `semanas?`, `compromisos?: [{actividad, tipo, descripcion, responsable?, fechaRequerida?}]` | Crea restricciones de material (`necesidades`), de actividad previa (Gantt) y de la reunión; escala las vencidas; devuelve la planilla |
| `listar_en_riesgo` | `semanas?` | Planilla de las próximas 2 semanas, solo lectura |
| `revisar_vencimientos` | `fecha?` | Escala las vencidas (para un cron diario) |
| `faltante_previsto` | `material`, `faltan` o `necesita/stock/reservado`, `actividad?`, `plazoEntregaDh?`, `unidad?` | Restricción de material con fecha requerida e impacto. Sin plazo, pregunta; con `faltan: 0`, propone liberar |
| `salida_confirmada` | `material`, `cantidad?`, `destino?` | Anota la salida en las restricciones de ese material |
| `aviso_creado` | `id`, `que`, `zona_id?`, `tipo?`, `peligro?`, `rol?` | Restricción desde un aviso de terreno |
| `guia_recibida`, `vale_registrado`, `documento_escaneado`, `registrar_evidencia` | `items` o `material`, `numero?`, `faltan?`, `restriccionId?`, `suficiente?` | Suma evidencia; con recepción parcial actualiza lo que falta; si basta, propone liberar |
| `avance_reportado` | `actividad`, `avance` (0–1 o %) | Si la predecesora llegó al 100 %, propone liberar |
| `aprobacion_resuelta` | `id` (o `aprobacionId`) de la fila de `aprobaciones` | Lee la decisión **en la base**; si es `aprobada`, libera solo las restricciones de esa propuesta |
| `liberar_restriccion` | `restriccionId` o `restricciones` | Sin firma: propone liberar (requiere evidencia) o pide evidencia |

- **Fecha requerida** = inicio de la actividad − plazo de entrega (días hábiles, lunes a viernes, como el Gantt).
  Para una actividad previa: `WORKDAY(Inicio, −(1 + desfase))`; con traslapo (`FC-5`) la predecesora puede terminar después del inicio.
- **En riesgo** = problema conocido a ≤ 5 días hábiles, o fecha requerida vencida. Se recalcula en cada reunión y en `revisar_vencimientos`.
- **Responsable**: solo roles del catálogo (`reglas.ts`), nunca nombres.
- No supone datos: sin reservas, plazo o actividad, pregunta (tabla `preguntas`).
- Propuestas de liberación: llevan evidencia documental y no se repiten mientras esperan firma (marca `propuesta:<fecha>`, se quita si la rechazan).
- La fecha "hoy" es `contexto.fecha` o, si no viene, el corte del Gantt (15-dic-2027).
- Emite `restriccion_creada`, `restriccion_en_riesgo` y `restriccion_liberada` en `eventos`.

## Probar

```bash
npx -y deno@2 test supabase/functions/restricciones/
npx -y deno@2 check supabase/functions/restricciones/index.ts
curl -X POST http://localhost:54321/functions/v1/restricciones -H "Content-Type: application/json" \
  -d '{"casoId":"demo-1","agente":"restricciones","pedido":"faltante_previsto","contexto":{"material":"plancha-yeso-carton-15mm","faltan":20}}'
```
