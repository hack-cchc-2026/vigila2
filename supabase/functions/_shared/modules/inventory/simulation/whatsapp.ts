import { z } from "npm:zod@3";
import { type Mission, Result } from "../../../contracts/mission.ts";

export type Enlace = { url: URL; token: string };

export function configurarEnlace(): Enlace {
  const destino = Deno.env.get("INVENTORY_WHATSAPP_URL")?.trim();
  if (!destino || !URL.canParse(destino)) throw new Error("Revisa INVENTORY_WHATSAPP_URL.");
  const url = new URL(destino);
  const token = Deno.env.get("INVENTORY_LINK_TOKEN")?.trim();
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "127.0.0.1")) {
    throw new Error("La URL del agente WhatsApp debe usar HTTPS o loopback local.");
  }
  if (!token || token.length < 32) throw new Error("Falta configurar INVENTORY_LINK_TOKEN.");
  return { url, token };
}

export const referenciaDe = (version: string) => version.slice(0, 8).toUpperCase();

export async function consultarCapataz(enlace: Enlace, caseId: string, cantidad: number) {
  const mision: Mission = {
    agent: "whatsapp", request: "verify_simulated_exit", caseId, context: { cantidad },
  };
  const r = await fetch(enlace.url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", "x-inventory-token": enlace.token },
    body: JSON.stringify(mision),
  });
  if (!r.ok) {
    await r.body?.cancel();
    return false;
  }
  // La versión anterior del agente responde 200 con un ejemplo para pedidos desconocidos.
  const resultado = Result.parse(await r.json());
  return resultado.agent === "whatsapp" && resultado.caseId === caseId &&
    resultado.data.enviado === true && resultado.data.referencia === referenciaDe(caseId);
}

const referencia = z.string().regex(/^[A-F0-9]{8}$/);
export const respuestaCapataz = z.discriminatedUnion("tipo", [
  z.object({
    referencia, tipo: z.literal("confirmar"), cantidad: z.number().int().positive().max(9999),
    destino: z.string().regex(/^P[1-9]\d?$/),
  }).strict(),
  z.object({ referencia, tipo: z.literal("descartar") }).strict(),
]);
export type RespuestaCapataz = z.infer<typeof respuestaCapataz>;
