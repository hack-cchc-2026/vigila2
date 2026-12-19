import { Annotation, END, interrupt, MemorySaver, Send, START, StateGraph } from "npm:@langchain/langgraph@^1";
import type { Mission, Result, EventType } from "../../../contracts/mission.ts";
import { hayLLM, redactar } from "../../../infrastructure/model.ts";
import { callAgent as callHttp, ROUTE } from "./router.ts";

const State = Annotation.Root({
  caseId: Annotation<string>,
  type: Annotation<EventType>,
  data: Annotation<Record<string, unknown>>,
  results: Annotation<Result[], Result[] | null>({ reducer: (a, b) => (b === null ? [] : a.concat(b)), default: () => [] }),
  voice: Annotation<string>,
  decision: Annotation<string | null>({ reducer: (_a, b) => b, default: () => null }),
});
type State = typeof State.State;

export function crearGrafo(call: (m: Mission) => Promise<Result> = callHttp) {
  return new StateGraph(State)
    .addNode("start", () => ({ results: null, voice: "", decision: null }))
    .addNode("agent", async (s: { mission: Mission }) => ({ results: [await call(s.mission)] }))
    .addNode("consolidate", async (s: State) => {
      if (!s.results.length) return { voice: "Ningún agente tiene algo que decir sobre este evento." };
      const lines = s.results.map((r) => `${r.agent}${r.humanAction === "approval" ? " (requiere firma)" : ""}: ${r.summary}`).join("\n");
      const signature = s.results.some((r) => r.humanAction === "approval") ? "Hace falta su firma: dilo." : "No hace falta su firma: no la pidas.";
      const voice = hayLLM()
        ? await redactar({
          sistema: "Eres el orquestador. Juntas lo que dicen los agentes en un solo mensaje para el jefe de obra.",
          request: `Evento: ${s.type}\nLo que dicen los agentes:\n${lines}\n\nEscribe 2 o 3 líneas: qué pasa y qué propones. ${signature}`,
          esfuerzo: "low",
        })
        : s.results.map((r) => r.summary).join(" · ");
      return { voice };
    })
    .addNode("signature", (s: State) => {
      if (!s.results.some((r) => r.humanAction === "approval")) return { decision: "no_requiere" };
      const decision = interrupt({ caseId: s.caseId, summary: s.voice, proposal: s.results });
      return { decision: String(decision) };
    })
    .addEdge(START, "start")
    .addConditionalEdges("start", (s: State) => {
      const agents = ROUTE[s.type] ?? [];
      if (!agents.length) return "consolidate";
      return agents.map((agent) =>
        new Send("agent", { mission: { caseId: s.caseId, agent, request: s.type, context: s.data } })
      );
    }, ["agent", "consolidate"])
    .addEdge("agent", "consolidate")
    .addEdge("consolidate", "signature")
    .addEdge("signature", END)
    .compile({ checkpointer: new MemorySaver() });
}
