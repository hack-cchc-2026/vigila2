import { Command } from "npm:@langchain/langgraph@^1";
import type { Mission, Result } from "../../../contracts/mission.ts";
import { crearGrafo } from "./graph.ts";
import { ROUTE } from "./router.ts";
import { Agent, EventType } from "../../../contracts/mission.ts";

const fake = (m: Mission): Promise<Result> =>
  Promise.resolve({
    caseId: m.caseId,
    agent: m.agent,
    summary: m.agent === "inventory" ? "Faltan 20 planchas (demo)." : "Tabiquería piso 3 en riesgo (demo).",
    data: {},
    evidence: ["demo"],
    humanAction: m.agent === "inventory" ? "approval" : "none",
  });

function equal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperaba ${JSON.stringify(b)}, llegó ${JSON.stringify(a)}`);
}

Deno.test("outbound_movement_confirmed → inventory + planning in parallel, pause for signature and resume", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const graph = crearGrafo(fake);
  const cfg = { configurable: { thread_id: "demo-1" } };

  const r1 = await graph.invoke({ caseId: "demo-1", type: "outbound_movement_confirmed", data: {} }, cfg);
  equal(r1.results.map((r: Result) => r.agent).sort(), ["inventory", "planning"]);
  const pause = (await graph.getState(cfg)).tasks.flatMap((t) => t.interrupts);
  equal(pause.length, 1);

  const r2 = await graph.invoke(new Command({ resume: "aprobada" }), cfg);
  equal(r2.decision, "aprobada");
});

Deno.test("event without signature ends alone", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const graph = crearGrafo(fake);
  const r = await graph.invoke({ caseId: "demo-2", type: "shortage_forecast", data: {} }, { configurable: { thread_id: "demo-2" } });
  equal(r.decision, "no_requiere");
});

Deno.test("a second event of the same case starts clean", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const graph = crearGrafo(fake);
  const cfg = { configurable: { thread_id: "demo-3" } };
  await graph.invoke({ caseId: "demo-3", type: "outbound_movement_confirmed", data: {} }, cfg);
  await graph.invoke(new Command({ resume: "aprobada" }), cfg);

  const r = await graph.invoke({ caseId: "demo-3", type: "outbound_movement_confirmed", data: {} }, cfg);
  equal(r.results.length, 2);
  equal(r.decision, null);
  equal((await graph.getState(cfg)).tasks.flatMap((t) => t.interrupts).length, 1);
});

Deno.test("an inventory question does not open an approval", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const graph = crearGrafo((m) =>
    Promise.resolve({
      caseId: m.caseId,
      agent: m.agent,
      summary: "¿A qué piso fue?",
      data: { zone: "acopio-a" },
      evidence: ["demo"],
      humanAction: "question",
    })
  );
  const r = await graph.invoke({ caseId: "demo-q", type: "delivery_note_received", data: {} }, { configurable: { thread_id: "demo-q" } });
  equal(r.decision, "no_requiere");
});

Deno.test("routes only use live events and agents (camera and scanner events were retired)", () => {
  for (const [event, agents] of Object.entries(ROUTE)) {
    EventType.parse(event);
    for (const a of agents ?? []) Agent.parse(a);
  }
  for (const retired of ["stockpile_photo", "outbound_movement_detected", "qr_read", "document_scanned"]) {
    equal(EventType.safeParse(retired).success, false);
  }
});
