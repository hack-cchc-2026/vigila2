// Agent 6 · WhatsApp de la obra (Kapso) · Dueño: Matías (también lleva Aviso a tiempo)
// Ver ideas/plan-maestro.md §4 (ficha 6). Antes era la mitad de `canal`.
//
// Entradas:
//  - Webhook de Kapso: verifica X-Webhook-Signature, clasifica y responde por WhatsApp
//  - POST con una Misión (orquestador): enviar un mensaje, pedir una firma, reporte diario
// Nunca guardar números de teléfono en el repo.
import { Mission, Result } from "../../contracts/mission.ts";
import { capataces, preguntarSalida, respuestaBodega } from "./inventory-link.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-webhook-signature, x-webhook-event, x-webhook-batch, x-idempotency-key",
};

const vistos = new Set<string>();

function env(nombre: string): string {
  return Deno.env.get(nombre)?.trim() ?? "";
}

async function firmar(cuerpo: string, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secreto),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(cuerpo));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function textoDe(payload: Record<string, unknown>): string {
  const mensaje = (payload.message ?? {}) as Record<string, unknown>;
  const kapso = (mensaje.kapso ?? {}) as Record<string, unknown>;
  const texto = mensaje.text as { body?: string } | undefined;
  if (texto?.body) return texto.body;
  if (typeof kapso.transcript === "string" && kapso.transcript) return kapso.transcript;
  if (typeof kapso.content === "string" && kapso.content) return kapso.content;
  return "";
}

function destinoDe(payload: Record<string, unknown>): { to?: string; recipient?: string } {
  const mensaje = (payload.message ?? {}) as Record<string, unknown>;
  const conversacion = (payload.conversation ?? {}) as Record<string, unknown>;
  const telefono = String(conversacion.phone_number ?? mensaje.from ?? "").replace(/\D/g, "");
  if (telefono) return { to: telefono };
  const bsuid = String(conversacion.business_scoped_user_id ?? mensaje.from_user_id ?? "");
  if (bsuid) return { recipient: bsuid };
  return {};
}

function payloadsDe(body: Record<string, unknown>): Record<string, unknown>[] {
  if (body.batch === true && Array.isArray(body.data)) return body.data as Record<string, unknown>[];
  if (body.message) return [body];
  const meta: Record<string, unknown>[] = [];
  for (const entrada of (body.entry as Array<Record<string, unknown>> | undefined) ?? []) {
    for (const cambio of (entrada.changes as Array<Record<string, unknown>> | undefined) ?? []) {
      const valor = (cambio.value ?? {}) as Record<string, unknown>;
      for (const mensaje of (valor.messages as Array<Record<string, unknown>> | undefined) ?? []) {
        meta.push({ message: mensaje, conversation: { phone_number: mensaje.from } });
      }
    }
  }
  return meta;
}

function clasificar(payload: Record<string, unknown>): "pregunta" | "aviso" | "guia" | "vacio" {
  const mensaje = (payload.message ?? {}) as Record<string, unknown>;
  const pregunta = textoDe(payload);
  const t = pregunta.toLowerCase();
  if (mensaje.type === "image") return "guia";
  if (/aviso|error|mal instal|peligro|riesgo|duda/.test(t)) return "aviso";
  if (!pregunta.trim() && (mensaje.type === "audio" || mensaje.type === "image")) return "vacio";
  return "pregunta";
}

function responderDemo(pregunta: string): string {
  const t = pregunta.toLowerCase();
  if (!pregunta.trim()) {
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

async function responderPregunta(pregunta: string): Promise<string> {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_ANON_KEY");
  if (url && key) {
    try {
      const r = await fetch(`${url}/functions/v1/reporting`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ question: pregunta }),
      });
      if (r.ok) {
        const data = await r.json() as { text?: string; texto?: string };
        if (data.text) return data.text;
        if (data.texto) return data.texto;
      }
    } catch {
      // Si el informe en vivo no está, se responde con la demo.
    }
  }
  return responderDemo(pregunta);
}

async function respuestaDe(payload: Record<string, unknown>): Promise<string> {
  const clase = clasificar(payload);
  if (clase === "guia") {
    return "📷 Recibí la foto. Si es una guía o un vale, escribe material y cantidad para que Bodega lo registre. Si es un aviso, cuéntame qué pasó y dónde.";
  }
  if (clase === "aviso") {
    return "⚠️ Recibí el aviso. Queda para Aviso a tiempo: qué pasó, dónde y si hay peligro. No se arma un ranking de personas.";
  }
  if (clase === "vacio") {
    return "Recibí el audio o la foto. Si no hay transcripción, escríbeme «¿cómo vamos?» o el aviso en texto.";
  }
  return await responderPregunta(textoDe(payload));
}

async function enviarWhatsApp(destino: { to?: string; recipient?: string }, texto: string) {
  const apiKey = env("KAPSO_API_KEY");
  const phoneId = env("KAPSO_PHONE_NUMBER_ID");
  if (!apiKey || !phoneId) throw new Error("Faltan KAPSO_API_KEY o KAPSO_PHONE_NUMBER_ID");
  if (!destino.to && !destino.recipient) throw new Error("El mensaje no trae destinatario");

  const cuerpo: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    type: "text",
    text: { preview_url: false, body: texto },
  };
  if (destino.to) cuerpo.to = destino.to;
  else cuerpo.recipient = destino.recipient;

  const r = await fetch(`https://api.kapso.ai/meta/whatsapp/v24.0/${phoneId}/messages`, {
    method: "POST",
    headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  if (!r.ok) {
    const detalle = await r.text();
    throw new Error(`Kapso no envió el mensaje (${r.status}): ${detalle.slice(0, 240)}`);
  }
  return await r.json();
}

async function atenderWebhook(req: Request, crudo: string): Promise<Response> {
  const secreto = env("KAPSO_WEBHOOK_SECRET");
  const firma = req.headers.get("x-webhook-signature") ?? "";
  if (!secreto) return new Response("Falta KAPSO_WEBHOOK_SECRET", { status: 500, headers: cors });
  const esperada = await firmar(crudo, secreto);
  if (!iguales(esperada, firma)) return new Response("Firma inválida", { status: 401, headers: cors });

  const idem = req.headers.get("x-idempotency-key");
  if (idem && vistos.has(idem)) return new Response("OK", { status: 200, headers: cors });
  if (idem) vistos.add(idem);

  const evento = req.headers.get("x-webhook-event") ?? "";
  const body = JSON.parse(crudo || "{}") as Record<string, unknown>;
  if (evento && evento !== "whatsapp.message.received" && !body.entry) {
    return new Response("OK", { status: 200, headers: cors });
  }

  for (const payload of payloadsDe(body)) {
    const mensaje = (payload.message ?? {}) as Record<string, unknown>;
    const kapso = (mensaje.kapso ?? {}) as Record<string, unknown>;
    if (kapso.direction && kapso.direction !== "inbound") continue;
    const destino = destinoDe(payload);
    const texto = (mensaje.text as { body?: unknown } | undefined)?.body;
    const remitente = String(mensaje.from ?? "").replace(/\D/g, "") || destino.to;
    const bodega = mensaje.type === "text" && typeof texto === "string" && remitente === destino.to
      ? await respuestaBodega(remitente, texto)
      : null;
    const respuesta = bodega ?? await respuestaDe(payload);
    await enviarWhatsApp(destino, respuesta);
  }
  return new Response("OK", { status: 200, headers: cors });
}

async function atenderMission(req: Request, crudo: string): Promise<Response> {
  let json: unknown = null;
  try {
    json = JSON.parse(crudo || "null");
  } catch {
    json = null;
  }
  const parsed = Mission.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400, headers: cors });
  if (parsed.data.agent !== "whatsapp") {
    return Response.json({ error: "Esta función es 'whatsapp'" }, { status: 400, headers: cors });
  }

  const pedido = parsed.data.request;
  const ctx = parsed.data.context;
  if (pedido === "verify_simulated_exit") {
    return await preguntarSalida(parsed.data, req, enviarWhatsApp);
  }
  if (pedido === "notify_shortage") {
    const token = env("INVENTORY_LINK_TOKEN");
    if (!token || token.length < 32 || req.headers.get("x-inventory-token") !== token) {
      return new Response(null, { status: 403, headers: cors });
    }
    const texto = String(ctx.texto ?? "").trim();
    if (texto.length < 8) return Response.json({ error: "Falta el texto de la alerta" }, { status: 400, headers: cors });
    const destinos = capataces();
    let enviados = 0;
    for (const to of destinos) {
      try {
        await enviarWhatsApp({ to }, texto);
        enviados++;
      } catch {
        // Un destinatario caído no cancela el aviso a los demás.
      }
    }
    return Response.json(Result.parse({
      caseId: parsed.data.caseId,
      agent: "whatsapp",
      summary: enviados ? "Alerta de Bodega enviada por WhatsApp." : "Alerta de Bodega sin envío por WhatsApp.",
      data: { enviado: enviados > 0, destinatarios: enviados },
      evidence: ["whatsapp"],
      humanAction: "none",
    }), { headers: cors });
  }
  if (pedido === "send_whatsapp" || pedido === "daily_report" || pedido === "report_sent") {
    const texto = String(ctx.texto ?? ctx.pregunta ?? "Informe del día");
    const to = String(ctx.to ?? "").replace(/\D/g, "");
    const respuesta = texto.length > 3 ? await responderPregunta(texto) : texto;
    await enviarWhatsApp({ to }, respuesta);
    const resultado = Result.parse({
      caseId: parsed.data.caseId,
      agent: "whatsapp",
      summary: "Mensaje enviado por WhatsApp.",
      data: { enviado: true, pedido },
      evidence: ["whatsapp"],
      humanAction: "none",
    });
    return Response.json(resultado, { headers: cors });
  }

  const resultado = Result.parse({
    caseId: parsed.data.caseId,
    agent: "whatsapp",
    summary: "Capataz respondió por WhatsApp: el pallet fue al piso 2 (demo).",
    data: { tipo: "respuesta", texto: "Piso 2" },
    evidence: ["whatsapp"],
    humanAction: "none",
  });
  return Response.json(resultado, { headers: cors });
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

  const crudo = await req.text();
  const esWebhook = Boolean(req.headers.get("x-webhook-signature") || req.headers.get("x-webhook-event"));
  try {
    if (esWebhook) return await atenderWebhook(req, crudo);
    return await atenderMission(req, crudo);
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : String(err);
    return Response.json({ error: mensaje }, { status: 500, headers: cors });
  }
});
}
