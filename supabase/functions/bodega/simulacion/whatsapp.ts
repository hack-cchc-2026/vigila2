import { z } from "npm:zod@3";
import { type Mision, Resultado } from "../../_shared/contrato.ts";

export type Enlace = { url: URL; token: string };

export function configurarEnlace(): Enlace {
  const destino = Deno.env.get("BODEGA_WHATSAPP_URL")?.trim();
  if (!destino || !URL.canParse(destino)) throw new Error("Revisa BODEGA_WHATSAPP_URL.");
  const url = new URL(destino);
  const token = Deno.env.get("BODEGA_ENLACE_TOKEN")?.trim();
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "127.0.0.1")) {
    throw new Error("La URL del agente WhatsApp debe usar HTTPS o loopback local.");
  }
  if (!token || token.length < 32) throw new Error("Falta configurar BODEGA_ENLACE_TOKEN.");
  return { url, token };
}

export const referenciaDe = (version: string) => version.slice(0, 8).toUpperCase();

export async function consultarCapataz(enlace: Enlace, casoId: string, cantidad: number) {
  const mision: Mision = {
    agente: "whatsapp", pedido: "verificar_salida_simulada", casoId, contexto: { cantidad },
  };
  const r = await fetch(enlace.url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", "x-bodega-token": enlace.token },
    body: JSON.stringify(mision),
  });
  if (!r.ok) {
    await r.body?.cancel();
    return false;
  }
  // La versión anterior del agente responde 200 con un ejemplo para pedidos desconocidos.
  const resultado = Resultado.parse(await r.json());
  return resultado.agente === "whatsapp" && resultado.casoId === casoId &&
    resultado.datos.enviado === true && resultado.datos.referencia === referenciaDe(casoId);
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
