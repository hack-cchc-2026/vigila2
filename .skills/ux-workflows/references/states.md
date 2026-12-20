# Estados obligatorios de un flujo

Cada pantalla de un flujo resuelve los estados que le aplican. Modelo sugerido:

```ts
type Phase =
  | { kind: "idle" }
  | { kind: "capturing" }
  | { kind: "sending" }
  | { kind: "processing"; label: string }
  | { kind: "proposal"; result: Result }
  | { kind: "question"; questionId: string }
  | { kind: "approval"; approvalId: string }
  | { kind: "done"; summary: string; undo?: () => void }
  | { kind: "empty" }
  | { kind: "error"; message: string; retry: () => void }
  | { kind: "offline" };
```

| Estado | Qué ve la persona | daisyUI (`dui-`) | Accesibilidad |
|---|---|---|---|
| Inactivo | Una sola acción principal | `dui-btn dui-btn-primary dui-btn-lg` | Botón con texto, no solo un ícono |
| Capturando | Vista previa de la foto, nivel de audio o «Grabando…» y la forma de cancelar | `dui-badge dui-badge-error` (grabando) | `aria-pressed` en el botón para hablar |
| Enviando | Barra de progreso. La captura queda visible | `dui-progress` | `aria-busy="true"` en el contenedor |
| Procesando | Qué hace el agente («Revisando el stock…», «Cruzando con el programa…») | `dui-loading dui-loading-dots` o `dui-skeleton` | `role="status"` |
| Propuesta | Resumen, cifras calculadas por el código, evidencia y lo que falta | `dui-card`, `dui-stat`, `dui-table` | Encabezado con `h2` o `h3` |
| Pregunta | Pregunta concreta con 2 a 4 opciones tocables | `dui-btn` por opción, `dui-join` | Grupo con `role="group"` y su etiqueta |
| Aprobación | Qué se firma, por qué y qué cambia, con «Firmar» y «Rechazar» | `dui-card` + `dui-btn-primary` y `dui-btn-outline` | Foco en el resumen, no en «Firmar» |
| Éxito | Qué cambió y dónde verlo, más «Deshacer» si es reversible | `dui-alert dui-alert-success` | `role="status"` y `aria-live="polite"` |
| Vacío | Por qué está vacío y qué hacer («Nada que firmar. Todo al día.») | Texto con `dui-btn-ghost` opcional | — |
| Error | Qué falló en lenguaje simple, más «Reintentar». La captura se conserva | `dui-alert dui-alert-error` | `role="alert"` |
| Sin conexión | «Sin señal. Se envía al volver.» o «Mostrando demo» | `dui-alert dui-alert-warning` | `role="status"` |

## Tiempos

- Feedback al tocar: menos de 100 ms (estado `:active` o cambio de fase).
- Si la espera supera 1 s, muestra `processing` con un texto. Si supera 10 s, di qué pasa y ofrece cancelar.
- Animaciones de 200 a 300 ms. Respeta `prefers-reduced-motion`.
- «Deshacer» visible por lo menos 5 s.
