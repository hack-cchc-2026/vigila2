---
name: implement-module
description: Implementar o corregir un módulo de Vigila2. Usar cuando el pedido nombra inventory, planning o case-management (con field-reports, reporting o whatsapp). site-monitoring y document-processing están retirados: no se implementan.
---

# Implementar un módulo

## Cuándo

El pedido cambia reglas, pruebas o pantallas de un módulo.

## Pasos

1. Leer `AGENTS.md` y la ficha `ideas/modules/<module>.md`.
2. Trabajar solo en `_shared/modules/<module>/`, la ruta `supabase/functions/<ruta>/` y `apps/web/src/modules/<module>/`. Si el pedido cambia la pantalla, leer `.agents/roles/web.md`, `.skills/daisyui-vigila2/SKILL.md` y `.skills/ux-workflows/SKILL.md`.
3. El `index.ts` desplegable delega. Las cuentas las hace el código.
4. Todo resultado lleva `evidence`. Si falta un dato, `humanAction: "question"`. Firma: `humanAction: "approval"`.
5. Verificar con los comandos de `AGENTS.md`.

## Resultado esperado

El caso de la demo sigue en pie: 130 − 30 = 100, faltan 20. Una pregunta no crea una aprobación.
