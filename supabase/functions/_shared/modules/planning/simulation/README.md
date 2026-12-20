# Simulación masiva · agente Restricciones

Simula 52 semanas de la Obra A (ficticia) con las problemáticas de `ideas/vigila2-example`:
- restricciones sin dueño ni fecha que nadie sigue entre reuniones;
- faltantes que se detectan el día en que se necesitan;
- RDI y permisos tardíos;
- despachos de hormigón;
- pallets que salen sin vale;
- liberaciones con la ITO.

Cada evento pasa por el **agente real** (`resolver`), con un repositorio en memoria. No toca Supabase y no usa datos personales.

| Archivo | Qué hace |
|---|---|
| `parameters.ts` | Escenarios, mezcla semanal, tipos, modelo manual y perfiles. **Todo son hipótesis** |
| `catalog.ts` | Materiales por partida, textos de compromisos y avisos (ficticios) |
| `simulator.ts` | Ciclo diario: reunión de los lunes, inventory, responsables, capataces, conteo de Bodega y firma del jefe de obra |
| `results.ts` | Invariantes del agente, comparación manual vs Vigila2 y exportación |
| `simulate.ts` | CLI: escribe `simulacion.json` y `summary.md` |
| `excel.ts` | Arma el Excel de obra desde el JSON (Node, con `scripts/workbook.ts`) |

## Correr

```bash
S=supabase/functions/_shared/modules/planning/simulation
npx -y deno@2 run --allow-read --allow-write $S/simulate.ts --perfil masivo   --salida $S/output/bulk
npx -y deno@2 run --allow-read --allow-write $S/simulate.ts --perfil realista --salida $S/output/realistic
npm --prefix scripts install   # una vez: dependencia de Excel solo para utilidades Node
node $S/excel.ts $S/output/bulk/simulacion.json \
  $S/output/Vigila2_Site_A_Simulation.xlsx --realista $S/output/realistic/simulacion.json
```

Opciones de `simulate.ts`:
- `--semanas N`, `--compromisos N`, `--semilla N`, `--desde AAAA-MM-DD`;
- `--escenario normal|preventivo|critico|extremo|inconsistente`: fuerza ese escenario todas las semanas.

Si falla una invariante, termina con código 1.

| Perfil | Compromisos | Para qué |
|---|---:|---|
| `masivo` | 3.000 | Prueba de estrés: ~30 restricciones por actividad. El PPC queda bajo por construcción |
| `realista` | 600 | ~6 restricciones por actividad, más cercano a un lookahead real |

## Qué se valida

1. Ninguna restricción se libera sin una aprobación firmada (leída de `aprobaciones`) que la incluya. Se revisa en el momento de liberar, no solo al final.
2. No hay restricciones abiertas duplicadas.
3. No se piden dos firmas a la vez para la misma restricción.
4. Los responsables son siempre un rol del catálogo, nunca un nombre.
5. Los estados son válidos.
6. Toda propuesta de liberación trae evidencia documental, no solo referencias internas.
7. El agente no lanza errores.

Además se inyectan inconsistencias:
- aprobaciones falsas (uuid inexistente o formato inválido) o sin decisión;
- eventos duplicados;
- compromisos inválidos o con nombres de personas;
- faltantes sin reservas;
- guías sin actividad.

## Manual vs Vigila2

Es un **modelo experimental, no una medición**. Las dos versiones usan las mismas restricciones y los mismos tiempos de respuesta. En la versión manual:
- el faltante se detecta el día en que se necesita (proceso manual #4);
- una restricción pendiente se retoma cada semana con probabilidad 0,5.

Las dos versiones también usan el mismo tiempo de firma (el que se observa en Vigila2) y el mismo corte al final de la simulación. El material se evalúa contra el día en que se necesita.

| Indicador | Cómo se cuenta |
|---|---|
| PCR | Restricciones del lookahead liberadas a tiempo |
| PPC | Actividades sin restricciones exigibles pendientes al partir (fecha ≤ inicio) |
| Detención | Espera de cada actividad al partir, sin sumar restricciones simultáneas |
| Días-restricción de atraso | Suma de los atrasos por restricción |

Los avisos de terreno se miden aparte, por tiempo de cierre.

## Hallazgos

La simulación y su revisión destaparon y corrigieron estos problemas en el agente:

- **Fecha de la actividad previa.** Con traslapo (`41FC-5`), la restricción «espera a la predecesora» vencía en el inicio de la actividad, cuando la predecesora puede terminar hasta 4 días hábiles después. Ahora la fecha requerida es `WORKDAY(Inicio, −(1 + desfase))`, igual que en la Carta Gantt, y al reimportar se corrigen las fechas ya registradas.
- **Firmas duplicadas.** Una evidencia repetida pedía dos firmas. Ahora una restricción con propuesta pendiente no se vuelve a proponer hasta que haya una decisión, o hasta 3 días hábiles si nadie creó la aprobación.
- **Propuestas sin respaldo.** Antes se proponía liberar con referencias internas (`restricciones:<id>`). Ahora se exige evidencia documental.
- **Ids sin formato uuid.** Con un id que no es uuid, `repoSupabase` habría fallado. Ahora lo trata como inexistente.
