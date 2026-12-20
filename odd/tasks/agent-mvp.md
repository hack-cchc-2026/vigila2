objective: Implementación MVP de Vigila2 con agentes reales sobre una obra simulada.
task: task/case-management-agent-mvp
base: 89de69d
mode: ask-on-risk
verification: offline Deno/Node

## Specs

### S1

## 1. Contexto del proyecto

Estamos participando en Hack CChC 2026, Track 02:
«Agentes para la obra».

La entrega es el domingo 20 de diciembre de 2026 antes de las 14:00.
El congelamiento previsto del código es a las 12:00.

Estamos evolucionando Vigila2 desde un dashboard de construcción
con funcionalidades simuladas hacia un sistema multiagente real
que opera sobre un gemelo digital de una obra.

Nuestra propuesta de valor es:

Vigila2 es un equipo de agentes autónomos que trabaja sobre un
gemelo digital de una obra, anticipando problemas de abastecimiento
y planificación, coordinándose entre sí y proponiendo soluciones
antes de que los problemas lleguen a terreno.

### S2

## 2. Principio fundamental

SIMULAMOS LA OBRA, NO LA INTELIGENCIA DE LOS AGENTES.

Podemos simular:
- Avance del tiempo.
- Movimientos de materiales.
- Recepciones parciales.
- Retrasos de proveedores.
- Cambios en la planificación.
- Incidentes de obra.
- Observaciones provenientes de sensores o cámaras.
- Restricciones y acontecimientos externos.

NO debemos simular:
- Decisiones de los agentes.
- Selección de herramientas.
- Comunicación entre agentes.
- Consultas a los datos del escenario.
- Generación de propuestas.
- Interpretación de consecuencias.
- Respuestas del modelo durante la demo real.

No queremos conversaciones precargadas ni secuencias de decisiones
escritas de antemano.

Las pruebas automatizadas pueden utilizar dobles de prueba, pero
la demostración de autonomía debe utilizar modelos reales.

Si el modelo falla, la interfaz debe informar el problema.
Nunca sustituir silenciosamente la inteligencia por una simulación.

### S3

## 3. Agentes principales

Concentraremos el MVP en tres agentes.

### A. Inventario (inventory)

Objetivo:
Garantizar la disponibilidad de materiales para las actividades
planificadas y anticipar problemas de abastecimiento.

Capacidades:
- Consultar stock.
- Consultar reservas.
- Consultar movimientos.
- Analizar requerimientos.
- Identificar faltantes.
- Investigar posibles alternativas.
- Preparar propuestas de abastecimiento.
- Solicitar información faltante.

Las matemáticas y validaciones pertenecen al código determinista,
no al modelo.

### B. Planificación (planning)

Objetivo:
Anticipar retrasos, restricciones y riesgos de incumplimiento
del cronograma.

Capacidades:
- Consultar Gantt.
- Consultar lookahead.
- Identificar actividades próximas.
- Evaluar restricciones.
- Consultar dependencias y predecesoras.
- Evaluar holguras.
- Analizar impacto de faltantes.
- Proponer alternativas de planificación.

No puede liberar faenas ni reasignar cuadrillas sin autorización.

### C. Gestión de casos (case-management)

Es el coordinador inteligente del sistema.

Objetivo:
Investigar acontecimientos de obra, coordinar especialistas
y presentar una propuesta consolidada al responsable humano.

Capacidades:
- Interpretar eventos.
- Crear y mantener casos.
- Decidir a qué agente consultar.
- Delegar misiones.
- Interpretar resultados.
- Solicitar consultas adicionales.
- Detectar información insuficiente.
- Cruzar evidencia entre agentes.
- Generar una propuesta consolidada.
- Solicitar autorización humana.
- Retomar casos pendientes.
- Mantener trazabilidad.

Queremos una arquitectura multiagente jerárquica con autonomía
acotada, no tres chatbots independientes.

El coordinador debe poder decidir dinámicamente el siguiente paso.
No eliminar las reglas deterministas que protegen invariantes
del negocio.

### S4

## 4. Arquitectura conceptual

              MODO DIOS
                  |
          Eventos simulados
                  |
        Estado compartido de obra
                  |
          Gestión de casos
              /       \
        Inventario   Planificación
              \       /
          Herramientas reales
                  |
           Datos y evidencia
                  |
          Decisión humana

Los agentes trabajan sobre el mismo estado del escenario.

Cada agente debe disponer de:
- Objetivo.
- Instrucciones.
- Herramientas.
- Contexto.
- Memoria por caso.
- Límites de ejecución.
- Criterios de finalización.
- Evidencia de sus acciones.

Los agentes deben activarse principalmente mediante eventos
relevantes, evitando llamadas permanentes al modelo.

### S5

## 5. Las tres pantallas del MVP

Queremos tres vistas independientes y sincronizadas, que puedan
abrirse simultáneamente en distintos monitores.

### Pantalla 1 — Modo Dios

Panel de control del entorno simulado.

Permitir:
- Iniciar y reiniciar escenarios.
- Pausar y avanzar el tiempo.
- Modificar inventario del escenario.
- Simular consumo de materiales.
- Simular entregas parciales.
- Simular retrasos de proveedores.
- Generar restricciones.
- Modificar avances de actividades.
- Simular observaciones de sensores.
- Combinar eventos.

El usuario controla las condiciones del mundo, no las decisiones
de los agentes.

El escenario debe estar aislado de los datos oficiales.

### Pantalla 2 — Gemelo digital

Reutilizar y evolucionar la visualización 3D existente.

Dirigida al jefe de obra.

Mostrar:
- Estado de las zonas.
- Inventario.
- Avance de actividades.
- Restricciones.
- Riesgos.
- Alertas.
- Casos activos.
- Propuestas generadas por los agentes.
- Solicitudes de información.
- Aprobaciones humanas.

Debe mantener una experiencia simple y orientada a la toma
de decisiones.

### Pantalla 3 — Centro de operaciones de agentes

Pantalla dedicada a observar el funcionamiento real del sistema.

Mostrar:
- Los tres agentes y su estado actual.
- Representación visual de sus comunicaciones.
- Misiones enviadas y recibidas.
- Herramientas ejecutadas.
- Resultados obtenidos.
- Evidencias.
- Cronología de cada caso.
- Propuestas.
- Errores.
- Latencia.
- Tokens consumidos.
- Costo estimado por caso.

La comunicación debe visualizarse mientras ocurre.

No mostrar cadenas privadas de razonamiento del modelo.
Mostrar mensajes efectivos, acciones, resultados y justificaciones
breves respaldadas por evidencia.

Las tres pantallas consumen el mismo estado de backend.
Abrir más pantallas no debe generar nuevas ejecuciones de IA.

### S6

## 6. Proveedor de inteligencia artificial

Disponemos de aproximadamente USD 50 en créditos de OpenAI
para desarrollo, pruebas y demostración.

Queremos minimizar el consumo sin sustituir la IA por simulaciones.

El candidato inicial es GPT-6 Luna, sujeto a comprobar disponibilidad,
compatibilidad y precios actuales mediante documentación oficial.

La última consulta documental indicó:
- USD 0,10 por millón de tokens de entrada.
- USD 0,50 por millón de tokens de salida.

Son valores de referencia, no consumo medido.

Utilizar inicialmente un modelo económico para los tres agentes.
Permitir configuración independiente por agente y utilizar un
modelo superior solamente si las pruebas lo justifican.

IMPORTANTE:
El repositorio actualmente prescribe Claude mediante
supabase/functions/_shared/infrastructure/model.ts.

Existe una contradicción entre esa convención y nuestra intención
de incorporar OpenAI. Identifícala y resuélvela conmigo antes de
modificar la infraestructura compartida o cambiar de proveedor.

Evaluar una abstracción de proveedores que permita conservar
Claude y agregar OpenAI sin romper los módulos existentes.

No solicitar claves por chat ni incorporarlas al repositorio.

Implementar controles de consumo:
- Máximo de iteraciones por agente.
- Máximo de llamadas por caso.
- Límites de tokens.
- Tiempo máximo de ejecución.
- Detección de ciclos repetitivos.
- Registro de consumo.
- Presupuesto por escenario.
- Corte automático del gasto configurado.

Queremos comenzar con una prueba de concepto de bajo costo,
idealmente inferior a USD 2.

No ejecutar llamadas pagadas ni utilizar credenciales sin
autorización explícita para esa operación.

### S7

## 7. Estado técnico encontrado anteriormente

Verifica nuevamente estos hallazgos antes de implementar,
porque el equipo continúa trabajando.

### Infraestructura existente

supabase/functions/_shared/infrastructure/model.ts

Actualmente proporciona:
- extraer()
- redactar()
- conHerramientas()
- herramienta()
- hayLLM()

Existe infraestructura para interacción con Claude.

### Contrato compartido

supabase/functions/_shared/contracts/mission.ts

Contiene:
- Mission.
- Result.
- EventType.
- HumanAction.
- AGENT_ROUTE.

Reutilizar estos contratos cuando sea posible.

Los cambios de contrato requieren coordinación y deben respetar
las instrucciones del repositorio.

### Inventario

Revisar:
- inventory/ai/tools.ts
- inventory/ai/instructions.ts
- inventory/application/resolve.ts
- inventory/domain/shortages.ts
- inventory/simulation/engine.ts

Hallazgos:
- Existen herramientas query_stock y forecast_shortages.
- La misión query puede recurrir al modelo.
- Actualmente se exige seleccionar una sola herramienta.
- La simulación existente utiliza misiones deterministas.
- Hay lógica de negocio aprovechable.
- Revisar inconsistencias entre nombres de herramientas
e instrucciones del agente.

### Planificación

Revisar:
- planning/constraints.ts
- planning/rules.ts
- planning/gantt.ts
- planning/repository.ts
- planning/memory.ts
- planning/simulation/

Existe lógica de restricciones, fechas, holguras, Gantt,
dependencias y evidencia.

Existe un simulador de 52 semanas con repositorio en memoria.

Queremos reutilizar estas capacidades como herramientas del agente.

### Gestión de casos

Revisar:
- case-management/orchestration/serve.ts
- case-management/orchestration/router.ts
- case-management/orchestration/graph.ts
- supabase/functions/case-management/index.ts

Hallazgos:
- El enrutamiento actual utiliza una tabla predefinida.
- La función servida utiliza serveCaseManagement.
- Existe un grafo experimental con LangGraph.
- El grafo no equivale automáticamente al flujo servido.
- audit_log registra resultados, pero no toda la comunicación.
- Responder una pregunta no reanuda por sí solo la investigación.
- Existen eventos definidos que no tienen ruta asignada.

### Frontend

Revisar:
- apps/web/src/app/SiteView.tsx
- apps/web/src/shared/site-data.ts
- apps/web/src/modules/inventory/SimulationPanel.tsx
- apps/web/src/modules/inventory/simulation.ts
- Visualización 3D existente.

Hallazgos:
- Existen simulaciones parcialmente independientes.
- Algunas decisiones humanas están deshabilitadas en modo vivo.
- Se han encontrado inconsistencias entre datos simulados
e información operativa.

Verificar nuevamente antes de corregir.

### S8

## 8. Primera prueba de concepto

Obra A — Edificio Mirador Los Aromos.
Actividad 4.3.1 — Tabiquería piso 3.

Datos iniciales:
- Necesidad: 120 planchas.
- Stock: 130 planchas.
- Reservadas: 30 planchas.
- Utilizables: 100 planchas.
- Faltante: 20 planchas.

Objetivo:
Ante un acontecimiento relevante, Gestión de casos debe investigar
el problema, consultar a los especialistas que considere necesarios
y generar una propuesta basada en información real del escenario.

La secuencia exacta de consultas no debe estar preprogramada.

Después probar variaciones:

1. Stock suficiente.
2. Stock insuficiente.
3. Datos incompletos.
4. Recepción parcial de 12 planchas autorizada.
5. Retraso de proveedor.
6. Cambio en la planificación.

La recepción autorizada de 12 planchas debe dejar un faltante
de 8 en ausencia de otros movimientos.

Reprocesar la misma recepción no debe duplicar el stock.

Una observación simulada de cámara no modifica por sí sola
el stock oficial.

Registrar y visualizar las llamadas reales a herramientas
y los intercambios entre agentes.

### S9

## 9. Restricciones no negociables

- La IA no realiza cálculos oficiales.
- No inventar información faltante.
- Toda propuesta debe tener evidencia.
- Las preguntas no son aprobaciones.
- Ningún agente compra automáticamente.
- Ningún agente modifica stock oficial sin autorización.
- Ningún agente libera faenas sin firma humana.
- No identificar personas mediante cámaras.
- No mezclar datos oficiales con escenarios simulados.
- No enviar mensajes reales de WhatsApp desde el simulador.
- No utilizar respuestas falsas como respaldo silencioso.
- No exponer credenciales.
- No romper el trabajo de otros integrantes.

### S10

## 10. Alcance que dejamos fuera del camino crítico

Por ahora no priorizar:
- Visión artificial real.
- Nuevas integraciones de cámaras.
- Extracción documental avanzada.
- Nuevas integraciones externas.
- Nuevos agentes especializados.
- Rediseños completos del gemelo digital.

Cámara, WhatsApp y documentos son canales de entrada.
No necesitamos eliminarlos del proyecto.

Durante la demo podemos representar acontecimientos que
provendrían de cámaras, indicando que la entrada es simulada.

### S11

## 11. Orden de trabajo propuesto

Fase 0 — Diagnóstico actualizado y decisiones de arquitectura.

Fase 1 — Prueba del proveedor de IA y ejecución de herramientas.

Fase 2 — Contratos de comunicación, contexto y trazabilidad.

Fase 3 — Estado compartido del escenario simulado.

Fase 4 — Agentes de Inventario y Planificación.

Fase 5 — Coordinador autónomo de Gestión de casos.

Fase 6 — Panel de observabilidad y comunicación.

Fase 7 — Modo Dios.

Fase 8 — Sincronización del gemelo digital.

Fase 9 — Pruebas integrales, control de costos y demo.

Estas fases son una orientación. Prioriza una entrega vertical
funcional lo antes posible y evita construir infraestructura
innecesaria.

### S12

## 12. Instrucciones para comenzar

Quiero comenzar a implementar este MVP en esta sesión.

Antes de escribir código:

1. Recupera el contexto persistido.
2. Comprueba el estado actual de Git y los cambios del equipo.
3. Revisa la arquitectura y las capacidades existentes.
4. Identifica bloqueos técnicos y decisiones pendientes.
5. Define qué reutilizar y qué modificar.
6. Propón una arquitectura mínima y un plan de implementación
   priorizado según el tiempo disponible.
7. Resuelve conmigo las decisiones que realmente requieran
   aprobación, especialmente proveedor y alcance compartido.
8. Comienza por la primera entrega funcional una vez resueltas.

No trabajes directamente en main ni sobre una rama de otra tarea.
Utiliza una rama de trabajo adecuada.

No publiques, despliegues, ejecutes migraciones remotas ni
realices operaciones externas sin mi autorización.

Mantén trazabilidad del progreso, pruebas y decisiones técnicas.

Prefiero una solución funcional, demostrable y mantenible
antes que una arquitectura excesivamente compleja.

El objetivo final es poder entregar el Modo Dios al jurado,
permitirle provocar un incidente no predefinido y observar cómo
los agentes reales investigan, se comunican y proponen una solución.
Estado en el que te dejo el proyecto
Elemento    Estado
Memoria Engram    ✅ Guardada
Resumen de sesión    ✅ #100
Arquitectura conceptual    ✅ Definida
Alcance del MVP    ✅ Definido
Tres pantallas    ✅ Conceptualizadas
Presupuesto    ✅ Estimado
Proveedor OpenAI    🟡 Pendiente de integración y validación
Implementación nueva    ⏳ Sin comenzar
Rama actual    chore/remove-info-views
Último commit verificado    eb60ca2
Directorio de trabajo    Limpio
No modifiqué código durante esta sesión. Nos dedicamos a entender el proyecto, detectar sus limitaciones y definir hacia dónde llevarlo.
Mi recomendación es que la próxima sesión sea completamente de construcción. Ya tenemos suficiente claridad sobre el producto que queremos desarrollar.
Y que no perdamos de vista nuestra premisa:
La obra es simulada. Los problemas son dinámicos. La inteligencia es real.

## Tasks
T1 — S2, S4, S7–S9 — route: gentle-ai-worker — committed cb393f3 — done — isolated Obra A state/receipts/observations and deterministic projections
T2 — S3, S4, S7–S9 — route: gentle-ai-worker — pending commit — in progress — inventory/planning tools and state variations
T3 — S2, S4, S6, S9 — route: gentle-ai-worker — pending commit — pending — isolated OpenAI transport and hard limits
T4 — S2–S4, S6, S8, S9 — route: gentle-ai-worker — pending commit — pending — dynamic specialist/coordinator investigation, evidence, questions, approvals & traces
T5 — S4, S5, S8, S9 — route: gentle-ai-worker — pending commit — pending — single local event backend and synchronized subscriptions
T6 — S5, S8–S10 — route: gentle-ai-worker — pending commit — pending — operations and God mode
T7 — S5, S9, S10 — route: gentle-ai-worker — pending commit — pending — connect twin and decisions
T8 — S1, S2, S6, S8–S12 — route: gentle-ai-worker — pending commit — pending — offline integrated checks & demo instructions
T9 — S2, S6, S8, S9 — route: gentle-ai-worker — pending commit — blocked — explicit authorization for metered autonomy pilot

## Log

L1 — Original request (verbatim):

Quiero comenzar la implementación del nuevo MVP de Vigila2.

Recupera primero el contexto de Engram del proyecto vigila2,
especialmente las observaciones #96, #97, #98, #99 y el resumen
de sesión #100.

Lee también AGENTS.md, REMATCH.md, PLANNING.md y las instrucciones
y skills correspondientes del repositorio.

## 1. Contexto del proyecto

Estamos participando en Hack CChC 2026, Track 02:
«Agentes para la obra».

La entrega es el domingo 20 de diciembre de 2026 antes de las 14:00.
El congelamiento previsto del código es a las 12:00.

Estamos evolucionando Vigila2 desde un dashboard de construcción
con funcionalidades simuladas hacia un sistema multiagente real
que opera sobre un gemelo digital de una obra.

Nuestra propuesta de valor es:

Vigila2 es un equipo de agentes autónomos que trabaja sobre un
gemelo digital de una obra, anticipando problemas de abastecimiento
y planificación, coordinándose entre sí y proponiendo soluciones
antes de que los problemas lleguen a terreno.

## 2. Principio fundamental

SIMULAMOS LA OBRA, NO LA INTELIGENCIA DE LOS AGENTES.

Podemos simular:
- Avance del tiempo.
- Movimientos de materiales.
- Recepciones parciales.
- Retrasos de proveedores.
- Cambios en la planificación.
- Incidentes de obra.
- Observaciones provenientes de sensores o cámaras.
- Restricciones y acontecimientos externos.

NO debemos simular:
- Decisiones de los agentes.
- Selección de herramientas.
- Comunicación entre agentes.
- Consultas a los datos del escenario.
- Generación de propuestas.
- Interpretación de consecuencias.
- Respuestas del modelo durante la demo real.

No queremos conversaciones precargadas ni secuencias de decisiones
escritas de antemano.

Las pruebas automatizadas pueden utilizar dobles de prueba, pero
la demostración de autonomía debe utilizar modelos reales.

Si el modelo falla, la interfaz debe informar el problema.
Nunca sustituir silenciosamente la inteligencia por una simulación.

## 3. Agentes principales

Concentraremos el MVP en tres agentes.

### A. Inventario (inventory)

Objetivo:
Garantizar la disponibilidad de materiales para las actividades
planificadas y anticipar problemas de abastecimiento.

Capacidades:
- Consultar stock.
- Consultar reservas.
- Consultar movimientos.
- Analizar requerimientos.
- Identificar faltantes.
- Investigar posibles alternativas.
- Preparar propuestas de abastecimiento.
- Solicitar información faltante.

Las matemáticas y validaciones pertenecen al código determinista,
no al modelo.

### B. Planificación (planning)

Objetivo:
Anticipar retrasos, restricciones y riesgos de incumplimiento
del cronograma.

Capacidades:
- Consultar Gantt.
- Consultar lookahead.
- Identificar actividades próximas.
- Evaluar restricciones.
- Consultar dependencias y predecesoras.
- Evaluar holguras.
- Analizar impacto de faltantes.
- Proponer alternativas de planificación.

No puede liberar faenas ni reasignar cuadrillas sin autorización.

### C. Gestión de casos (case-management)

Es el coordinador inteligente del sistema.

Objetivo:
Investigar acontecimientos de obra, coordinar especialistas
y presentar una propuesta consolidada al responsable humano.

Capacidades:
- Interpretar eventos.
- Crear y mantener casos.
- Decidir a qué agente consultar.
- Delegar misiones.
- Interpretar resultados.
- Solicitar consultas adicionales.
- Detectar información insuficiente.
- Cruzar evidencia entre agentes.
- Generar una propuesta consolidada.
- Solicitar autorización humana.
- Retomar casos pendientes.
- Mantener trazabilidad.

Queremos una arquitectura multiagente jerárquica con autonomía
acotada, no tres chatbots independientes.

El coordinador debe poder decidir dinámicamente el siguiente paso.
No eliminar las reglas deterministas que protegen invariantes
del negocio.

## 4. Arquitectura conceptual

              MODO DIOS
                  |
          Eventos simulados
                  |
        Estado compartido de obra
                  |
          Gestión de casos
              /       \
        Inventario   Planificación
              \       /
          Herramientas reales
                  |
           Datos y evidencia
                  |
          Decisión humana

Los agentes trabajan sobre el mismo estado del escenario.

Cada agente debe disponer de:
- Objetivo.
- Instrucciones.
- Herramientas.
- Contexto.
- Memoria por caso.
- Límites de ejecución.
- Criterios de finalización.
- Evidencia de sus acciones.

Los agentes deben activarse principalmente mediante eventos
relevantes, evitando llamadas permanentes al modelo.

## 5. Las tres pantallas del MVP

Queremos tres vistas independientes y sincronizadas, que puedan
abrirse simultáneamente en distintos monitores.

### Pantalla 1 — Modo Dios

Panel de control del entorno simulado.

Permitir:
- Iniciar y reiniciar escenarios.
- Pausar y avanzar el tiempo.
- Modificar inventario del escenario.
- Simular consumo de materiales.
- Simular entregas parciales.
- Simular retrasos de proveedores.
- Generar restricciones.
- Modificar avances de actividades.
- Simular observaciones de sensores.
- Combinar eventos.

El usuario controla las condiciones del mundo, no las decisiones
de los agentes.

El escenario debe estar aislado de los datos oficiales.

### Pantalla 2 — Gemelo digital

Reutilizar y evolucionar la visualización 3D existente.

Dirigida al jefe de obra.

Mostrar:
- Estado de las zonas.
- Inventario.
- Avance de actividades.
- Restricciones.
- Riesgos.
- Alertas.
- Casos activos.
- Propuestas generadas por los agentes.
- Solicitudes de información.
- Aprobaciones humanas.

Debe mantener una experiencia simple y orientada a la toma
de decisiones.

### Pantalla 3 — Centro de operaciones de agentes

Pantalla dedicada a observar el funcionamiento real del sistema.

Mostrar:
- Los tres agentes y su estado actual.
- Representación visual de sus comunicaciones.
- Misiones enviadas y recibidas.
- Herramientas ejecutadas.
- Resultados obtenidos.
- Evidencias.
- Cronología de cada caso.
- Propuestas.
- Errores.
- Latencia.
- Tokens consumidos.
- Costo estimado por caso.

La comunicación debe visualizarse mientras ocurre.

No mostrar cadenas privadas de razonamiento del modelo.
Mostrar mensajes efectivos, acciones, resultados y justificaciones
breves respaldadas por evidencia.

Las tres pantallas consumen el mismo estado de backend.
Abrir más pantallas no debe generar nuevas ejecuciones de IA.

## 6. Proveedor de inteligencia artificial

Disponemos de aproximadamente USD 50 en créditos de OpenAI
para desarrollo, pruebas y demostración.

Queremos minimizar el consumo sin sustituir la IA por simulaciones.

El candidato inicial es GPT-6 Luna, sujeto a comprobar disponibilidad,
compatibilidad y precios actuales mediante documentación oficial.

La última consulta documental indicó:
- USD 0,10 por millón de tokens de entrada.
- USD 0,50 por millón de tokens de salida.

Son valores de referencia, no consumo medido.

Utilizar inicialmente un modelo económico para los tres agentes.
Permitir configuración independiente por agente y utilizar un
modelo superior solamente si las pruebas lo justifican.

IMPORTANTE:
El repositorio actualmente prescribe Claude mediante
supabase/functions/_shared/infrastructure/model.ts.

Existe una contradicción entre esa convención y nuestra intención
de incorporar OpenAI. Identifícala y resuélvela conmigo antes de
modificar la infraestructura compartida o cambiar de proveedor.

Evaluar una abstracción de proveedores que permita conservar
Claude y agregar OpenAI sin romper los módulos existentes.

No solicitar claves por chat ni incorporarlas al repositorio.

Implementar controles de consumo:
- Máximo de iteraciones por agente.
- Máximo de llamadas por caso.
- Límites de tokens.
- Tiempo máximo de ejecución.
- Detección de ciclos repetitivos.
- Registro de consumo.
- Presupuesto por escenario.
- Corte automático del gasto configurado.

Queremos comenzar con una prueba de concepto de bajo costo,
idealmente inferior a USD 2.

No ejecutar llamadas pagadas ni utilizar credenciales sin
autorización explícita para esa operación.

## 7. Estado técnico encontrado anteriormente

Verifica nuevamente estos hallazgos antes de implementar,
porque el equipo continúa trabajando.

### Infraestructura existente

supabase/functions/_shared/infrastructure/model.ts

Actualmente proporciona:
- extraer()
- redactar()
- conHerramientas()
- herramienta()
- hayLLM()

Existe infraestructura para interacción con Claude.

### Contrato compartido

supabase/functions/_shared/contracts/mission.ts

Contiene:
- Mission.
- Result.
- EventType.
- HumanAction.
- AGENT_ROUTE.

Reutilizar estos contratos cuando sea posible.

Los cambios de contrato requieren coordinación y deben respetar
las instrucciones del repositorio.

### Inventario

Revisar:
- inventory/ai/tools.ts
- inventory/ai/instructions.ts
- inventory/application/resolve.ts
- inventory/domain/shortages.ts
- inventory/simulation/engine.ts

Hallazgos:
- Existen herramientas query_stock y forecast_shortages.
- La misión query puede recurrir al modelo.
- Actualmente se exige seleccionar una sola herramienta.
- La simulación existente utiliza misiones deterministas.
- Hay lógica de negocio aprovechable.
- Revisar inconsistencias entre nombres de herramientas
e instrucciones del agente.

### Planificación

Revisar:
- planning/constraints.ts
- planning/rules.ts
- planning/gantt.ts
- planning/repository.ts
- planning/memory.ts
- planning/simulation/

Existe lógica de restricciones, fechas, holguras, Gantt,
dependencias y evidencia.

Existe un simulador de 52 semanas con repositorio en memoria.

Queremos reutilizar estas capacidades como herramientas del agente.

### Gestión de casos

Revisar:
- case-management/orchestration/serve.ts
- case-management/orchestration/router.ts
- case-management/orchestration/graph.ts
- supabase/functions/case-management/index.ts

Hallazgos:
- El enrutamiento actual utiliza una tabla predefinida.
- La función servida utiliza serveCaseManagement.
- Existe un grafo experimental con LangGraph.
- El grafo no equivale automáticamente al flujo servido.
- audit_log registra resultados, pero no toda la comunicación.
- Responder una pregunta no reanuda por sí solo la investigación.
- Existen eventos definidos que no tienen ruta asignada.

### Frontend

Revisar:
- apps/web/src/app/SiteView.tsx
- apps/web/src/shared/site-data.ts
- apps/web/src/modules/inventory/SimulationPanel.tsx
- apps/web/src/modules/inventory/simulation.ts
- Visualización 3D existente.

Hallazgos:
- Existen simulaciones parcialmente independientes.
- Algunas decisiones humanas están deshabilitadas en modo vivo.
- Se han encontrado inconsistencias entre datos simulados
e información operativa.

Verificar nuevamente antes de corregir.

## 8. Primera prueba de concepto

Obra A — Edificio Mirador Los Aromos.
Actividad 4.3.1 — Tabiquería piso 3.

Datos iniciales:
- Necesidad: 120 planchas.
- Stock: 130 planchas.
- Reservadas: 30 planchas.
- Utilizables: 100 planchas.
- Faltante: 20 planchas.

Objetivo:
Ante un acontecimiento relevante, Gestión de casos debe investigar
el problema, consultar a los especialistas que considere necesarios
y generar una propuesta basada en información real del escenario.

La secuencia exacta de consultas no debe estar preprogramada.

Después probar variaciones:

1. Stock suficiente.
2. Stock insuficiente.
3. Datos incompletos.
4. Recepción parcial de 12 planchas autorizada.
5. Retraso de proveedor.
6. Cambio en la planificación.

La recepción autorizada de 12 planchas debe dejar un faltante
de 8 en ausencia de otros movimientos.

Reprocesar la misma recepción no debe duplicar el stock.

Una observación simulada de cámara no modifica por sí sola
el stock oficial.

Registrar y visualizar las llamadas reales a herramientas
y los intercambios entre agentes.

## 9. Restricciones no negociables

- La IA no realiza cálculos oficiales.
- No inventar información faltante.
- Toda propuesta debe tener evidencia.
- Las preguntas no son aprobaciones.
- Ningún agente compra automáticamente.
- Ningún agente modifica stock oficial sin autorización.
- Ningún agente libera faenas sin firma humana.
- No identificar personas mediante cámaras.
- No mezclar datos oficiales con escenarios simulados.
- No enviar mensajes reales de WhatsApp desde el simulador.
- No utilizar respuestas falsas como respaldo silencioso.
- No exponer credenciales.
- No romper el trabajo de otros integrantes.

## 10. Alcance que dejamos fuera del camino crítico

Por ahora no priorizar:
- Visión artificial real.
- Nuevas integraciones de cámaras.
- Extracción documental avanzada.
- Nuevas integraciones externas.
- Nuevos agentes especializados.
- Rediseños completos del gemelo digital.

Cámara, WhatsApp y documentos son canales de entrada.
No necesitamos eliminarlos del proyecto.

Durante la demo podemos representar acontecimientos que
provendrían de cámaras, indicando que la entrada es simulada.

## 11. Orden de trabajo propuesto

Fase 0 — Diagnóstico actualizado y decisiones de arquitectura.

Fase 1 — Prueba del proveedor de IA y ejecución de herramientas.

Fase 2 — Contratos de comunicación, contexto y trazabilidad.

Fase 3 — Estado compartido del escenario simulado.

Fase 4 — Agentes de Inventario y Planificación.

Fase 5 — Coordinador autónomo de Gestión de casos.

Fase 6 — Panel de observabilidad y comunicación.

Fase 7 — Modo Dios.

Fase 8 — Sincronización del gemelo digital.

Fase 9 — Pruebas integrales, control de costos y demo.

Estas fases son una orientación. Prioriza una entrega vertical
funcional lo antes posible y evita construir infraestructura
innecesaria.

## 12. Instrucciones para comenzar

Quiero comenzar a implementar este MVP en esta sesión.

Antes de escribir código:

1. Recupera el contexto persistido.
2. Comprueba el estado actual de Git y los cambios del equipo.
3. Revisa la arquitectura y las capacidades existentes.
4. Identifica bloqueos técnicos y decisiones pendientes.
5. Define qué reutilizar y qué modificar.
6. Propón una arquitectura mínima y un plan de implementación
   priorizado según el tiempo disponible.
7. Resuelve conmigo las decisiones que realmente requieran
   aprobación, especialmente proveedor y alcance compartido.
8. Comienza por la primera entrega funcional una vez resueltas.

No trabajes directamente en main ni sobre una rama de otra tarea.
Utiliza una rama de trabajo adecuada.

No publiques, despliegues, ejecutes migraciones remotas ni
realices operaciones externas sin mi autorización.

Mantén trazabilidad del progreso, pruebas y decisiones técnicas.

Prefiero una solución funcional, demostrable y mantenible
antes que una arquitectura excesivamente compleja.

El objetivo final es poder entregar el Modo Dios al jurado,
permitirle provocar un incidente no predefinido y observar cómo
los agentes reales investigan, se comunican y proponen una solución.
Estado en el que te dejo el proyecto
Elemento    Estado
Memoria Engram    ✅ Guardada
Resumen de sesión    ✅ #100
Arquitectura conceptual    ✅ Definida
Alcance del MVP    ✅ Definido
Tres pantallas    ✅ Conceptualizadas
Presupuesto    ✅ Estimado
Proveedor OpenAI    🟡 Pendiente de integración y validación
Implementación nueva    ⏳ Sin comenzar
Rama actual    chore/remove-info-views
Último commit verificado    eb60ca2
Directorio de trabajo    Limpio
No modifiqué código durante esta sesión. Nos dedicamos a entender el proyecto, detectar sus limitaciones y definir hacia dónde llevarlo.
Mi recomendación es que la próxima sesión sea completamente de construcción. Ya tenemos suficiente claridad sobre el producto que queremos desarrollar.
Y que no perdamos de vista nuestra premisa:
La obra es simulada. Los problemas son dinámicos. La inteligencia es real.

L2 — 2026-12-20; user selections:
OpenAI aislado para el MVP (recomendado)
Mira estoy trabajando ahora mismo yo solo en el equipo, soy el unico que queda en la mesa de trabajo.. así que vamos a romper esos contratos..
Actualizar referencias remotas primero (recomendado)
Sí, solo documentación pública

L3 — Forecast ~3000 authored lines in separate local slices by behavior; latest origin/main confirmed by fetch (parent evidence); public docs https://developers.openai.com/api/docs/models/gpt-6-luna confirm gpt-6-luna Responses tools and USD 0.10/0.50 per million standard input/output up to 272K input (account access unverified); preserve Claude and prefer additive compatibility; Engram #96–100 read, mirror pending.

L4 — 2026-12-20 T1: RED missing import, then missing balances; GREEN offline Deno state_test 9/9 and inventory/tests/shortages_test 6/6 after correcting Windows spawn and env permission. Deno differential directly vs proyectar quantities 1,8,12,20,100 passed. 189 authored lines cumulative, assessed medium not due under_budget, pending slice. Risk: none (isolated new in-memory scenario only). Engram mirror pending.
