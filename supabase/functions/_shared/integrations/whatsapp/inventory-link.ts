import { z } from "npm:zod@3";
import { type Mission, Result } from "../../contracts/mission.ts";

// Link with the inventory simulator. The phone number and the reply URL are server settings:
// they never come from the mission, the foreman's message or the browser.
export function foremen(): string[] {
  const seen = new Set<string>();
  for (const part of (Deno.env.get("INVENTORY_FOREMAN") ?? "").split(/[,;\s]+/)) {
    const number = part.trim().replace(/^\+/, "").replace(/\D/g, "");
    if (/^\d{8,15}$/.test(number)) seen.add(number);
  }
  return [...seen];
}

function linkConfig() {
  const token = Deno.env.get("INVENTORY_LINK_TOKEN")?.trim();
  const recipients = foremen();
  if (!token || token.length < 32 || !recipients.length) return null;
  const url = Deno.env.get("INVENTORY_REPLY_URL")?.trim();
  if (!url || !URL.canParse(url) || !Deno.env.get("KAPSO_WEBHOOK_SECRET")?.trim()) return null;
  const replyUrl = new URL(url);
  if (replyUrl.pathname !== "/inventory/whatsapp" && replyUrl.pathname !== "/functions/v1/inventory") return null;
  if (replyUrl.protocol !== "https:" && replyUrl.origin !== "http://127.0.0.1:8788") return null;
  return { token, recipients, replyUrl };
}

export async function askAboutExit(
  mission: Mission,
  req: Request,
  send: (recipient: { to: string }, text: string) => Promise<unknown>,
) {
  const config = linkConfig();
  if (!config || req.headers.get("x-inventory-token") !== config.token) {
    return new Response(null, { status: 403 });
  }
  const quantity = z.number().int().positive().max(9999).safeParse(mission.context.cantidad); // lang-ok: context key sent by inventory
  if (!quantity.success || !z.string().uuid().safeParse(mission.caseId).success) {
    return new Response(null, { status: 400 });
  }
  const ref = mission.caseId.slice(0, 8).toUpperCase();
  const text = [
    `Bodega · SIMULACIÓN · ${ref}`,
    `En Acopio A se ven ${quantity.data} sacos de cemento menos. ¿Cuántos salieron y a qué piso?`,
    `Responde: ${ref} ${quantity.data} P2 (cambia la cantidad y el piso).`,
    `Si no hubo salida: ${ref} NO`,
  ].join("\n");
  let sent = 0;
  for (const to of config.recipients) {
    try {
      await send({ to }, text);
      sent++;
    } catch {
      // If one foreman does not get it, another one can still answer.
    }
  }
  if (!sent) return new Response(null, { status: 502 });
  return Response.json(Result.parse({
    caseId: mission.caseId, agent: "whatsapp", summary: "Consulta de Bodega enviada.",
    data: { enviado: true, referencia: ref }, // lang-ok: read by inventory/simulation/whatsapp.ts
    evidence: [`whatsapp:${ref}`], humanAction: "none",
  }));
}

// Only explicit text from a configured recipient, after the Kapso webhook was verified.
// null leaves questions, photos, field reports and audio to the usual WhatsApp handling.
export async function warehouseReply(sender: string | undefined, text: string) {
  const match = text.trim().toUpperCase().match(/^([0-9A-F]{8})\s+(.+)$/);
  if (!match) return null;
  const config = linkConfig();
  if (!config || !sender || !config.recipients.includes(sender)) return null;
  const [, reference, answer] = match;
  const exit = answer.match(/^([1-9]\d{0,3})\s+P([1-9]\d?)$/);
  if (!exit && answer !== "NO") {
    return `Responde ${reference} seguido de la cantidad y el piso (por ejemplo, 15 P2), o ${reference} NO.`;
  }
  // Reply format parsed by inventory (simulation/whatsapp.ts, application/reply.ts).
  const body = exit
    ? { referencia: reference, tipo: "confirmar", cantidad: Number(exit[1]), destino: `P${exit[2]}` } // lang-ok: wire format
    : { referencia: reference, tipo: "descartar" }; // lang-ok: same reply format
  const r = await fetch(config.replyUrl, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { "Content-Type": "application/json", "x-inventory-token": config.token },
    body: JSON.stringify(body),
  }).catch(() => null);
  await r?.body?.cancel();
  if (r?.status === 409) return "Esa consulta ya no está pendiente. No se aplicó un nuevo movimiento.";
  if (r?.status === 422) return `Revisa la cantidad y vuelve a responder con la referencia ${reference}.`;
  if (r?.status !== 204) return "No pude verificar la respuesta con Bodega. Revisa el panel antes de repetirla.";
  return exit
    ? `Simulación ${reference}: salida confirmada de ${exit[1]} sacos a P${exit[2]}.`
    : `Simulación ${reference}: observación descartada sin descontar material.`;
}
