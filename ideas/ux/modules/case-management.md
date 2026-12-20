# Módulo · Casos (`case-management`, M5)

Coordina el caso: abre preguntas, junta las propuestas y espera la firma. No recalcula inventario ni holgura. Ficha técnica: [`ideas/modules/case-management.md`](../../modules/case-management.md). Código web: `apps/web/src/modules/case-management/`; servidor: `supabase/functions/_shared/modules/case-management/`.

**Entrada en la consola:** «Gestión de casos» (M5) → `?view=cases`: firmas y confirmación pendientes o hechas de la semana de Libera, informe del día y trazabilidad. Cada pendiente tiene «Revisar en el gemelo». **No muestra preguntas.**

Las preguntas y la firma del caso de planchas siguen en `?view=2d`, tarjeta superior del `aside`. Muestra una cosa a la vez: la pregunta abierta más reciente; si no hay, la aprobación sin decidir; si no hay, «Nada que hacer…».

## Regla

`humanAction: "question"` crea una fila en `questions`. Solo `humanAction: "approval"` crea una fila en `approvals` (`orchestration/serve.ts:166-185`). La web respeta lo mismo: una pregunta nunca muestra botones de firma.

## Flujo 1 · Responder una pregunta de la obra

**Tarea:** contestar con un toque lo que el agente no puede deducir.
**Rol:** capataz, bodeguero. WhatsApp envía el aviso de faltante, pero la respuesta a `questions` hoy solo se registra desde la web.
**Entrada:** tarjeta «La obra pregunta» o «Bodega avisa» (si el agente es `inventory`) en el 2D.
**Salida:** la tarjeta desaparece y, si corresponde, aparece la propuesta para firmar.
**Decisión humana:** pregunta.
**Gestos:** 1.

| # | Estado | Demo | En vivo |
|---|---|---|---|
| 1 | Pregunta con opciones | `p-demo-1`: «Piso 2», «Piso 3», «Otro» | Filas de `questions` sin respuesta. Las de `notify_shortages` solo traen «Enterado» (`serve.ts:31-37`); las de un evento con `humanAction: "question"`, «Piso 2», «Piso 3», «Otro» (`serve.ts:166-177`). `planning` además inserta las suyas con «Sí, envío la evidencia», «Todavía no» y «Necesito ayuda del jefe de obra» (`planning/constraints.ts:600-606`) |
| 2 | Enviando | instantáneo | Sin indicador (B2) |
| 3 | Respondida | `responderDemo` aplica el resultado | `answer_question` guarda `questions.answer`; Realtime recarga y la tarjeta se va |
| 4 | Error | — | 400 «Falta la pregunta o la respuesta» · 409 «La pregunta ya no está abierta»: hoy no se muestran (B2) |

## Flujo 2 · Firmar una propuesta

**Tarea:** aprobar, corregir o rechazar lo que el agente deja en borrador.
**Rol:** jefe de obra.
**Entrada:** tarjeta «Para firmar · jefe de obra» en el 2D.
**Salida:** la decisión queda registrada y la tarjeta vuelve a «Nada que hacer».
**Decisión humana:** aprobación.
**Gestos:** 1.

| Botón | Demo | En vivo |
|---|---|---|
| «Firmar» | `decidirDemo(…, "aprobada")`: piso 3 a amarillo | deshabilitado (B1) |
| «Corregir» | registra «corregida», sin edición (B7) | deshabilitado |
| «Rechazar» | registra «rechazada» | deshabilitado |

Falta en el servidor: un pedido (por ejemplo `decide_approval`) que guarde `approvals.decision` y avise a `planning` con `approval_resolved`. `serve.ts` hoy solo acepta `notify_shortages`, `answer_question` y eventos de `ROUTE`. El grafo (`orchestration/graph.ts:34-36`) ya tiene el `interrupt` de firma, pero la versión servida no lo usa.

## Flujo 3 · Aviso de terreno

Ver [`cross-module-flows.md`](../cross-module-flows.md#flujo-c--aviso-de-terreno-voz-o-foto--caso). Sin interfaz web (B8).

## Componentes

| Pieza | Estado |
|---|---|
| `TarjetaPregunta`, `TarjetaFirma` (`app/SiteView.tsx:138-172`) | En uso en el 2D |
| `components/QuestionCard.tsx`, `SignatureCard.tsx` | Copias sin montar; en vivo deshabilitan todo (B9) |
| `hooks/useCase.ts` | Sin uso; ya expone `pending` para el estado «enviando» |
| `api/client.ts` → `askCaseManagement` | En uso; con URL base, `Authorization` y `apikey` |

Unificar en un solo par de tarjetas (las de `modules/case-management`) y usarlas en 2D, 3D y la futura pantalla de planificación.

## Criterios de aceptación

- [ ] `?view=cases` muestra las preguntas abiertas además de las firmas (hoy no).
- [x] Una pregunta muestra sus opciones y ningún botón de firma.
- [ ] Responder en vivo muestra «Enviando…», y un error se ve con `role="alert"` y «Reintentar».
- [ ] Firmar en vivo guarda la decisión en `approvals` y la tarjeta desaparece por Realtime.
- [ ] «Corregir» deja editar la propuesta antes de enviarla.
- [x] Ninguna tarjeta muestra nombres de personas: solo roles.
