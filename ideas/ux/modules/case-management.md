# Módulo · Casos (`case-management`, M5)

Coordina el caso: abre preguntas, junta las propuestas y espera la firma. No recalcula inventario ni holgura. Ficha técnica: [`ideas/modules/case-management.md`](../../modules/case-management.md). Código web: `apps/web/src/modules/case-management/`; servidor: `supabase/functions/_shared/modules/case-management/`.

**Entrada en la consola:** «Gestión de casos» (M5) → `?view=cases`. Arriba, «Obra A · planchas del piso 3»: las preguntas abiertas y las firmas pendientes, con respuesta en la misma tarjeta. Abajo, «Semana de Libera» (demo): firmas y confirmación pendientes o hechas, informe del día y trazabilidad; cada pendiente tiene «Revisar en el gemelo». Los dos casos tienen stock distinto y por eso van en bloques separados.

La tarjeta superior del `aside` en `?view=2d` usa el mismo estado (`app/useObraA.ts`): lo respondido o firmado en una vista se ve en la otra. El 2D muestra una cosa a la vez: la pregunta abierta; si no hay, la aprobación sin decidir; si no hay, «Nada que hacer…».

## Regla

`humanAction: "question"` crea una fila en `questions`. Solo `humanAction: "approval"` crea una fila en `approvals` (`orchestration/serve.ts:166-185`). La web respeta lo mismo: una pregunta nunca muestra botones de firma.

## Flujo 1 · Responder una pregunta de la obra

**Tarea:** contestar con un toque lo que el agente no puede deducir.
**Rol:** capataz, bodeguero. WhatsApp envía el aviso de faltante, pero la respuesta a `questions` hoy solo se registra desde la web.
**Entrada:** tarjeta «La obra pregunta» o «Bodega avisa» (si el agente es `inventory`) en «Gestión de casos» o en el 2D.
**Salida:** la tarjeta desaparece y, si corresponde, aparece la propuesta para firmar.
**Decisión humana:** pregunta.
**Gestos:** 1.

| # | Estado | Demo | En vivo |
|---|---|---|---|
| 1 | Pregunta con opciones | `p-demo-1`: «Piso 2», «Piso 3», «Otro» | Filas de `questions` sin respuesta. Las de `notify_shortages` solo traen «Enterado» (`serve.ts:31-37`); las de un evento con `humanAction: "question"`, «Piso 2», «Piso 3», «Otro» (`serve.ts:166-177`). `planning` además inserta las suyas con «Sí, envío la evidencia», «Todavía no» y «Necesito ayuda del jefe de obra» (`planning/constraints.ts:600-606`) |
| 2 | Enviando | instantáneo | «Enviando…» con las opciones deshabilitadas |
| 3 | Respondida | `responderDemo` aplica el resultado | `answer_question` guarda `questions.answer`; Realtime recarga y la tarjeta se va |
| 4 | Error | — | «No se pudo enviar «…»» con `role="alert"` y «Reintentar»; con 409 dice «La pregunta ya no está abierta» y no ofrece reintento |

## Flujo 2 · Firmar una propuesta

**Tarea:** aprobar, corregir o rechazar lo que el agente deja en borrador.
**Rol:** jefe de obra.
**Entrada:** tarjeta «Para firmar · jefe de obra» en «Gestión de casos» o en el 2D.
**Salida:** la decisión queda registrada y la tarjeta vuelve a «Nada que hacer».
**Decisión humana:** aprobación.
**Gestos:** 1.

| Botón | Demo | En vivo |
|---|---|---|
| «Firmar» | `decidirDemo(…, "aprobada")`: piso 3 a amarillo | deshabilitado (B1) |
| «Corregir» | registra «corregida», sin edición (B7) | deshabilitado |

En vivo la tarjeta dice «La firma en vivo todavía no está conectada».
| «Rechazar» | registra «rechazada» | deshabilitado |

Falta en el servidor: un pedido (por ejemplo `decide_approval`) que guarde `approvals.decision` y avise a `planning` con `approval_resolved`. `serve.ts` hoy solo acepta `notify_shortages`, `answer_question` y eventos de `ROUTE`. El grafo (`orchestration/graph.ts:34-36`) ya tiene el `interrupt` de firma, pero la versión servida no lo usa.

## Flujo 3 · Aviso de terreno

Ver [`cross-module-flows.md`](../cross-module-flows.md#flujo-c--aviso-de-terreno-voz-o-foto--caso). Sin interfaz web (B8).

## Componentes

| Pieza | Estado |
|---|---|
| `components/QuestionCard.tsx`, `SignatureCard.tsx` | En uso en `?view=cases` y en el 2D |
| `app/useObraA.ts` | Estado del caso de planchas compartido por ambas vistas |
| `hooks/useCase.ts` | Sin uso |
| `api/client.ts` → `askCaseManagement` | En uso; con URL base, `Authorization` y `apikey` |

## Criterios de aceptación

- [x] `?view=cases` muestra las preguntas abiertas además de las firmas, y lo respondido se ve en el 2D (`tests/navigation.ts`).
- [x] Una pregunta muestra sus opciones y ningún botón de firma.
- [ ] Responder en vivo muestra «Enviando…», y un error se ve con `role="alert"` y «Reintentar» (probado con un Supabase simulado; falta contra el real).
- [ ] Firmar en vivo guarda la decisión en `approvals` y la tarjeta desaparece por Realtime.
- [ ] «Corregir» deja editar la propuesta antes de enviarla.
- [x] Ninguna tarjeta muestra nombres de personas: solo roles.
