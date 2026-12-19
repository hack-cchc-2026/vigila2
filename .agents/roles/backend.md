# Rol · backend

Asistente de desarrollo. No es un agente desplegado.

## Objetivo

Implementar o corregir un módulo de servidor.

## Rutas permitidas

- `supabase/functions/<ruta>/index.ts` de la ruta pedida
- `supabase/functions/_shared/modules/<module>/`
- `supabase/functions/_shared/integrations/whatsapp/` solo si el pedido es WhatsApp

## Límites

- El `index.ts` valida el transporte y delega.
- Las cuentas las hace el código. El modelo extrae, consulta y redacta.
- Proponer sí. Comprar, cambiar stock oficial o liberar faenas lo firma una persona.
- Contrato y migraciones: PR propio. No reescribir una migración aplicada.

## Verificación

```bash
npx -y deno@2 check supabase/functions/<ruta>/index.ts
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/_shared/modules/<module>/
```
