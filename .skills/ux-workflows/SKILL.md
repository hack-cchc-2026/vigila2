---
name: ux-workflows
description: Diseñar, implementar o revisar un flujo de trabajo en la web de Vigila2 (apps/web). Usar cuando el pedido toca cómo una persona avanza de un paso a otro: capturar (voz, foto, escaneo), responder una pregunta, firmar una aprobación, confirmar stock, o cuando una pantalla tiene estados de carga, error o vacío. Usar también para auditar la UX de una vista.
---

# Flujos de trabajo (UX/UI) en Vigila2

## Cuándo

- Crear o cambiar un flujo de punta a punta en `apps/web/` (aviso, escaneo, pregunta, firma, bodega, cámara, WhatsApp).
- Una pantalla nueva o un cambio de pasos, botones, estados o textos.
- Revisar la UX de una vista antes de la demo.

No sirve para reglas de negocio: las cuentas y las decisiones viven en el servidor (`implement-module`).

## Principio

**Un botón para la persona. Los agentes hacen el resto.** Cada flujo se reduce a:

```text
Entrada → Captura (1 gesto) → Agente trabaja → Propuesta con evidencia → Decisión humana → Cierre visible
```

| Paso | Lo hace | Regla |
|---|---|---|
| Entrada | Persona | Un punto de partida claro: vista, zona, QR, notificación o `?param` |
| Captura | Persona | Un gesto: hablar, foto o tocar. Nada de formularios si el agente puede deducir el dato |
| Agente trabaja | Sistema | Siempre se ve que algo pasa: qué hace el agente y cuánto falta |
| Propuesta | Agente | Resumen + `evidence` + lo que falta. Precargada: la persona corrige, no tipea |
| Decisión | Persona | `question` → una respuesta. `approval` → firmar o rechazar. Comprar, liberar faenas, cambiar stock oficial o reasignar cuadrillas: **solo firma humana** |
| Cierre | Sistema | Confirmación que diga qué cambió y dónde verlo. Volver al punto de partida o al siguiente pendiente |

## Pasos

1. **Escribe el flujo antes del código.** Llena `references/flow-spec.md` (es corto). Si no puedes nombrar la entrada, la salida y la decisión humana, el flujo no está listo.
2. **Cuenta los gestos.** Pon como meta 3 toques o menos desde la entrada hasta la decisión. Cada campo, modal o confirmación extra tiene que justificar por qué existe.
3. **Diseña todos los estados** con `references/states.md`: inactivo, capturando, enviando, procesando, propuesta, pregunta, aprobación, éxito, vacío, error y sin conexión. Un estado sin diseñar es un bug.
4. **Implementa con lo que hay.** Raleway, daisyUI 5 con prefijo `dui-`, tema claro `vigila2` (tokens, nunca hex), iconos `lucide-react` y las reglas de `AGENTS.md` → «Interfaz», `.skills/daisyui-vigila2/SKILL.md` y `.agents/roles/web.md`. La documentación oficial está en el MCP `daisyui-gitmcp`.
5. **Conecta con honestidad.** Si falla la llamada en vivo, dilo («Sin conexión, se muestra la demo»). Nunca reemplaces en silencio datos reales por los de la demo, y no digas «Confirmado» si nada quedó guardado.
6. **Verifica** con la lista de abajo y con `.skills/verify-demo/SKILL.md`.

## Reglas de obra (no negociables)

- **Contexto de terreno:** guantes, sol, ruido, una mano libre y mala señal. Botones principales de 48 px o más, alto contraste y texto de 16 px o más. Nada crítico que dependa del hover.
- **Una acción principal por pantalla:** `dui-btn-primary` grande y abajo, al alcance del pulgar. Las secundarias van como `dui-btn-ghost` o `dui-link`.
- **La firma es deliberada:** muestra qué se firma, por qué (`evidence`) y qué cambia. Rechazar o pedir cambios siempre está disponible. Sin firmas por accidente: nada de doble toque ni de firmar con Enter.
- **Preguntar, no inventar:** si falta un dato, el flujo abre una pregunta concreta con opciones tocables, no un campo libre.
- **Deshacer antes que confirmar:** para lo reversible, actúa y ofrece «Deshacer». Para lo irreversible, confirma con un resumen.
- **Recuperar en el lugar:** un error no reinicia el flujo. Conserva la foto, el audio o la respuesta y ofrece «Reintentar».
- **Cámara:** encuadra material y nunca identifica personas. Difumina a las personas en cualquier vista previa.
- **Textos en español** y en tono directo: verbo + objeto en los botones («Firmar compra», «Reintentar lectura»). Roles de obra, nunca nombres de personas. Identificadores en inglés.
- **Cultura justa:** los avisos describen hechos, no culpables.

## Patrones de implementación

| Necesidad | Patrón |
|---|---|
| Flujo de varios pasos | Máquina de estados explícita (`type Phase = "idle" \| "capturing" \| ...`), un `switch` por fase. Nada de booleanos sueltos (`loading`, `error`, `done` a la vez) |
| Estado compartido entre vistas | Elevarlo a `app/Root.tsx` o a un store con `useSyncExternalStore` (ver `integrations/camera-network/sender-client.ts`) |
| Paso enlazable o recuperable | Reflejarlo en la URL con `history.replaceState`, sin perder los otros parámetros |
| Llamada a una función | Un solo helper por módulo con la URL base y los headers. Errores tipados y mostrados, nunca `.catch(() => undefined)` |
| Overlay o diálogo | `<dialog>` nativo o un solo componente compartido: cierre con Esc, foco atrapado y foco devuelto al cerrar. No usar `dui-modal`, que choca con `.modal` |
| Feedback breve | `dui-alert` en línea, con `role="status"` o `role="alert"`. `aria-live="polite"` para resultados del agente |
| Progreso | `dui-steps` para pasos visibles, `dui-loading` o `dui-skeleton` mientras el agente trabaja, y texto de qué está haciendo |

## Verificación

- [ ] El flujo tiene entrada, salida y decisión humana nombradas (`flow-spec.md`).
- [ ] 3 gestos o menos hasta la decisión, o una razón escrita para hacer más.
- [ ] Están implementados todos los estados de `states.md`: carga, vacío, error con reintento y sin conexión.
- [ ] Ningún fallo en vivo cae en silencio a la demo, y ningún «Confirmado» queda sin guardar.
- [ ] Firmar muestra la evidencia y permite rechazar. Una pregunta no abre una aprobación.
- [ ] Se recorre con teclado (Tab, Enter y Esc) y se lee bien en el tema claro `vigila2`.
- [ ] Funciona en un celular de 360 px de ancho con botones de 48 px o más.
- [ ] `npm --prefix apps/web run build` y `node apps/web/tests/navigation.ts` pasan.

## Referencias

- `references/flow-spec.md`: plantilla para describir un flujo.
- `references/states.md`: estados obligatorios y su patrón en daisyUI.
- `references/audit.md`: brechas de UX detectadas en la web (foto al 20-dic-2026), por prioridad.
- Base: las 10 heurísticas de usabilidad de Nielsen Norman Group, WCAG 2.2 AA y la estructura de flujos de la skill `journey` de ghaida/intent (CC0).
