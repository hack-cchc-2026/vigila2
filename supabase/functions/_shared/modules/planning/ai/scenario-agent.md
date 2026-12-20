# Probar el agente de planificación sin conexión

`runPlanningAgent` analiza una actividad con las herramientas deterministas del
escenario. Para pruebas aisladas, inyecta un paso respaldado por `meteredStep` y
un `fetcher` sintético: se ejercitan el agente y la medición de presupuesto,
pero no hay llamadas reales, credenciales ni cambios oficiales.

## Ejecutar el ejemplo

Desde la raíz del repositorio, con Deno 2 y dependencias ya disponibles en
caché:

```sh
deno test --cached-only --no-lock supabase/functions/_shared/modules/planning/ai/scenario-adapter_test.ts
```

El archivo `scenario-adapter_test.ts` es el ejemplo ejecutable completo.
Construye un estado ficticio con `createScenario`, registra una recepción de 12
unidades, consume 5 y fija la fecha simulada en 2027-12-15. Invoca la función
pública con esta forma de misión:

```ts
{
  caseId: "planning-adapter",
  agent: "planning",
  request: "Evalúa el efecto del faltante",
  context: { activityCode: "4.3.1" }
}
```

El test inyecta `meteredStep` mediante `step`, y su `fetcher` devuelve
respuestas sintéticas del proveedor para las acciones `planning_schedule`,
`planning_material`, `planning_assess_impact` y `planning_finish`. El plazo de
reposición es entrada explícita del llamador: `replenishmentLeadTimeWorkingDays`
es opcional y, si se entrega, debe ser un entero entre 0 y 260 días laborables
inclusive. Sin plazo, no se debe inferir una demora.

El resultado esperado, al 2027-12-15, es un faltante de 13 unidades, una
estimación de 3 días laborables y llegada esperada el 2027-12-20. Esos 3 días
caben en los 59 días laborables de holgura; no es una garantía. También se
comprueban evidencia observada, `humanAction: "none"`, orden de acciones, uso
medido y estado de entrada intacto. El texto de resumen puede refinarse; las
comprobaciones se apoyan en los datos estructurados.

## Aislado y servido

Este ejemplo es una integración aislada: el test controla cada respuesta y no
usa red, claves ni un modelo real. No está conectado a la ruta de planificación
desplegada; solo llamadores reales que inyecten el paso configurado podrían
incorporarlo. `runPlanningAgent` no obtiene credenciales ni crea por sí mismo
una conexión de proveedor. No uses el adaptador sintético como respaldo
silencioso en producción.
