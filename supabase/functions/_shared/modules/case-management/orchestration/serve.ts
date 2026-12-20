// Case management v0: receive an event, call agents in parallel, join results.
// A question creates a question row. Only humanAction "approval" opens an approval.
import { EventType } from "../../../contracts/mission.ts";
import { db } from "../../../infrastructure/supabase.ts";
import { callAgent, ROUTE } from "./router.ts";
import { publishShortageAlerts, type AlertStore, type Shortage } from "../application/shortage-alerts.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: cors });
}

function shortageStore(): AlertStore {
  const sb = db();
  return {
    async findOpen(caseId) {
      const { data, error } = await sb
        .from("questions")
        .select("id, case_id, text")
        .eq("case_id", caseId)
        .is("answer", null)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async create({ caseId, zoneId, text }) {
      const { error } = await sb.from("questions").insert({
        agent: "inventory",
        zone_id: zoneId,
        text,
        options: ["Enterado"],
        case_id: caseId,
      });
      if (error) throw error;
    },
    async answer(id, answer) {
      const { data, error } = await sb
        .from("questions")
        .update({ answer, answered_at: new Date().toISOString() })
        .eq("id", id)
        .is("answer", null)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  };
}

async function forecastShortages(): Promise<Shortage[]> {
  const caseId = crypto.randomUUID();
  const result = await callAgent({
    caseId,
    agent: "inventory",
    request: "forecast_shortages",
    context: {},
  });
  const rows = Array.isArray(result.data.proyecciones) ? result.data.proyecciones : [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const faltan = Number(item.faltan);
    const necesita = Number(item.necesita);
    const disponible = Number(item.disponible);
    if (![faltan, necesita, disponible].every((n) => Number.isFinite(n))) return [];
    return [{
      actividad: String(item.actividad ?? ""),
      descripcion: String(item.descripcion ?? ""),
      destino: typeof item.destino === "string" ? item.destino : null,
      fecha: String(item.fecha ?? ""),
      material: String(item.material ?? ""),
      unidad: String(item.unidad ?? ""),
      necesita,
      disponible,
      faltan,
    }];
  });
}

async function notifyWhatsApp(text: string) {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  const token = Deno.env.get("INVENTORY_LINK_TOKEN")?.trim();
  if (!url || !key || !token) return false;
  const response = await fetch(`${url}/functions/v1/whatsapp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      "x-inventory-token": token,
    },
    body: JSON.stringify({
      caseId: crypto.randomUUID(),
      agent: "whatsapp",
      request: "notify_shortage",
      context: { texto: text },
    }),
  });
  if (!response.ok) return false;
  const body = await response.json().catch(() => null) as { data?: { enviado?: boolean } } | null;
  return Boolean(body?.data?.enviado);
}

async function notifyShortages() {
  const created = await publishShortageAlerts(await forecastShortages(), shortageStore(), notifyWhatsApp);
  return json({ created, evidence: created.map((id) => `question:${id}`) });
}

async function answerQuestion(body: Record<string, unknown>) {
  const id = String(body.id ?? "");
  const answer = String(body.answer ?? "").trim();
  if (!id || !answer) return json({ error: "Falta la pregunta o la respuesta" }, 400);
  const updated = await shortageStore().answer(id, answer);
  return updated ? json({ ok: true }) : json({ error: "La pregunta ya no está abierta" }, 409);
}

export function serveCaseManagement() {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return json({ error: "Use POST" }, 405);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (body?.request === "notify_shortages") {
      try {
        return await notifyShortages();
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : String(err) }, 500);
      }
    }
    if (body?.request === "answer_question") {
      try {
        return await answerQuestion(body);
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : String(err) }, 500);
      }
    }

    const event = (body?.record ?? body) as Record<string, unknown> | null;
    const type = EventType.safeParse(event?.type ?? event?.tipo);
    if (!type.success) return json({ error: "unknown event type" }, 400);

    const caseId: string = String(event?.case_id ?? event?.caso_id ?? crypto.randomUUID());
    const agents = ROUTE[type.data] ?? [];
    const results = await Promise.all(
      agents.map((agent) =>
        callAgent({ caseId, agent, request: type.data, context: (event?.data ?? event?.datos ?? {}) as Record<string, unknown> })
      ),
    );

    const supabase = db();
    await supabase.from("audit_log").insert(
      results.map((r) => ({
        agent: r.agent,
        case_id: caseId,
        action: type.data,
        data: r.data,
        because: r.summary,
      })),
    );

    const questions = results.filter((r) => r.humanAction === "question");
    if (questions.length) {
      await supabase.from("questions").insert(
        questions.map((r) => ({
          agent: r.agent,
          zone_id: typeof r.data.zone === "string" ? r.data.zone : null,
          text: r.summary,
          options: ["Piso 2", "Piso 3", "Otro"],
          case_id: caseId,
        })),
      );
    }

    if (results.some((r) => r.humanAction === "approval")) {
      await supabase.from("approvals").insert({
        case_id: caseId,
        summary: results.map((r) => r.summary).join(" · "),
        proposal: { results },
      });
    }
    return json({ caseId, results });
  });
}
