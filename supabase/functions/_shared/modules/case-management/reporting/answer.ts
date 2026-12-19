// Reporting answers "¿cómo vamos?" from the database. WhatsApp and voice call this.
// POST { "question": "¿cómo vamos?" } → { "text": "...", "data": {...} }
import { db } from "../../../infrastructure/supabase.ts";
import { readInventory } from "../../inventory/infrastructure/repository.ts";
import { proyectar } from "../../inventory/domain/shortages.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};

async function status() {
  const sb = db();
  const [constraints, reports, approvals, zones] = await Promise.all([
    sb.from("constraints").select("status, description, required_on"),
    sb.from("field_reports").select("status, what, danger"),
    sb.from("approvals").select("summary, decision").is("decision", null),
    sb.from("zones").select("id, name, status"),
  ]);
  for (const r of [constraints, reports, approvals, zones]) if (r.error) throw r.error;

  let shortages: { description: string; missing: number; material: string; date: string }[] = [];
  try {
    const inventory = await readInventory();
    const projection = proyectar(inventory, {});
    shortages = projection.proyecciones
      .filter((p) => p.faltan > 0)
      .map((p) => ({ description: p.descripcion, missing: p.faltan, material: p.material, date: p.fecha }));
  } catch {
    shortages = [];
  }

  return {
    restricciones: {
      total: constraints.data!.length,
      abiertas: constraints.data!.filter((r) => r.status === "open").length,
      enRiesgo: constraints.data!.filter((r) => r.status === "at_risk").length,
      liberadas: constraints.data!.filter((r) => r.status === "released").length,
    },
    avisosAbiertos: reports.data!.filter((a) => a.status !== "closed"),
    porFirmar: approvals.data!,
    faltantes: shortages,
    rojas: zones.data!.filter((z) => z.status === "red").map((z) => z.name),
    amarillas: zones.data!.filter((z) => z.status === "yellow").map((z) => z.name),
  };
}

function draft(question: string, e: Awaited<ReturnType<typeof status>>): string {
  const t = question.toLowerCase();
  if (/firm|pendiente|aprob/.test(t)) {
    return e.porFirmar.length ? `✍️ Tienes ${e.porFirmar.length} por firmar:\n${e.porFirmar.map((a) => `• ${a.summary}`).join("\n")}` : "✅ Nada pendiente de firma.";
  }
  if (/falta|material|stock|alcanza/.test(t)) {
    return e.faltantes.length
      ? `🧱 Faltantes previstos:\n${e.faltantes.map((f) => `• ${f.description}: faltan ${f.missing} (${f.material}) para el ${f.date}`).join("\n")}`
      : "✅ Con el stock actual alcanza para lo programado.";
  }
  const r = e.restricciones;
  const lines = [
    `${e.rojas.length ? "🔴" : e.amarillas.length ? "🟡" : "🟢"} Así vamos:`,
    `• Restricciones: ${r.liberadas}/${r.total} liberadas, ${r.enRiesgo} en riesgo, ${r.abiertas} abiertas.`,
    e.rojas.length ? `• En rojo: ${e.rojas.join(", ")}.` : "",
    e.amarillas.length ? `• En riesgo: ${e.amarillas.join(", ")}.` : "",
    e.faltantes.length ? `• Faltan: ${e.faltantes.map((f) => `${f.missing} ${f.material}`).join("; ")}.` : "• Sin faltantes previstos.",
    e.avisosAbiertos.length ? `• Avisos abiertos: ${e.avisosAbiertos.length}${e.avisosAbiertos.some((a) => a.danger) ? " (hay de peligro)" : ""}.` : "",
    e.porFirmar.length ? `• Por firmar: ${e.porFirmar.length}.` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export function answer() {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    try {
      const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
      const question = String(body.question ?? body.pregunta ?? "¿cómo vamos?");
      const e = await status();
      return Response.json({ text: draft(question, e), data: e }, { headers: cors });
    } catch (err) {
      return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500, headers: cors });
    }
  });
}
