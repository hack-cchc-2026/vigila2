// Orquestador · Dueño: todo el equipo
// Ver ideas/plan-maestro.md §4 (ficha 0).
//
// Versión 0 (para integrar desde la hora 1): recibe un evento, llama a los agentes
// en paralelo, junta los resultados y deja una aprobación si alguno la pide.
// Siguiente versión: grafo.ts (StateGraph de LangGraph.js con interrupt() para la firma),
// probado en Deno (ver grafo_test.ts).
// TODO(equipo): checkpointer Postgres para que la firma sobreviva entre llamadas; luego
// cambiar este Deno.serve por el grafo. Plan B si no corre en Edge: servidor Node en apps/orquestador.
import { TipoEvento } from "../_shared/contrato.ts";
import { db } from "../_shared/supabase.ts";
import { llamar, RUTA } from "./ruta.ts";

Deno.serve(async (req) => {
  const body = await req.json().catch(() => null);
  // Acepta el payload del database webhook ({ record }) o un evento directo
  const evento = body?.record ?? body;
  const tipo = TipoEvento.safeParse(evento?.tipo);
  if (!tipo.success) return Response.json({ error: "tipo de evento desconocido" }, { status: 400 });

  const casoId: string = evento.caso_id ?? crypto.randomUUID();
  const agentes = RUTA[tipo.data] ?? [];
  const resultados = await Promise.all(
    agentes.map((agente) => llamar({ casoId, agente, pedido: tipo.data, contexto: evento.datos ?? {} })),
  );

  const supabase = db();
  await supabase.from("auditoria").insert(
    resultados.map((r) => ({ agente: r.agente, caso_id: casoId, accion: tipo.data, datos: r.datos, porque: r.resumen })),
  );
  if (resultados.some((r) => r.requierePersona)) {
    await supabase.from("aprobaciones").insert({
      caso_id: casoId,
      resumen: resultados.map((r) => r.resumen).join(" · "),
      propuesta: { resultados },
    });
  }
  return Response.json({ casoId, resultados });
});
