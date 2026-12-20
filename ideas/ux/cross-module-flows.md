# Flujos que cruzan módulos

Recorridos de punta a punta: quién empieza, qué agentes intervienen, dónde decide una persona y qué queda guardado.

## Flujo A · Faltante de planchas, piso 3 (Obra A)

**Tarea:** que la tabiquería del piso 3 no se detenga por material.
**Roles:** capataz (responde), jefe de obra (firma).
**Entrada:** automática (pronóstico de faltantes) o el botón ▶ de la demo en `?view=2d`.
**Salida:** en la demo, firmar registra el envío simulado a compras y el piso 3 vuelve a amarillo. En vivo, «Enterado» registra la respuesta al aviso.
**Decisiones humanas:** en la demo, indicar el destino del pallet y, si se desvió, decidir sobre el pedido de 40 planchas.

```mermaid
sequenceDiagram
  participant UI as Mapa 2D
  participant CM as Casos
  actor CA as Capataz
  actor JO as Jefe de obra
  alt Demo de planchas
    UI->>CA: Se necesitan 120 y hay 100 disponibles
    UI->>CA: Falta un pallet. ¿A dónde fue?
    CA-->>UI: Elegir destino
    opt Piso 2 u Otro
      UI->>JO: Propuesta de pedido de 40 planchas
      JO-->>UI: Firmar, corregir o rechazar
    end
  else Aviso en vivo
    UI->>CM: notify_shortages
    CM->>CA: Aviso de faltante en la web
    CA-->>UI: Enterado
    UI->>CM: answer_question
    CM-->>UI: Respuesta guardada o error
  end
```

| Tramo | Demo (`?view=2d`) | En vivo |
|---|---|---|
| Faltante | ▶ paso 1 | `notify_shortages` al abrir el 2D y cada 60 s (`SiteView.tsx:29-36`) |
| Pregunta | ▶ paso 2 · «Piso 2», «Piso 3», «Otro» | `publishShortageAlerts` crea la fila en `questions` con una sola opción, «Enterado», y puede avisar por WhatsApp (`orchestration/serve.ts:31-37,85-112`). No pregunta el destino del pallet |
| Respuesta | `responderDemo` | `answer_question` guarda la respuesta (`serve.ts:114-120`) |
| Propuesta | `responderDemo` crea la aprobación si no fue «Piso 3» | **No ocurre**: responder no dispara una nueva evaluación |
| Firma | `decidirDemo` | **Falta** (B1) |
| Aviso a planning | — | **Falta** (`approval_resolved` existe en `planning`, nadie lo envía desde la web) |

Detalle de pantallas: [`views/map-2d.md`](views/map-2d.md).

## Flujo B · Cemento de la losa P4 (Libera)

**Tarea:** hormigonar el jueves sin paro aunque falten sacos.
**Roles:** bodeguero (confirma la salida), jefe de obra (firma tres veces).
**Entrada:** `?view=3d`; el dashboard, los tres módulos y «Modo Dios» muestran el mismo paso.
**Salida esperada al completar la secuencia:** paso 9 «Hormigonado»; el indicador «por firmar» del dashboard queda en 0.
**Decisiones humanas:** confirmar la salida (paso 5 o 6) y firmar en los pasos 2, 7 y 8.

```mermaid
flowchart LR
  R[2 Reunión<br/>planning dibuja restricciones] -->|firma| G[4 Guía<br/>inventory +40]
  G --> C[5-6 Consumo y conteo<br/>inventory observa −15]
  C -->|bodeguero confirma| D[7 Decide<br/>OC de 40 en borrador]
  D -->|firma| E[8 Despacho<br/>propone liberar]
  E -->|firma| H[9 Hormigonado]
```

Todo en memoria (`Root`). El estado de Bodega lo calcula `estadoBodega` con la regla real de reservas (`asignar`). Detalle: [`views/map-3d.md`](views/map-3d.md), [`modules/inventory.md`](modules/inventory.md).
La [simulación local de Bodega](modules/inventory.md#flujo-3--simulación-local-de-bodega) es independiente. Con reserva cero y salida de 15, pide los 35 sacos que faltan para llegar a 80. En la historia de Libera, la orden de compra ya está fijada en 40.

## Flujo C · Aviso de terreno (voz o foto → caso)

**Tarea:** avisar un error, duda o riesgo con un gesto, sin culpables.
**Rol:** capataz o cualquier persona en obra.
**Entrada:** ninguna que cree un caso. WhatsApp responde fotos y avisos con textos fijos del propio canal y no emite `field_report_received` (`supabase/functions/_shared/integrations/whatsapp/handler.ts`). En la web no hay botón (B8).
**Salida (propuesta):** el aviso queda como caso y llega al rol que corresponde.
**Decisión humana:** ninguna para avisar; la que pida el caso después.

```mermaid
flowchart LR
  P[Persona en obra] -->|nota de voz o foto| WA[whatsapp]
  WA -.falta: field_report_received.-> CM[case-management]
  CM --> FR[field-reports]
  FR -->|"rol: bodega, capataz"| CM
  CM -.falta en la web.-> UI[Tarjeta del caso]
```

Todo el tramo es propuesto. Además, `field-reports` responde una frase fija de demo (`field-reports/receive.ts`). Para la web, el flujo mínimo es: «Avisar» (`dui-btn-primary`) → foto o voz → propuesta precargada (zona, qué pasó) → «Enviar aviso» → «Aviso enviado a Bodega y capataz». La foto encuadra material, nunca personas.

## Criterios de aceptación

- [x] Flujo A en demo: 100 utilizables, faltan 20; tras «Piso 2», una sola aprobación; tras «Firmar», piso 3 en amarillo.
- [ ] Flujo A en vivo: «Enterado» guarda la respuesta y deja las aprobaciones sin cambios. Un error debe mostrarse y permitir reintentar (probado con un Supabase simulado; falta contra el real).
- [ ] Flujo B: no se llega al paso 9 sin las tres firmas y la confirmación del conteo (se cumple con chips, teclado, selector y Modo Dios; la URL directa todavía lo permite, B10).
- [ ] Flujo C: un aviso nunca identifica personas y describe hechos.
