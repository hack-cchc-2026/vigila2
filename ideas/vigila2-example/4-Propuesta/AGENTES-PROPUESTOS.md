# Qué agente construir

Seis agentes posibles, todos dentro del Track 02, con su usuario, su momento, de dónde saca la información y cómo se mide. Al final, la recomendación.

> **La recomendación:** A + B como un solo agente —la «restricción de material» como caso estrella—,
> con C como canal de entrada. La lámina 21 de la presentación lo muestra funcionando, de lunes a
> viernes.

---

## 8. Ideas de agentes alineadas al Track 02 (priorizadas)

### ⭐ A. Agente de restricciones (Ejemplo 01)
- **Usuario y momento**: la OT y el jefe de terreno, desde la **reunión semanal** hasta la liberación de cada restricción.
- **Entradas**: acta o planilla del lookahead, o el audio de la reunión. Plan semanal. Directorio de responsables (internos y externos).
- **Qué hace**:
  1. Extrae cada restricción con su **tipo, dueño y fecha requerida**. La fecha se calcula desde el inicio de la actividad menos el plazo de entrega.
  2. **Insiste a los responsables** por mensaje o SMS y **escala** si no hay respuesta.
  3. Pide **evidencia** de la liberación: foto de la guía, respuesta al RDI, permiso.
  4. Mantiene el **PCR** al día.
  5. Antes de la siguiente reunión entrega la lista de **restricciones en riesgo para las próximas 2 semanas**.
- **Métricas**: PCR, PPC, causas de no cumplimiento por materiales o información, días de detención.
- **Evidencia que lo respalda**: la relación entre PCR, PPC y plazo (Lagos & Alarcón).

### ⭐ B. Agente que anticipa faltantes de material (Ejemplo 02)
- **Usuario y momento**: la OT y la bodega, con una revisión diaria cada tarde. El capataz recibe la alerta antes de su jornada.
- **Entradas**: lookahead, cubicaciones (cantidad por actividad), stock de bodega (vales y recepciones), pedidos en camino y plazos de entrega de cada proveedor.
- **Qué hace**:
  1. Compara la **fecha en que se necesita** cada material con la fecha en que estará disponible.
  2. Alerta **con X días de anticipación**.
  3. Responde consultas por voz del tipo "¿tengo cerámica para el piso 8 el jueves?".
  4. Puede crear automáticamente una restricción en el Agente A.
- **Métricas**: causas de no cumplimiento por materiales, detenciones, compras urgentes.
- **Límite**: no emite órdenes de compra ni gestiona pagos (eso es Track 03).

### C. Parte diario por voz (canal de entrada para A y B)
- El capataz envía un audio de 30 a 60 segundos, en español o creole, al cierre del día.
- El agente lo convierte en datos: avance por partida, dotación, interferencias y solicitudes.
- Hace una o dos preguntas solo si falta algo.
- La OT recibe el reporte ya consolidado.
- Sin conexión, el audio queda en cola y se envía después.

### D. Agente de prevención diaria
- Genera la **charla del día** según las tareas planificadas y la matriz de riesgos (DS 44), traducida y en audio.
- Registra la asistencia por foto o QR.
- Antes de iniciar una tarea crítica, verifica que tenga AST y permiso.
- Persigue los hallazgos hasta su cierre, con evidencia.

### E. Agente de calidad y liberaciones
- Lista de verificación de protocolos con fotos.
- **Coordina la visita de la ITO con el despacho de hormigón**.
- Sigue las no conformidades hasta su cierre.

### F. Copiloto de consulta en terreno
- Responde "¿cuál es el plano vigente de la losa 5?" o "¿qué dice la especificación del estuco?" a partir de los documentos vigentes guardados en el teléfono.
- **Límite**: si empieza a **detectar** inconsistencias entre planos, pasa al Track 01.

**Recomendación:** proponer **A + B como un solo agente**, la "restricción de material" como caso estrella, con **C como canal de entrada**. Así se cubren los dos ejemplos del Track, se ancla en una rutina concreta (la reunión semanal y el cierre del día) y se apoya en la evidencia más sólida que encontramos.

---

*Las fuentes de cada cifra, con su enlace, están en `../investigacion_track02_obra_chile.md` §11. Los números de sección son los del documento completo, para que una referencia como §3.2 sirva en los dos lados.*
