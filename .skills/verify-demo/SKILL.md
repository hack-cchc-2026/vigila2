---
name: verify-demo
description: Verificar la demo de Vigila2. Usar antes de dar por cerrado un avance.
---

# Verificar la demo

## Cuándo

Antes de decir «listo».

## Pasos

```bash
npm --prefix apps/web run build
node --test apps/web/tests/site-environment.test.mjs
node apps/web/tests/camera-link.mjs
node apps/web/tests/navigation.mjs
npx -y deno@2 check supabase/functions/site-monitoring/index.ts supabase/functions/inventory/index.ts supabase/functions/planning/index.ts supabase/functions/document-processing/index.ts supabase/functions/case-management/index.ts supabase/functions/field-reports/index.ts supabase/functions/reporting/index.ts supabase/functions/whatsapp/index.ts
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/
```

Abrir `?view=2d`, `?view=3d`, `?view=dashboard` y `?sender`. URLs de vistas retiradas y desconocidas deben volver al mapa 2D.

## Resultado esperado

Tabiquería piso 3: 120 necesarias, 130 − 30 = 100 utilizables, faltan 20. Una pregunta de site-monitoring no crea una aprobación.
