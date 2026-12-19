# Empezar · Vigila2

> Plan completo: [ideas/plan-maestro.md](ideas/plan-maestro.md) · Presentación: [ideas/presentacion-equipo.html](ideas/presentacion-equipo.html)

## Con Pi (o Claude)

`AGENTS.md` tiene el contexto y las reglas; Pi lo carga solo. Además:

| En Pi | Para qué |
|---|---|
| skill `agente-vigila2` | Implementar tu agente según el contrato y probarlo (`/skill:agente-vigila2`) |
| `/subir` | Rama, commit, pull de main, push y PR, sin `--force` ni claves |

## Quién hace qué

| Agente | Dueño | Carpeta | Rama |
|---|---|---|---|
| Orquestador | Todos | `supabase/functions/orquestador/` | `agente/orquestador` |
| 1 · Vigía (mapa 2D + cámara) | Exequiel | `supabase/functions/vigia/` + `apps/web/` | `agente/vigia` |
| 2 · Bodega | Cristofer | `supabase/functions/bodega/` | `agente/bodega` |
| 3 · Restricciones | Mauricio | `supabase/functions/restricciones/` | `agente/restricciones` |
| 4 · Aviso a tiempo | Matías | `supabase/functions/aviso/` | `agente/aviso` |
| 5 · Escaneo (guías, vales, QR) | Mauricio | `supabase/functions/escaneo/` | `agente/escaneo` |
| 6 · WhatsApp (Kapso) | Matías | `supabase/functions/whatsapp/` | `agente/whatsapp` |
| Presentación y demo | Diego | `ideas/presentacion-*.html` | `idea/presentacion` |

## Hora 0 (todos juntos, ~1 h)

- [ ] Leer el contrato: [`supabase/migrations/…_contrato.sql`](supabase/migrations/20261219000000_contrato.sql) y [`_shared/contrato.ts`](supabase/functions/_shared/contrato.ts). Cambios → **un PR propio**.
- [ ] Crear **un** proyecto Supabase del equipo y compartir las claves por un canal privado (nunca en el repo).
- [ ] `npx supabase init` (mantiene las carpetas existentes) y `npx supabase link --project-ref <ref>`.
- [ ] `npx supabase db push` → crea las tablas. Cargar `supabase/seed.sql` (Obra A, ficticia).
- [ ] Guardar la clave del modelo (Claude, ver `supabase/functions/_shared/llm.ts`): `npx supabase secrets set ANTHROPIC_API_KEY=...`
- [ ] **Prueba de riesgo:** LangGraph.js + checkpointer Postgres dentro de una Edge Function. Si falla → plan B: orquestador en Node.

## Cada uno, en su rama

```bash
git switch main && git pull
git switch -c agente/<tu-agente>
cp .env.example .env            # completa tus claves; no se sube
npx supabase functions serve <tu-agente> --env-file .env
```

Probar tu agente solo, sin esperar al resto:

```bash
curl -X POST http://localhost:54321/functions/v1/<tu-agente> \
  -H "Content-Type: application/json" \
  -d '{"casoId":"demo-1","agente":"<tu-agente>","pedido":"faltante_previsto","contexto":{}}'
```

Cada función ya responde con un **stub** de la demo. Reemplaza el `TODO(tu nombre)` paso a paso.

## Primera tarea de cada uno

| Dueño | Primer entregable (sábado, mañana) |
|---|---|
| Exequiel | DXF de la planta tipo → SVG; mapa en `apps/web` que lee `zonas` y muestra el semáforo |
| Cristofer | `disponible_neto` real desde `inventario` + `necesidades` (120 − 100 = faltan 20) |
| Mauricio | Leer el Gantt de la Obra A y crear las restricciones de la semana del 15-dic-2027 |
| Matías | Aviso por texto → `avisos` con qué, dónde, peligro y rol |
| Mauricio (+ Escaneo) | Leer una guía real con LLM de visión → Lectura (la web ya llama a `escaneo`) |
| Matías (+ WhatsApp) | Webhook de Kapso → evento `whatsapp_recibido`; «¿cómo vamos?» → `informe` |
| Diego | Guion de la demo y ensayo del pitch con `ideas/presentacion-mentores.html` |
| Todos | Orquestador v0 llamando a 2 agentes (ya está el esqueleto) |

## Control de avance del sábado

```
foto_acopio → Vigía → pregunta en el mapa → respuesta → Bodega recalcula → orquestador pide la firma
```

## Reglas

- Rama por agente, commits pequeños, PR a `main`. Nunca `push --force`.
- Antes de subir: `git pull` de `main`.
- Sin claves, `.env` ni datos personales: el repo es **público**. Datos de demo ficticios.
- Regla de oro: **para la persona, un botón**. Si dudas entre dos diseños, gana el que deja menos trabajo a la persona.
