import { equal } from "node:assert/strict";
import { Command } from "npm:@langchain/langgraph@^1";
import { crearGrafo } from "../../orquestador/grafo.ts";
import { resolver } from "../aplicacion/resolver.ts";
import { demo } from "../infraestructura/demo.ts";

Deno.test("guía parcial → Bodega → el orquestador espera la firma por las 8 restantes", async () => {
  Deno.env.delete("ANTHROPIC_API_KEY");
  const datos = {
    ...demo,
    movimientos: [{
      id: "g1",
      material: demo.inventario[0].material,
      zona_id: "acopio-a",
      cantidad: 12,
      origen: "guia",
      confirmado: true,
      evidencia: ["guia:1"],
      creado: "2027-12-15T12:00:00Z",
    }],
  };
  const grafo = crearGrafo(async (mision) => {
    equal(mision.agente, "bodega");
    const r = await resolver(mision, () => Promise.resolve(datos));
    return { ...r, agente: mision.agente, casoId: mision.casoId };
  });
  const casoId = "demo-firma";
  const config = { configurable: { thread_id: casoId } };
  const resultado = await grafo.invoke({
    casoId,
    tipo: "guia_recibida",
    datos: { movimientoId: "g1", prepararPedido: true },
  }, config);
  equal(resultado.resultados[0].datos.faltan, 8);
  const pausa = (await grafo.getState(config)).tasks.flatMap((t) => t.interrupts);
  equal(pausa.length, 1);
  const final = await grafo.invoke(new Command({ resume: "rechazada" }), config);
  equal(final.decision, "rechazada");
  equal(datos.inventario[0].stock, 130);
});
