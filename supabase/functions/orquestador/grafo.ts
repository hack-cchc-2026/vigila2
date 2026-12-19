// Orquestador con LangGraph.js · Dueño: todo el equipo
//
//   evento ──► repartir ──Send──► agente (uno por cada agente de RUTA, en paralelo)
//                                   │
//                                   ▼
//                              consolidar (una sola voz; con Claude si hay ANTHROPIC_API_KEY)
//                                   │
//                                   ▼
//                                 firma ── interrupt() si algún agente pide persona ──► fin
//
// La firma pausa el grafo; se retoma con `new Command({ resume: "aprobada" | "rechazada" })`
// y el mismo thread_id (= casoId). Para que la pausa sobreviva entre llamadas a la Edge Function
// falta el checkpointer Postgres (TODO equipo); por ahora MemorySaver, que sirve en una misma ejecución.
import { Annotation, END, interrupt, MemorySaver, Send, START, StateGraph } from "npm:@langchain/langgraph@^1";
import type { Mision, Resultado, TipoEvento } from "../_shared/contrato.ts";
import { hayLLM, redactar } from "../_shared/llm.ts";
import { llamar as llamarHttp, RUTA } from "./ruta.ts";

const Estado = Annotation.Root({
  casoId: Annotation<string>,
  tipo: Annotation<TipoEvento>,
  datos: Annotation<Record<string, unknown>>,
  // null vacía la lista: cada evento nuevo parte limpio aunque use el mismo hilo (= caso)
  resultados: Annotation<Resultado[], Resultado[] | null>({ reducer: (a, b) => (b === null ? [] : a.concat(b)), default: () => [] }),
  voz: Annotation<string>,
  decision: Annotation<string | null>({ reducer: (_a, b) => b, default: () => null }),
});
type Estado = typeof Estado.State;

export function crearGrafo(llamar: (m: Mision) => Promise<Resultado> = llamarHttp) {
  return new StateGraph(Estado)
    // un evento nuevo no hereda los resultados ni la firma del evento anterior del mismo caso
    .addNode("inicio", () => ({ resultados: null, voz: "", decision: null }))
    .addNode("agente", async (s: { mision: Mision }) => ({ resultados: [await llamar(s.mision)] }))
    .addNode("consolidar", async (s: Estado) => {
      if (!s.resultados.length) return { voz: "Ningún agente tiene algo que decir sobre este evento." };
      // si hace falta la firma lo decide el código (nodo «firma»); al modelo se le dice, no lo adivina
      const resumenes = s.resultados.map((r) => `${r.agente}${r.requierePersona ? " (requiere firma)" : ""}: ${r.resumen}`).join("\n");
      const firma = s.resultados.some((r) => r.requierePersona) ? "Hace falta su firma: dilo." : "No hace falta su firma: no la pidas.";
      const voz = hayLLM()
        ? await redactar({
          sistema: "Eres el orquestador. Juntas lo que dicen los agentes en un solo mensaje para el jefe de obra.",
          pedido: `Evento: ${s.tipo}\nLo que dicen los agentes:\n${resumenes}\n\nEscribe 2 o 3 líneas: qué pasa y qué propones. ${firma}`,
          esfuerzo: "low",
        })
        : s.resultados.map((r) => r.resumen).join(" · ");
      return { voz };
    })
    .addNode("firma", (s: Estado) => {
      if (!s.resultados.some((r) => r.requierePersona)) return { decision: "no_requiere" };
      const decision = interrupt({ casoId: s.casoId, resumen: s.voz, propuesta: s.resultados });
      return { decision: String(decision) };
    })
    .addEdge(START, "inicio")
    .addConditionalEdges("inicio", (s: Estado) => {
      const agentes = RUTA[s.tipo] ?? [];
      if (!agentes.length) return "consolidar";
      return agentes.map((agente) =>
        new Send("agente", { mision: { casoId: s.casoId, agente, pedido: s.tipo, contexto: s.datos } })
      );
    }, ["agente", "consolidar"])
    .addEdge("agente", "consolidar")
    .addEdge("consolidar", "firma")
    .addEdge("firma", END)
    .compile({ checkpointer: new MemorySaver() });
}
