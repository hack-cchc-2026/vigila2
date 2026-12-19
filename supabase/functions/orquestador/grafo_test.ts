// Prueba que el grafo corre en Deno (riesgo del plan maestro §6): reparte, junta y pausa para la firma.
//   npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/orquestador/
// (--allow-sys: LangSmith lee la carpeta del usuario; revisar que la Edge Function lo permita al desplegar)
import { Command } from "npm:@langchain/langgraph@^1";
import type { Mision, Resultado } from "../_shared/contrato.ts";
import { crearGrafo } from "./grafo.ts";

const falso = (m: Mision): Promise<Resultado> =>
  Promise.resolve({
    casoId: m.casoId,
    agente: m.agente,
    resumen: m.agente === "bodega" ? "Faltan 20 planchas (demo)." : "Tabiquería piso 3 en riesgo (demo).",
    datos: {},
    evidencia: ["demo"],
    requierePersona: m.agente === "bodega",
  });

function igual(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperaba ${JSON.stringify(b)}, llegó ${JSON.stringify(a)}`);
}

Deno.test("salida_confirmada → bodega + restricciones en paralelo, pausa en la firma y retoma", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY"); // sin red: consolida juntando resúmenes
  const grafo = crearGrafo(falso);
  const cfg = { configurable: { thread_id: "demo-1" } };

  const r1 = await grafo.invoke({ casoId: "demo-1", tipo: "salida_confirmada", datos: {} }, cfg);
  igual(r1.resultados.map((r: Resultado) => r.agente).sort(), ["bodega", "restricciones"]);
  const pausa = (await grafo.getState(cfg)).tasks.flatMap((t) => t.interrupts);
  igual(pausa.length, 1);

  const r2 = await grafo.invoke(new Command({ resume: "aprobada" }), cfg);
  igual(r2.decision, "aprobada");
});

Deno.test("evento sin firma termina solo", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const grafo = crearGrafo(falso);
  const r = await grafo.invoke({ casoId: "demo-2", tipo: "faltante_previsto", datos: {} }, { configurable: { thread_id: "demo-2" } });
  igual(r.decision, "no_requiere");
});

Deno.test("un segundo evento del mismo caso parte limpio: sin resultados ni firma heredados", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const grafo = crearGrafo(falso);
  const cfg = { configurable: { thread_id: "demo-3" } };
  await grafo.invoke({ casoId: "demo-3", tipo: "salida_confirmada", datos: {} }, cfg);
  await grafo.invoke(new Command({ resume: "aprobada" }), cfg);

  const r = await grafo.invoke({ casoId: "demo-3", tipo: "salida_confirmada", datos: {} }, cfg);
  igual(r.resultados.length, 2);
  igual(r.decision, null);
  igual((await grafo.getState(cfg)).tasks.flatMap((t) => t.interrupts).length, 1);
});
