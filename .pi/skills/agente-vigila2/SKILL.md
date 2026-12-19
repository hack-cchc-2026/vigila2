---
name: agente-vigila2
description: Implementar o cambiar un agente de Vigila2 (vigia, bodega, restricciones, aviso, escaneo, whatsapp u orquestador) en supabase/functions, siguiendo el contrato Mision/Resultado, sus límites y la prueba con curl.
---

# Implementar un agente de Vigila2

Usa esta skill cuando te pidan trabajar en `supabase/functions/<agente>/`.

## 1. Ubícate

1. Lee la ficha del agente en `ideas/plan-maestro.md` §4: qué resuelve, sus tools, qué eventos escucha y emite, y qué **no** puede hacer.
2. Lee `supabase/functions/_shared/contrato.ts` (Mision, Resultado, TipoEvento) y `_shared/agente.ts`.
3. Abre `supabase/functions/<agente>/index.ts`: hay un stub con `TODO(<dueño>)` paso a paso. Reemplázalo de a un paso.

## 2. Forma del código

```ts
import { servirAgente } from "../_shared/agente.ts";
import { db } from "../_shared/supabase.ts";

servirAgente("bodega", async (mision) => {
  const { data, error } = await db().from("inventario").select("*").eq("material", mision.contexto.material);
  if (error) throw error;
  // ...cálculo...
  return {
    resumen: "Una frase para el jefe de obra.",
    datos: { /* números que usó */ },
    evidencia: ["inventario:acopio-a"],   // siempre: de dónde sale
    requierePersona: false,               // true si compra, libera, cambia stock oficial o reasigna
  };
});
```

- Cada tool del agente es una función pequeña con entrada y salida tipadas con Zod.
- Si usas LLM: salida estructurada (Zod), y si la confianza es baja → crea una fila en `preguntas` en vez de decidir.
- Registra en `auditoria` qué hiciste y por qué.

## 3. Límites

- No inventes cantidades: si no están en `necesidades` o en las cubicaciones, pregunta.
- Comprar, liberar faenas, cambiar el stock oficial o reasignar cuadrillas → `requierePersona: true`.
- La cámara nunca identifica personas.

## 4. Prueba antes de decir «listo»

```bash
npx -y deno@2 check supabase/functions/<agente>/index.ts
npx supabase functions serve <agente> --env-file .env
curl -X POST http://localhost:54321/functions/v1/<agente> -H "Content-Type: application/json" \
  -d '{"casoId":"demo-1","agente":"<agente>","pedido":"faltante_previsto","contexto":{}}'
```

La respuesta debe validar como `Resultado`. Para la demo de la Obra A, `bodega` debe dar «faltan 20» con 130 en stock, 30 reservadas y 120 necesarias.

## 5. Sube

Usa `/subir`: rama propia, commit pequeño, PR. Nunca `push --force`, nunca `.env` ni claves.
