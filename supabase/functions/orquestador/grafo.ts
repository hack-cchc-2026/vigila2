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
  resultados: Annotation<Resultado[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  voz: Annotation<string>,
  decision: Annotation<string | null>({ reducer: (_a, b) => b, default: () => null }),
});
type Estado = typeof Estado.State;

export function crearGrafo(llamar: (m: Mision) => Promise<Resultado> = llamarHttp) {
  return new StateGraph(Estado)
    .addNode("agente", async (s: { mision: Mision }) => ({ resultados: [await llamar(s.mision)] }))
    .addNode("consolidar", async (s: Estado) => {
      const resumenes = s.resultados.map((r) => `${r.agente}: ${r.resumen}`).join("\n");
      const voz = hayLLM()
        ? await redactar({
          sistema: "Eres el orquestador. Juntas lo que dicen los agentes en un solo mensaje para el jefe de obra.",
          pedido: `Evento: ${s.tipo}\nLo que dicen los agentes:\n${resumenes}\n\nEscribe 2 o 3 líneas: qué pasa, qué propones y si hace falta su firma.`,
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
    .addConditionalEdges(START, (s: Estado) => {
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
