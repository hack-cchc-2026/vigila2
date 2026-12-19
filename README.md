# Vigila2

Repositorio del equipo **Vigila2** en el Hack 2026 CChC (18 al 20 de diciembre de 2026).

## Track 02 · Agentes para la obra

> Apoyo directo a la ejecución en terreno, todos los días.

La obra es donde el proyecto se vuelve realidad y donde cada día se toman decisiones sobre plazos, recursos y riesgos. Este eje busca agentes que acompañen la ejecución: planificación, control de avance, coordinación de cuadrillas, seguridad, calidad y bodega.

**Quiénes lo viven:** jefaturas de obra, oficina técnica, capataces, equipos de prevención de riesgos y subcontratistas.

**Ejemplos:**

1. Un agente que sigue cada restricción de la reunión semanal hasta que queda liberada.
2. Un agente que anticipa qué materiales van a faltar antes de que detengan una faena.

**Indicaciones:** debe partir de una rutina real de la obra y del momento en que se usa. En terreno hay poco tiempo, mala conexión y muchas personas involucradas.

### Las cinco preguntas que toda solución debe responder

Según las bases, toda solución debe decir:

1. Quién es su dueño.
2. Cuándo actúa.
3. Hasta dónde llega sola.
4. Cómo se corrige.
5. Qué necesita para funcionar en una empresa real.

## Para empezar

| Qué | Dónde |
|---|---|
| Presentación para los mentores (→ avanza paso a paso) | [`ideas/presentacion-mentores.html`](ideas/presentacion-mentores.html) |
| Presentación para el equipo | [`ideas/presentacion-equipo.html`](ideas/presentacion-equipo.html) (abrir en el navegador, ← → para avanzar) |
| Plan maestro | [`ideas/plan-maestro.md`](ideas/plan-maestro.md) · [diagrama](ideas/graficos/plan-maestro.svg) |
| Hora 0 y primera tarea de cada uno | [`EMPEZAR.md`](EMPEZAR.md) |

## Estructura del repo

- `ideas/`: propuestas del equipo y material de referencia.
- `apps/web/`: mapa 2D del Vigía (React), desde el DXF de la Obra A.
- `supabase/`: contrato (tablas), datos de la Obra A y una Edge Function por agente.
- `.env.example`: variables que hay que llenar en un `.env` local (nunca se sube).
