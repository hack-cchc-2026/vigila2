> **Histórico.** Este archivo se conserva como antecedente. La arquitectura vigente está en [`REMATCH.md`](../../REMATCH.md) y [`ideas/index.md`](../index.md).

# Propuesta: anticipar restricciones en la obra

**Idea para conversar; no es una solución desplegada ni aprobada.** Un sistema de apoyo para detectar a tiempo faltas de materiales, tiempo o cuadrillas que podrían bloquear una partida o frente antes de movilizar recursos. La meta es que el equipo pueda decidir con antecedentes claros y seguir trabajando donde sea posible, sin reemplazar el criterio de terreno.

## Cómo funcionaría

Ante un hito relevante —por ejemplo, una partida próxima— el sistema reúne los registros existentes, calcula brechas y da seguimiento a una sola incidencia. Un **orquestador de obra** presenta una voz y convoca solo a los agentes necesarios; no crea cinco conversaciones ni cinco alertas paralelas.

| Agent | Aporte |
|---|---|
| **Planificación de frentes** | Lee el programa y extrae necesidades y cantidades cuando están disponibles, junto con plazo, cuadrilla y dependencias. Si faltan cantidades, pide aclaración a la oficina técnica (OT); no las inventa. |
| **Disponibilidad de materiales** | Distingue stock, reservas, pedidos, recepciones y disponibilidad neta; muestra evidencia y pide confirmación a bodega. |
| **Impacto en cuadrillas y secuencia** | Identifica qué sectores o actividades sí pueden avanzar, hasta cuándo y qué alternativas calificadas existen. No inventa horas ahorradas. |
| **Seguimiento de compromisos** | Registra responsable y plazo, recuerda o escala atrasos y cierra solo con verificación; una promesa del proveedor no equivale a recepción. |

## Ejemplo de terreno

Para el piso 2 se necesitan **120 planchas el jueves**. Hay **130 en stock**, pero **30 están reservadas**: quedan 100 disponibles y una brecha inicial de 20. Al recibirse 12, la brecha baja a 8. Bodega debe confirmar el saldo a las **15:00**. Si el sector A puede avanzar, no se detiene automáticamente a toda la cuadrilla: se informa qué sigue habilitado y qué falta resolver.

## Límites y experiencia esperada

La autonomía es acotada y activada por eventos: puede leer registros, calcular brechas y recordar compromisos. **No compra, reasigna cuadrillas, modifica el programa oficial ni autoriza faenas.** Resolver una restricción de materiales tampoco autoriza iniciar trabajos: siguen vigentes las aprobaciones y controles habituales de obra.

La experiencia debería sentirse “mágica” porque reutiliza los registros que ya existen, avisa a tiempo, explica de dónde sale cada cifra y permite corregir datos. No debería pedir formularios redundantes ni bombardear al equipo con alertas. Voz, fotos o planillas pueden ser herramientas de entrada cuando aporten; no son agentes adicionales.

## Validación en terreno y medidas

Antes de avanzar, conversar con un capataz: ¿qué incidente real habría cambiado de curso con un aviso oportuno? ¿Con cuánto anticipo habría cambiado la decisión? Probar el flujo con un caso real y corregirlo con el equipo.

Medir **tiempo de anticipación del aviso**, **restricciones resueltas antes de la fecha necesaria** y **horas efectivamente esperadas**. No presentar horas hipotéticamente “ahorradas” como resultado.

## Referencias para explorar

Estas fuentes inspiran la idea; no prueban que el diseño esté validado ni implican integración o aprobación:

- [Obra Continua](obra-continua.html)
- [Libera](libera_presentacion.html)
- [Ejemplo de Vigila2](vigila2-example)
- [Agent autónomo de prevención de errores en obra](Agent%20auto%CC%81nomo%20de%20prevencio%CC%81n%20de%20errores%20en%20obra.pdf)

Como línea futura, podría explorarse el uso de errores históricos para prevenir recurrencias, sujeto a validación con el equipo y los datos disponibles.

## Comentario Dummy
