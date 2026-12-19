// Informe · responde "¿cómo vamos?" con los datos de la base. Dueño: equipo (lo usan canal/WhatsApp y la voz).
// POST { "pregunta": "¿cómo vamos?" }  →  { "texto": "...", "datos": {...} }
// canal (Diego) lo llama cuando un mensaje de WhatsApp pide estado, informe o pendientes.
import { db } from "../_shared/supabase.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};

async function estado() {
  const sb = db();
  const [restr, avisos, aprob, inv, nec, zonas] = await Promise.all([
    sb.from("restricciones").select("estado, descripcion, fecha_requerida"),
    sb.from("avisos").select("estado, que, peligro"),
    sb.from("aprobaciones").select("resumen, decision").is("decision", null),
    sb.from("inventario").select("material, stock, reservado, unidad"),
    sb.from("necesidades").select("actividad, descripcion, material, cantidad, fecha"),
    sb.from("zonas").select("id, nombre, estado"),
  ]);
  for (const r of [restr, avisos, aprob, inv, nec, zonas]) if (r.error) throw r.error;

  const disponible = new Map<string, number>();
  for (const i of inv.data!) disponible.set(i.material, (disponible.get(i.material) ?? 0) + Number(i.stock) - Number(i.reservado));
  const faltantes = nec.data!
    .map((n) => ({ ...n, falta: Number(n.cantidad) - (disponible.get(n.material) ?? 0) }))
    .filter((n) => n.falta > 0);

  return {
    restricciones: {
      total: restr.data!.length,
      abiertas: restr.data!.filter((r) => r.estado === "abierta").length,
      enRiesgo: restr.data!.filter((r) => r.estado === "en_riesgo").length,
      liberadas: restr.data!.filter((r) => r.estado === "liberada").length,
    },
    avisosAbiertos: avisos.data!.filter((a) => a.estado !== "cerrado"),
    porFirmar: aprob.data!,
    faltantes,
    rojas: zonas.data!.filter((z) => z.estado === "rojo").map((z) => z.nombre),
    amarillas: zonas.data!.filter((z) => z.estado === "amarillo").map((z) => z.nombre),
  };
}

function redactar(pregunta: string, e: Awaited<ReturnType<typeof estado>>): string {
  const t = pregunta.toLowerCase();
  if (/firm|pendiente|aprob/.test(t)) {
    return e.porFirmar.length ? `✍️ Tienes ${e.porFirmar.length} por firmar:\n${e.porFirmar.map((a) => `• ${a.resumen}`).join("\n")}` : "✅ Nada pendiente de firma.";
  }
  if (/falta|material|stock|alcanza/.test(t)) {
    return e.faltantes.length
      ? `🧱 Faltantes previstos:\n${e.faltantes.map((f) => `• ${f.descripcion}: faltan ${f.falta} (${f.material}) para el ${f.fecha}`).join("\n")}`
      : "✅ Con el stock actual alcanza para lo programado.";
  }
  const r = e.restricciones;
  const lineas = [
    `${e.rojas.length ? "🔴" : e.amarillas.length ? "🟡" : "🟢"} Así vamos:`,
    `• Restricciones: ${r.liberadas}/${r.total} liberadas, ${r.enRiesgo} en riesgo, ${r.abiertas} abiertas.`,
    e.rojas.length ? `• En rojo: ${e.rojas.join(", ")}.` : "",
    e.amarillas.length ? `• En riesgo: ${e.amarillas.join(", ")}.` : "",
    e.faltantes.length ? `• Faltan: ${e.faltantes.map((f) => `${f.falta} ${f.material}`).join("; ")}.` : "• Sin faltantes previstos.",
    e.avisosAbiertos.length ? `• Avisos abiertos: ${e.avisosAbiertos.length}${e.avisosAbiertos.some((a) => a.peligro) ? " (hay de peligro)" : ""}.` : "",
    e.porFirmar.length ? `• Por firmar: ${e.porFirmar.length}.` : "",
  ];
  return lineas.filter(Boolean).join("\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { pregunta = "¿cómo vamos?" } = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const e = await estado();
    return Response.json({ texto: redactar(String(pregunta), e), datos: e }, { headers: cors });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500, headers: cors });
  }
});
