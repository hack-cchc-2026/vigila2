# Vista · Mapa 2D · Obra (`?view=2d`)

Obra A · Edificio Mirador Los Aromos, corte 15-dic-2027. Código: `apps/web/src/app/SiteView.tsx`, datos y demo en `apps/web/src/shared/site-data.ts`.

## Flujo: faltante de planchas del piso 3

**Tarea:** saber si la tabiquería del piso 3 tiene material y decidir qué hacer con el faltante.
**Rol:** jefe de obra (firma) y capataz (responde la pregunta).
**Entrada:** sidebar → «Mapa 2D», URL sin `view`, o `?step=1..4` para saltar a un momento.
**Salida en demo:** el panel vuelve a «Nada que hacer. Los agentes avisan si algo cambia.» y «Qué pasó» registra la decisión.
**Decisión humana:** indicar el destino del pallet y, si se desvió, decidir sobre el pedido en borrador de 40 planchas.
**Gestos hasta la decisión:** los dos primeros toques avanzan el reloj de la demo. El tercero responde y, si hay una propuesta, el cuarto decide. En vivo basta un toque para reconocer el aviso; la firma está deshabilitada.

```mermaid
flowchart TD
  A[Abrir Mapa 2D] --> B["▶ 8:05 · Bodega cruza stock"]
  B --> C[Piso 3 y Acopio A en amarillo<br/>130 − 30 = 100 · faltan 20]
  C --> D["▶ 11:00 · Conteo del Acopio A"]
  D --> E{"La obra pregunta:<br/>¿a dónde fue el pallet?"}
  E -- Piso 3 --> F[Acopio A amarillo · sin firma]
  E -- "Piso 2 u Otro" --> G[Piso 3 y Acopio A en rojo<br/>propuesta: pedido de 40 planchas]
  G --> H{Para firmar · jefe de obra}
  H -- Firmar --> I[Piso 3 vuelve a amarillo]
  H -- "Corregir / Rechazar" --> J[Se registra la decisión · piso 3 sigue rojo]
  F & I & J --> K[Nada que hacer]
```

### Pasos

| # | Pantalla o estado | Por qué existe | Qué hace avanzar | Rama o recuperación |
|---|---|---|---|---|
| 0 | Inicio · todo verde, «Sin novedades.» | Punto de partida de la demo | «8:05 · Bodega cruza stock con la necesidad del piso 3» (`dui-btn-primary` con ícono ▶, cabecera) | «Reiniciar demo» (↺) vuelve aquí |
| 1 | Faltante · piso 3 y Acopio A amarillos, tarjeta de stock: 130 stock · 30 reservadas · **100 disponible** (rojo) · 120 necesita piso 3 | `planning` dice lo que se necesita; `inventory` cuenta lo utilizable | «11:00 · El conteo del Acopio A muestra un pallet menos» | — |
| 2 | Pregunta · «La obra pregunta» con «Piso 2», «Piso 3», «Otro» | Una salida no programada: se pregunta, no se inventa | Un toque en una opción | En vivo, «Enviando…» y, si falla, «Reintentar» |
| 3a | Respuesta «Piso 3» · Acopio A amarillo, sin propuesta | El pallet fue al destino correcto | — | Termina en «Nada que hacer» |
| 3b | Respuesta «Piso 2» u «Otro» · piso 3 y Acopio A rojos; tarjeta «Para firmar · jefe de obra» con la propuesta | El pallet se desvió: el faltante crece a 40 | «Firmar», «Corregir» o «Rechazar» | En vivo los tres están deshabilitados (B1) |
| 4 | Decisión · «Firmó. Pedido enviado a compras; piso 3 vuelve a amarillo.» o «Decisión: corregida/rechazada.» | Cierre visible en «Qué pasó» | — | «Corregir» no abre edición (B7) |

Tras responder, el stock baja 20 (130 → 110, disponible 80) en las tres opciones (`site-data.ts:136-138`).

### Datos

- Lee (vivo): `zones`, `questions` (`answer is null`), `approvals` (`decision is null`), `inventory`, con Realtime sobre todo el esquema `public` (`site-data.ts:182-236`).
- Pregunta en vivo: el aviso de faltante (`notify_shortages`) solo ofrece «Enterado». Las opciones de destino aparecen en la demo y en preguntas de otros eventos (`orchestration/serve.ts:31-37,166-177`). La misma tarjeta muestra las preguntas de evidencia de `planning`: «Sí, envío la evidencia», «Todavía no», «Necesito ayuda del jefe de obra» (`planning/constraints.ts:600-606`).
- Escribe (vivo): `case-management` `answer_question` → `questions.answer` (`orchestration/serve.ts:114-120`). Al abrir y cada 60 s, `notify_shortages` crea preguntas de faltante y puede avisar por WhatsApp (`SiteView.tsx:29-36`).
- Escribe (demo): nada; todo en memoria (`responderDemo`, `decidirDemo`).
- Evidencia que se muestra: la cuenta del stock (código, no modelo) y la bitácora «Qué pasó» (solo demo; en vivo queda vacía).

### Estados

| Estado | Hoy |
|---|---|
| Inactivo | «Nada que hacer…» con `CircleCheck` |
| Procesando | No hay: la respuesta en vivo no muestra que algo pasa |
| Pregunta | Tarjeta con opciones tocables (`QuestionCard`, también en `?view=cases`) |
| Aprobación | Tarjeta con resumen y tres botones (`SignatureCard`, también en `?view=cases`) |
| Éxito | Línea en «Qué pasó» (demo) |
| Vacío | «Sin novedades.» |
| Error / sin conexión | No hay: mientras la carga en vivo no llega se ve la demo con la insignia «en vivo»; si Supabase devuelve error, el mapa queda con listas vacías sin aviso (B2) |

### Variaciones

- **Ancho:** las columnas se adaptan al ancho que deja el sidebar (`app/styles.css`).
- **Demo:** insignia «demo» (`dui-badge-warning`), botón ▶ y ↺. El estado se comparte con «Gestión de casos» y se conserva al cambiar de vista; recargar vuelve al paso inicial de la URL (B6).
- **En vivo:** insignia «en vivo» (`dui-badge-success`), sin ▶; las tarjetas salen de la base.

### Criterios de aceptación

- [x] `?step=1` muestra 100 disponibles, 120 necesarias y el disponible en rojo.
- [x] `?step=2` muestra la pregunta con «Piso 2», «Piso 3» y «Otro», y ninguna tarjeta de firma.
- [x] Responder «Piso 3» no crea una aprobación; «Piso 2» u «Otro» crea una sola.
- [x] «Firmar» deja el piso 3 en amarillo; «Corregir» y «Rechazar» lo dejan en rojo. En todos los casos la tarjeta vuelve a «Nada que hacer».
- [x] `?step=4` llega con la aprobación firmada.
- [ ] En vivo, un error al responder se muestra con `role="alert"` y «Reintentar», y la opción elegida se conserva (probado en Casos con un Supabase simulado; falta contra el real).
- [ ] En vivo, firmar guarda la decisión en `approvals` y la tarjeta desaparece por Realtime (pendiente, B1).

Comprobado el 20-dic-2026 en el navegador (preguntas, aprobaciones y cierre) y con `demoHasta`, `responderDemo` y `decidirDemo` ejecutados en Node: las tres respuestas y las tres decisiones dan lo descrito arriba.
