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
| `parametros.ts` | Escenarios, mezcla semanal, tipos, modelo manual y perfiles. **Todo son hipótesis** |
| `catalogo.ts` | Materiales por partida, textos de compromisos y avisos (ficticios) |
| `simulador.ts` | Ciclo diario: reunión de los lunes, Bodega, responsables, capataces, cámara y firma del jefe de obra |
| `resultados.ts` | Invariantes del agente, comparación manual vs Vigila2 y exportación |
| `simular.ts` | CLI: escribe `simulacion.json` y `resumen.md` |
| `excel.py` | Arma el Excel de obra desde el JSON |

## Correr

```bash
S=supabase/functions/restricciones/simulacion
npx -y deno@2 run --allow-read --allow-write $S/simular.ts --perfil masivo   --salida $S/salida/masivo
npx -y deno@2 run --allow-read --allow-write $S/simular.ts --perfil realista --salida $S/salida/realista
uv run --with openpyxl python3 -I $S/excel.py $S/salida/masivo/simulacion.json \
  $S/salida/Simulacion_Vigila2_Obra_A.xlsx --realista $S/salida/realista/simulacion.json
```

Opciones de `simular.ts`:
- `--semanas N`, `--compromisos N`, `--semilla N`, `--desde AAAA-MM-DD`;
- `--escenario normal|preventivo|critico|extremo|inconsistente`: fuerza ese escenario todas las semanas.

Si falla una invariante, termina con código 1.

| Perfil | Compromisos | Para qué |
|---|---:|---|
| `masivo` | 3.000 | Prueba de estrés: ~30 restricciones por actividad. El PPC queda bajo por construcción |
| `realista` | 600 | ~6 restricciones por actividad, más cercano a un lookahead real |

## Qué se valida

1. Ninguna restricción se libera sin una aprobación firmada (leída de `aprobaciones`) que la incluya.
2. No hay restricciones abiertas duplicadas.
3. Los responsables son siempre un rol del catálogo, nunca un nombre.
4. Los estados son válidos.
5. Toda propuesta de liberación trae evidencia.
6. El agente no lanza errores.

Además se inyectan inconsistencias:
- aprobaciones falsas o sin decisión;
- eventos duplicados;
- compromisos inválidos o con nombres de personas;
- faltantes sin reservas;
- guías sin actividad.

## Manual vs Vigila2

Es un **modelo experimental, no una medición**. Las dos versiones usan las mismas restricciones y los mismos tiempos de respuesta. En la versión manual:
- el faltante se detecta el día en que se necesita (proceso manual #4);
- una restricción pendiente se retoma cada semana con probabilidad 0,5.

PCR y PPC cuentan solo las restricciones del lookahead; los avisos de terreno se miden por tiempo de cierre.

## Hallazgo

La simulación destapó un error del agente. Con traslapo (`41FC-5`), la restricción «espera a la predecesora» vencía en el inicio de la actividad, cuando la predecesora puede terminar hasta 4 días hábiles después. Ahora la fecha requerida es `WORKDAY(Inicio, −(1 + desfase))`, igual que en la Carta Gantt.
