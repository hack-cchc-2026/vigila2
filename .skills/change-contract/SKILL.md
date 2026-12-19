---
name: change-contract
description: Cambiar el contrato de misiones, eventos o SQL. Usar solo con un PR propio.
---

# Cambiar el contrato

## Cuándo

Cambia `Mission`, `Result`, eventos, tablas o `seed.sql`.

## Pasos

1. Un PR propio. Nadie mezcla contrato con una función de módulo.
2. Actualizar `supabase/functions/_shared/contracts/mission.ts` y `ideas/architecture/contracts.md`.
3. No reescribir una migración aplicada. Agregar otra.
4. Actualizar productores, consumidores, pruebas y web juntos.
5. Verificar Deno check, tests y build de la web.

## Resultado esperado

Un solo contrato en servicio. Sin copias bilingües.
