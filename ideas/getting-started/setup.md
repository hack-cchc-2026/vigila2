# Empezar · Vigila2

> Arquitectura: [REMATCH.md](../../REMATCH.md) · Índice: [ideas/index.md](../index.md)

## Con un asistente de código

`AGENTS.md` tiene el contexto, las reglas y los comandos.

## Quién hace qué

| Módulo | Dueño | Carpeta |
|---|---|---|
| M1 · site-monitoring | Exequiel | `supabase/functions/site-monitoring/` + mapas y cámaras de la web |
| M2 · inventory | Cristofer | `supabase/functions/inventory/` |
| M3 · planning | Mauricio | `supabase/functions/planning/` |
| M4 · document-processing | Mauricio · web: Exequiel | `supabase/functions/document-processing/` |
| M5 · case-management | Todos | `supabase/functions/case-management/` |
| field-reports | Matías | `supabase/functions/field-reports/` |
| reporting | Exequiel | `supabase/functions/reporting/` |
| whatsapp | Matías | `supabase/functions/whatsapp/` |
| Presentación y demo | Diego | `ideas/presentations/` y `ideas/assets/presentations/` |

## Hora 0

- [ ] Leer el contrato: [`ideas/architecture/contracts.md`](../architecture/contracts.md), [`mission.ts`](../../supabase/functions/_shared/contracts/mission.ts) y las migraciones. Cambios → **un PR propio**.
- [ ] Crear **un** proyecto Supabase del equipo y compartir las claves por un canal privado.
- [ ] `npx supabase db push` y cargar `supabase/seed.sql` (Obra A, ficticia).
- [ ] `npx supabase secrets set ANTHROPIC_API_KEY=...`

## Cada uno, en su rama

```bash
git switch main && git pull
git switch -c feature/<module>
cp .env.example .env
npx supabase functions serve <ruta> --env-file .env
```

```bash
curl -X POST http://localhost:54321/functions/v1/inventory \
  -H "Content-Type: application/json" \
  -d '{"caseId":"demo-1","agent":"inventory","request":"shortage_forecast","context":{}}'
```

## Demo

```
stockpile_photo → site-monitoring → pregunta en el mapa → respuesta → inventory recalcula → case-management pide la firma
```

Caso: 130 − 30 = 100 utilizables; tabiquería piso 3 necesita 120; faltan 20.

## Reglas

- Nadie trabaja directo en `main`. Nunca `push --force`.
- Sin claves, `.env` ni datos personales: el repo es **público**.
- Para la persona, un botón.
