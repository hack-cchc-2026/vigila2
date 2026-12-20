// Site WhatsApp channel (Kapso) · owner: Matías (also runs field reports).
//
// Inputs:
//  - Kapso webhook: checks X-Webhook-Signature, classifies the message and replies on WhatsApp
//  - POST with a Mission (orchestrator): send a message, ask for a signature, daily report
// Never store phone numbers in the repo.
import { Mission, Result } from "../../contracts/mission.ts";
import { foremen, askAboutExit, warehouseReply } from "./inventory-link.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-webhook-signature, x-webhook-event, x-webhook-batch, x-idempotency-key",
};

const seen = new Set<string>();

function env(name: string): string {
  return Deno.env.get(name)?.trim() ?? "";
}

async function sign(body: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function textOf(payload: Record<string, unknown>): string {
  const message = (payload.message ?? {}) as Record<string, unknown>;
  const kapso = (message.kapso ?? {}) as Record<string, unknown>;
  const text = message.text as { body?: string } | undefined;
  if (text?.body) return text.body;
  if (typeof kapso.transcript === "string" && kapso.transcript) return kapso.transcript;
  if (typeof kapso.content === "string" && kapso.content) return kapso.content;
  return "";
}

function recipientOf(payload: Record<string, unknown>): { to?: string; recipient?: string } {
  const message = (payload.message ?? {}) as Record<string, unknown>;
  const conversation = (payload.conversation ?? {}) as Record<string, unknown>;
  const phone = String(conversation.phone_number ?? message.from ?? "").replace(/\D/g, "");
  if (phone) return { to: phone };
  const bsuid = String(conversation.business_scoped_user_id ?? message.from_user_id ?? "");
  if (bsuid) return { recipient: bsuid };
  return {};
}

function payloadsOf(body: Record<string, unknown>): Record<string, unknown>[] {
  if (body.batch === true && Array.isArray(body.data)) return body.data as Record<string, unknown>[];
  if (body.message) return [body];
  const meta: Record<string, unknown>[] = [];
  for (const entry of (body.entry as Array<Record<string, unknown>> | undefined) ?? []) {
    for (const change of (entry.changes as Array<Record<string, unknown>> | undefined) ?? []) {
      const value = (change.value ?? {}) as Record<string, unknown>;
      for (const message of (value.messages as Array<Record<string, unknown>> | undefined) ?? []) {
        meta.push({ message: message, conversation: { phone_number: message.from } });
      }
    }
  }
  return meta;
}

function classify(payload: Record<string, unknown>): "question" | "report" | "photo" | "empty" {
  const message = (payload.message ?? {}) as Record<string, unknown>;
  const question = textOf(payload);
  const t = question.toLowerCase();
  if (message.type === "image") return "photo";
  if (/aviso|error|mal instal|peligro|riesgo|duda/.test(t)) return "report";
  if (!question.trim() && (message.type === "audio" || message.type === "image")) return "empty";
  return "question";
}

function demoAnswer(question: string): string {
  const t = question.toLowerCase();
  if (!question.trim()) {
    return "Recibí tu mensaje. En esta demo respondo texto o una nota de voz transcrita. Prueba con «¿cómo vamos?».";
  }
  if (/informe|reporte|resumen del d[ií]a|parte/.test(t)) {
    return [
      "📋 Informe · demo Vigila2",
      "• Tabiquería piso 3 pide 120 planchas.",
      "• Hay 130 en stock y 30 reservadas: faltan 20.",
      "• Nada de esto reemplaza la firma del jefe de obra.",
    ].join("\n");
  }
  if (/firm|pendiente|aprob/.test(t)) return "✍️ Hay 1 pendiente de firma: OC de planchas para piso 3.";
  if (/falta|jueves|stock|alcanza|material|plancha/.test(t)) {
    return "🧱 Faltan 20 planchas para tabiquería del piso 3 (120 necesarias, 100 disponibles).";
  }
  if (/paro|detenid|parad/.test(t)) return "⏸ Demo: sin paros cargados en la base. Cuando esté el informe en vivo, esto sale de la obra.";
  if (/c[oó]mo vamos|c[oó]mo va|estado|qu[eé] tal|resumen/.test(t)) {
    return "🟡 Así vamos: faltan 20 planchas para el piso 3. Pregunta «informe del día» o «¿qué falta?».";
  }
  return "Puedo responder: «¿cómo vamos?», «informe del día», «¿qué falta?», «¿qué tengo por firmar?» o un aviso de obra.";
}

async function answerQuestion(question: string): Promise<string> {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_ANON_KEY");
  if (url && key) {
    try {
      const r = await fetch(`${url}/functions/v1/reporting`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ question }),
      });
      if (r.ok) {
        const data = await r.json() as { text?: string; texto?: string }; // lang-ok: legacy reporting reply
        if (data.text) return data.text;
        if (data.texto) return data.texto;
      }
    } catch {
      // Live report unavailable: answer with the demo.
    }
  }
  return demoAnswer(question);
}

async function replyTo(payload: Record<string, unknown>): Promise<string> {
  const kind = classify(payload);
  if (kind === "photo") {
    return "📷 Recibí la foto. Si es una guía o un vale, escribe material y cantidad para que Bodega lo registre. Si es un aviso, cuéntame qué pasó y dónde.";
  }
  if (kind === "report") {
    return "⚠️ Recibí el aviso. Queda para Aviso a tiempo: qué pasó, dónde y si hay peligro. No se arma un ranking de personas.";
  }
  if (kind === "empty") {
    return "Recibí el audio o la foto. Si no hay transcripción, escríbeme «¿cómo vamos?» o el aviso en texto.";
  }
  return await answerQuestion(textOf(payload));
}

async function sendWhatsApp(recipient: { to?: string; recipient?: string }, text: string) {
  const apiKey = env("KAPSO_API_KEY");
  const phoneId = env("KAPSO_PHONE_NUMBER_ID");
  if (!apiKey || !phoneId) throw new Error("Faltan KAPSO_API_KEY o KAPSO_PHONE_NUMBER_ID");
  if (!recipient.to && !recipient.recipient) throw new Error("El mensaje no trae destinatario");

  const body: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    type: "text",
    text: { preview_url: false, body: text },
  };
  if (recipient.to) body.to = recipient.to;
  else body.recipient = recipient.recipient;

  const r = await fetch(`https://api.kapso.ai/meta/whatsapp/v24.0/${phoneId}/messages`, {
    method: "POST",
    headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const detail = await r.text();
    throw new Error(`Kapso no envió el mensaje (${r.status}): ${detail.slice(0, 240)}`);
  }
  return await r.json();
}

async function handleWebhook(req: Request, raw: string): Promise<Response> {
  const secret = env("KAPSO_WEBHOOK_SECRET");
  const signature = req.headers.get("x-webhook-signature") ?? "";
  if (!secret) return new Response("Falta KAPSO_WEBHOOK_SECRET", { status: 500, headers: cors });
  const expected = await sign(raw, secret);
  if (!safeEqual(expected, signature)) return new Response("Firma inválida", { status: 401, headers: cors });

  const idem = req.headers.get("x-idempotency-key");
  if (idem && seen.has(idem)) return new Response("OK", { status: 200, headers: cors });
  if (idem) seen.add(idem);

  const event = req.headers.get("x-webhook-event") ?? "";
  const body = JSON.parse(raw || "{}") as Record<string, unknown>;
  if (event && event !== "whatsapp.message.received" && !body.entry) {
    return new Response("OK", { status: 200, headers: cors });
  }

  for (const payload of payloadsOf(body)) {
    const message = (payload.message ?? {}) as Record<string, unknown>;
    const kapso = (message.kapso ?? {}) as Record<string, unknown>;
    if (kapso.direction && kapso.direction !== "inbound") continue;
    const recipient = recipientOf(payload);
    const text = (message.text as { body?: unknown } | undefined)?.body;
    const sender = String(message.from ?? "").replace(/\D/g, "") || recipient.to;
    const warehouseAnswer = message.type === "text" && typeof text === "string" && sender === recipient.to
      ? await warehouseReply(sender, text)
      : null;
    const reply = warehouseAnswer ?? await replyTo(payload);
    await sendWhatsApp(recipient, reply);
  }
  return new Response("OK", { status: 200, headers: cors });
}

async function handleMission(req: Request, raw: string): Promise<Response> {
  let json: unknown = null;
  try {
    json = JSON.parse(raw || "null");
  } catch {
    json = null;
  }
  const parsed = Mission.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400, headers: cors });
  if (parsed.data.agent !== "whatsapp") {
    return Response.json({ error: "Esta función es 'whatsapp'" }, { status: 400, headers: cors });
  }

  const request = parsed.data.request;
  const ctx = parsed.data.context;
  if (request === "verify_simulated_exit") {
    return await askAboutExit(parsed.data, req, sendWhatsApp);
  }
  if (request === "notify_shortage") {
    const token = env("INVENTORY_LINK_TOKEN");
    if (!token || token.length < 32 || req.headers.get("x-inventory-token") !== token) {
      return new Response(null, { status: 403, headers: cors });
    }
    const text = String(ctx.texto ?? "").trim(); // lang-ok: context key sent by case-management
    if (text.length < 8) return Response.json({ error: "Falta el texto de la alerta" }, { status: 400, headers: cors });
    const recipients = foremen();
    let sent = 0;
    for (const to of recipients) {
      try {
        await sendWhatsApp({ to }, text);
        sent++;
      } catch {
        // One unreachable recipient does not cancel the alert for the others.
      }
    }
    return Response.json(Result.parse({
      caseId: parsed.data.caseId,
      agent: "whatsapp",
      summary: sent ? "Alerta de Bodega enviada por WhatsApp." : "Alerta de Bodega sin envío por WhatsApp.",
      data: { enviado: sent > 0, destinatarios: sent }, // lang-ok: read by case-management (serve.ts)
      evidence: ["whatsapp"],
      humanAction: "none",
    }), { headers: cors });
  }
  if (request === "send_whatsapp" || request === "daily_report" || request === "report_sent") {
    const text = String(ctx.texto ?? ctx.pregunta ?? "Informe del día"); // lang-ok: Mission context keys
    const to = String(ctx.to ?? "").replace(/\D/g, "");
    const reply = text.length > 3 ? await answerQuestion(text) : text;
    await sendWhatsApp({ to }, reply);
    const result = Result.parse({
      caseId: parsed.data.caseId,
      agent: "whatsapp",
      summary: "Mensaje enviado por WhatsApp.",
      data: { enviado: true, pedido: request }, // lang-ok: Result.data keys
      evidence: ["whatsapp"],
      humanAction: "none",
    });
    return Response.json(result, { headers: cors });
  }

  const result = Result.parse({
    caseId: parsed.data.caseId,
    agent: "whatsapp",
    summary: "Capataz respondió por WhatsApp: el pallet fue al piso 2 (demo).",
    data: { tipo: "respuesta", texto: "Piso 2" }, // lang-ok: Result.data keys
    evidence: ["whatsapp"],
    humanAction: "none",
  });
  return Response.json(result, { headers: cors });
}

export function serveWhatsApp() {
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method === "GET") {
    return Response.json({
      ok: true,
      kapso: Boolean(env("KAPSO_API_KEY") && env("KAPSO_PHONE_NUMBER_ID") && env("KAPSO_WEBHOOK_SECRET")),
    }, { headers: cors });
  }
  if (req.method !== "POST") return new Response("Usa POST", { status: 405, headers: cors });

  const raw = await req.text();
  const isWebhook = Boolean(req.headers.get("x-webhook-signature") || req.headers.get("x-webhook-event"));
  try {
    if (isWebhook) return await handleWebhook(req, raw);
    return await handleMission(req, raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500, headers: cors });
  }
});
}
