// Orquestador · Dueño: todo el equipo
// Ver ideas/plan-maestro.md §4 (ficha 0).
//
// Versión 0 (para integrar desde la hora 1): recibe un evento, llama a los agentes
// en paralelo, junta los resultados y deja una aprobación si alguno la pide.
// TODO(equipo): reemplazar por un StateGraph de LangGraph.js con checkpointer Postgres
// e interrupt() para la firma. Probar en la hora 0 que corre en Edge Functions;
// si no, plan B: servidor Node en apps/orquestador con el mismo código.
import { Agente, Mision, Resultado, TipoEvento } from "../_shared/contrato.ts";
import { db } from "../_shared/supabase.ts";

// Qué agentes se llaman para cada evento (una sola voz: solo los necesarios)
const RUTA: Partial<Record<TipoEvento, Agente[]>> = {
  foto_acopio: ["vigia"],
  salida_confirmada: ["bodega", "restricciones"],
  guia_recibida: ["bodega"],
  faltante_previsto: ["restricciones"],
  whatsapp_recibido: ["whatsapp"],
  documento_escaneado: ["bodega"],
  aviso_recibido: ["aviso"],
  reunion_semanal: ["restricciones", "bodega"],
};

async function llamar(m: Mision): Promise<Resultado> {
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/${m.agente}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify(m),
  });
  return Resultado.parse(await res.json());
}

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
