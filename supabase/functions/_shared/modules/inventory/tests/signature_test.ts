import { equal } from "node:assert/strict";
import { Command } from "npm:@langchain/langgraph@^1";
import { crearGrafo } from "../../case-management/orchestration/graph.ts";
import { resolve } from "../application/resolve.ts";
import { demo } from "../infrastructure/demo.ts";

Deno.test("guía parcial → Bodega → el orquestador espera la firma por las 8 restantes", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const data = {
    ...demo,
    movimientos: [{
      id: "g1",
      material: demo.inventario[0].material,
      zone_id: "acopio-a",
      cantidad: 12,
      origen: "guia",
      confirmado: true,
      confirmadoEn: "2027-12-15T12:05:00Z",
      evidence: ["guia:1"],
      creado: "2027-12-15T12:00:00Z",
    }],
  };
  const graph = crearGrafo(async (mission) => {
    equal(mission.agent, "inventory");
    const r = await resolve(mission, () => Promise.resolve(data));
    return { ...r, agent: mission.agent, caseId: mission.caseId };
  });
  const caseId = "demo-firma";
  const config = { configurable: { thread_id: caseId } };
  const result = await graph.invoke({
    caseId,
    type: "delivery_note_received",
    data: { movimientoId: "g1", prepararPedido: true },
  }, config);
  equal(result.results[0].data.faltan, 8);
  const pause = (await graph.getState(config)).tasks.flatMap((t) => t.interrupts);
  equal(pause.length, 1);
  const final = await graph.invoke(new Command({ resume: "rechazada" }), config);
  equal(final.decision, "rechazada");
  equal(data.inventario[0].stock, 130);
});
