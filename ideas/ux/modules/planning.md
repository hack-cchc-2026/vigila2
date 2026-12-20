# Módulo · Planificación (`planning`, M3)

Planificación registra, recuerda e insiste; **no libera faenas**. Ficha técnica y pedidos: [`ideas/modules/planning.md`](../../modules/planning.md). Código web: `apps/web/src/modules/planning/`.

## Estado en la web

| Pieza | Qué es | Uso |
|---|---|---|
| `PlanningView.tsx` | Restricciones por estado, pines del paso, paros y PPC (demo) | `?view=planning` |
| `components/RestrictionsPanel.tsx` | `dui-stats` con «restricciones liberadas» y una barra de avance | montado en `PlanningView` |
| `hooks/useSlack.ts` → `slackOf` | Devuelve los conteos de restricciones de la historia de Libera por paso (no calcula holgura) | usado en `PlanningView` |
| `api/client.ts` → `askPlanning` | POST a `functions/v1/planning` | no se llama; además no envía `Authorization` ni `apikey` |

La pantalla es de solo lectura: no muestra Gantt, lookahead, dependencias ni holguras, y lo dice. Lo que la persona ve hoy de planificación sale de la historia de Libera, no del agente: pines «Restricciones en el mapa» y la firma «liberar la restricción del cemento» en el [3D](../views/map-3d.md), y los KPIs y el gráfico de restricciones en el [dashboard](../views/dashboard.md).

**Entrada en la consola:** sidebar → «Planificación» (M3). El flujo de liberación de abajo sigue sin construir (B4).

## Flujo propuesto: liberar una restricción

Se documenta para construirlo. Parte de pedidos que el agente ya atiende, pero faltan piezas para cerrarlo (ver «Dependencias para construirlo»).

**Tarea:** revisar las restricciones en riesgo de las próximas dos semanas y llevar a firma las que ya se pueden liberar.
**Rol:** oficina técnica (revisa), jefe de obra (firma).
**Entrada:** consola → Planificación, o un pendiente «restricción lista para liberar».
**Salida:** la restricción queda liberada y sale de la planilla (`list_at_risk` excluye las liberadas); un aviso dice qué se liberó y vuelve a la lista.
**Decisión humana:** aprobación (liberar). Si falta evidencia o plazo, una pregunta.
**Gestos hasta la decisión:** 3 con evidencia suficiente (elegir restricción, «Proponer liberación», «Firmar liberación»). Si falta un dato, hay que responder antes de firmar.

```mermaid
flowchart TD
  A[Consola → Planificación] --> B["list_at_risk · planilla 2 semanas"]
  B --> C[Elegir restricción]
  C -->|Proponer liberación| D{"release_constraint<br/>¿hay evidencia?"}
  D -- No --> E["Pregunta: falta guía, avance o plazo"]
  E --> F[Responder con un toque] --> D
  D -- Sí --> G[Propuesta de liberación con evidencia]
  G --> H{Firma · jefe de obra}
  H -- Firmar --> I["approval_resolved → constraint_released"]
  H -- Rechazar --> J[Sigue abierta · se registra]
  I & J --> B
```

### Pasos

| # | Estado | Por qué existe | Qué hace avanzar | Rama o recuperación |
|---|---|---|---|---|
| 1 | Planilla (`list_at_risk`) | Revisar riesgos de las próximas 2 semanas | Tocar una restricción | Vacío: «Nada en riesgo en dos semanas» |
| 2 | Detalle | Responsable (rol), fecha requerida, impacto en la holgura, evidencia | «Proponer liberación» | — |
| 3 | Pregunta | Falta un dato: se pregunta, no se inventa | Opción tocable | Error → reintentar sin perder la elección |
| 4 | Propuesta + firma | El jefe de obra revisa la evidencia y el alcance | «Firmar liberación» / «Rechazar» | Si falla el envío, verificar la decisión guardada antes de reintentar |
| 5 | Cierre | Qué cambió y dónde verlo | — | Vuelve a la planilla |

### Datos

- Lee: `constraints`; pedidos `list_at_risk`, `release_constraint`. `list_at_risk` no trae la evidencia de cada fila: el detalle necesita otra lectura de `constraints` o un pedido nuevo.
- Debe escribir: `approvals` (la propuesta, vía `case-management`; hoy `release_constraint` devuelve `humanAction: "approval"` pero no crea la fila). Al firmar, `approval_resolved` lee la decisión **en la base** y libera solo esas restricciones; `events` recibe `constraint_released`.
- Evidencia: guías, vales, avance de la predecesora (`delivery_note_received`, `progress_reported`, `record_evidence`).

### Dependencias para construirlo

1. Helper con URL base, `Authorization` y `apikey` (igual que `askCaseManagement`).
2. Pedido de decisión de aprobación en `case-management` (B1), que luego avise a `planning` con `approval_resolved`.
3. Componentes compartidos de pregunta y firma (`QuestionCard`, `SignatureCard`).
4. Un pedido en `case-management` que convierta la propuesta en una fila de `approvals`: hoy solo la inserta al rutear eventos de `ROUTE`, y `release_constraint` no es uno (`orchestration/serve.ts:179-185`). Mientras falte la fila, la restricción queda marcada como «propuesta pendiente» hasta que la marca vence.
5. Que responder la pregunta vuelva a evaluar la restricción: `answer_question` solo guarda la respuesta (`serve.ts:114-120`), así que la flecha «Responder con un toque → release_constraint» del diagrama no existe hoy.

### Criterios de aceptación

- [x] La pantalla muestra solo roles, nunca nombres.
- [ ] Sin evidencia, el flujo abre una pregunta y no una aprobación.
- [ ] Liberar solo ocurre después de una firma guardada en `approvals`.
- [ ] La holgura y los conteos vienen del agente o del código, no del modelo (hoy conteos de la demo; no se muestra holgura).
