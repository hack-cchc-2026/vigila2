> **Histórico.** Este archivo se conserva como antecedente. La arquitectura vigente está en [`REMATCH.md`](../../REMATCH.md) y [`ideas/index.md`](../index.md).

# Vigila2 · Agents y módulos compartidos

**Propuesta para revisión del equipo · 19 de diciembre de 2026.** Complementa el [plan maestro](plan-maestro.md), sin reemplazarlo ni cambiar el [contrato de datos](../supabase/migrations/20261219000000_contrato.sql).

Un **módulo** agrupa una función de la obra, como controlar movimientos de materiales. Un **agente** participa en esa función con una tarea concreta. Por ejemplo, Vigía detecta una salida, WhatsApp recoge la respuesta del capataz y Bodega calcula cómo cambia la disponibilidad. Los tres trabajan sobre el mismo movimiento.

La propuesta es que **cada regla de negocio tenga un responsable y que los demás reutilicen su resultado**. Las diez filas siguientes describen funciones del sistema, no diez servicios, pantallas ni agentes nuevos.

## 1. Quién participa en cada módulo

El responsable coordina la función. Los demás aportan datos, consultan resultados o comunican una decisión. Participar no da permiso para modificar el registro oficial.

| Módulo | Responsable propuesto | Qué comparten los agentes |
|---|---|---|
| 1. Mapa y frentes | Vigía | Vigía muestra zonas y semáforos. Bodega aporta saldos, Restricciones identifica bloqueos, Aviso ubica problemas y Escaneo aporta planos o QR. El Orquestador evalúa qué frentes pueden avanzar. |
| 2. Inventario y reservas | Bodega | Bodega calcula el disponible por material y zona. Vigía lo muestra en el mapa y el Orquestador lo usa para comparar alternativas. |
| 3. Movimientos y recepciones | Bodega | Vigía detecta salidas probables. Escaneo lee guías, vales y QR. Bodega contrasta los movimientos confirmados con lo pedido y recalcula. Restricciones verifica si la entrega resuelve el pendiente. |
| 4. Necesidades y faltantes | Bodega | Escaneo aporta cantidades documentadas y Restricciones aporta actividad y plazo. Bodega calcula cuánto falta y para cuándo. El Orquestador evalúa el impacto. |
| 5. Gantt y restricciones | Restricciones | Restricciones sigue compromisos, fechas y evidencia. Bodega comprueba materiales, Escaneo aporta avances y Aviso comunica problemas. El Orquestador revisa dependencias y holguras. |
| 6. Avisos de terreno | Aviso a tiempo | WhatsApp recibe texto, audio o foto y lo entrega a Aviso. Aviso clasifica el problema y lo deriva al rol adecuado. Restricciones evalúa posibles bloqueos y Vigía muestra la ubicación. |
| 7. Preguntas y confirmaciones | Vigía | Vigía pregunta por el destino del material. WhatsApp transmite la pregunta y recoge la respuesta. Bodega usa la salida confirmada, no la sospecha de la cámara. |
| 8. Comunicaciones y reportes | WhatsApp | Vigía aporta preguntas, Bodega informa faltantes, Restricciones comunica compromisos y Aviso informa casos abiertos. WhatsApp entrega el reporte de las 18:00 y las solicitudes del Orquestador. |
| 9. Propuestas y aprobaciones | Orquestador | Bodega prepara un pedido en borrador y Restricciones aporta plazos. El Orquestador reúne las alternativas. La web o WhatsApp presentan una sola propuesta al jefe de obra. |
| 10. Casos, evidencia y auditoría | Orquestador | Los agentes devuelven resultados con evidencia. El Orquestador los relaciona por caso y registra qué se propuso y por qué. |

## 2. Qué le toca a cada integrante

Cada agente lidera algunos módulos y participa en otros. Los nombres de los módulos son los de la sección 1.

### Vigía · Exequiel
- **Lidera:** Mapa y frentes; Preguntas del acopio.
- **Participa en:** Inventario y reservas; Movimientos y recepciones; Avisos de terreno; Comunicaciones y reportes; Propuestas y aprobaciones; Casos, evidencia y auditoría.

### Bodega · Cristofer
- **Lidera:** Inventario y reservas; Movimientos y recepciones; Necesidades y faltantes.
- **Participa en:** Mapa y frentes; Preguntas del acopio; Gantt y restricciones; Comunicaciones y reportes; Propuestas y aprobaciones; Casos, evidencia y auditoría.

### Restricciones · Mauricio
- **Lidera:** Gantt y restricciones.
- **Participa en:** Mapa y frentes; Movimientos y recepciones; Necesidades y faltantes; Avisos de terreno; Comunicaciones y reportes; Propuestas y aprobaciones; Casos, evidencia y auditoría.

### Escaneo · Mauricio
- **Lidera:** nada; es la fuente de datos de guías, vales, QR, planos y avances.
- **Participa en:** Mapa y frentes; Movimientos y recepciones; Necesidades y faltantes; Gantt y restricciones; Casos, evidencia y auditoría.

### Aviso a tiempo · Matías
- **Lidera:** Avisos de terreno.
- **Participa en:** Mapa y frentes; Gantt y restricciones; Comunicaciones y reportes; Casos, evidencia y auditoría.

### WhatsApp · Matías
- **Lidera:** Comunicaciones y reportes.
- **Participa en:** Avisos de terreno; Preguntas del acopio; Propuestas y aprobaciones; Casos, evidencia y auditoría.

### Orquestador · todo el equipo
- **Lidera:** Propuestas y aprobaciones; Casos, evidencia y auditoría.
- **Participa en:** Mapa y frentes; Inventario y reservas; Necesidades y faltantes; Gantt y restricciones.

Diego lleva la presentación, el guion y la demo. No es dueño de un agente de esta lista.

La función de apoyo [Informe](../supabase/functions/informe/index.ts) responde consultas como «¿cómo vamos?» para la web, voz y WhatsApp. No es otro agente del [contrato de misiones](../supabase/functions/_shared/contrato.ts). WhatsApp comunica la respuesta; Informe consulta los datos.

## 3. Ejemplo compartido: tabiquería del piso 3

Obra A, 15 de diciembre de 2027. Los valores iniciales están en los [datos de demostración](../supabase/seed.sql).

1. **Restricciones** identifica la actividad `4.3.1` y la fecha requerida. La tabla `necesidades` indica 120 planchas de yeso-cartón.
2. **Bodega** encuentra 130 en el acopio A, con 30 reservadas. Hay 100 disponibles y **faltan 20**. Entrega las referencias del inventario y de la actividad.
3. **Vigía** detecta que podría haber salido un pallet. Pregunta al capataz por el destino, desde el mapa o mediante **WhatsApp**. Una imagen por sí sola no cambia el stock.
4. Si el capataz confirma una salida al piso 2, **Bodega** recalcula con la cantidad confirmada. Si solo se conoce el destino, pregunta cuántas planchas salieron. No supone cuántas contiene un pallet.
5. **Restricciones** revisa el plazo. El **Orquestador** compara alternativas y presenta el pedido en borrador junto con una posible reprogramación. El **jefe de obra** aprueba, corrige o rechaza.
6. **Escaneo** lee la guía de entrega. **Bodega** comprueba lo recibido y recalcula el saldo sin contar dos veces el mismo movimiento. **Restricciones** cierra el pendiente solo cuando hay evidencia suficiente.

**Prueba independiente de recepción parcial:** si el faltante inicial es de 20 y se confirma la llegada de 12 sin otras salidas, faltan 8. Si el pallet salió, hay que usar el saldo recalculado.

**Caso paralelo:** si alguien informa que llegó fierro de otro diámetro, WhatsApp entrega el mensaje a Aviso a tiempo. Aviso lo dirige a bodega y al capataz correspondiente. El reporte no equivale a una recepción conforme.

## 4. Qué está conectado y qué falta acordar

Estado del código revisado en `main` (`4d7b276`), no de un despliegue en vivo:

- El [Orquestador](../supabase/functions/orquestador/index.ts) dirige `salida_confirmada` a Bodega y Restricciones, `guia_recibida` y `documento_escaneado` a Bodega, `faltante_previsto` a Restricciones y `whatsapp_recibido` a WhatsApp.
- Las seis funciones de agente (`vigia`, `bodega`, `restricciones`, `aviso`, `escaneo` y `whatsapp`) todavía devuelven respuestas de demo marcadas con `TODO`.
- El plan contempla enviar `pregunta_respondida` a Vigía y `restriccion_creada` a Bodega. Esas rutas todavía no están en el Orquestador. La [web](../apps/web/README.md) permite responder y firmar en la demo; falta conectar esas acciones en vivo.
- Informe calcula faltantes simples con stock menos reservas. Al implementar Bodega, conviene acordar una sola regla de disponibilidad para que el informe y el agente no den cifras distintas.
- Antes de integrar cámara, guía y vale, hay que acordar cómo identificar un mismo movimiento y cómo saber si ya está incluido en el stock. Así se evita descontar dos veces una salida o sumar dos veces una recepción.

**Límite común:** los agentes observan, calculan, preguntan y proponen. Comprar, cambiar el stock oficial, reprogramar, reasignar cuadrillas o liberar una faena requiere autorización humana. Cerrar una restricción de materiales no autoriza el inicio de la faena.
