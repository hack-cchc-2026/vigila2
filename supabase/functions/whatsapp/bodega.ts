import { z } from "npm:zod@3";
import { type Mision, Resultado } from "../_shared/contrato.ts";

// Punto de enlace con el simulador. El número y el destino de retorno son de servidor,
// nunca vienen en la misión, el mensaje del capataz ni el navegador.
function configuracion() {
  const token = Deno.env.get("BODEGA_ENLACE_TOKEN")?.trim();
  const to = Deno.env.get("BODEGA_CAPATAZ")?.trim().replace(/^\+/, "");
  if (!token || token.length < 32 || !to || !/^\d{8,15}$/.test(to)) return null;
  const url = Deno.env.get("BODEGA_RESPUESTA_URL")?.trim();
  if (!url || !URL.canParse(url) || !Deno.env.get("KAPSO_WEBHOOK_SECRET")?.trim()) return null;
  const retorno = new URL(url);
  if (retorno.pathname !== "/bodega/whatsapp") return null;
  if (retorno.protocol !== "https:" && retorno.origin !== "http://127.0.0.1:8788") return null;
  return { token, to, retorno };
}

export async function preguntarSalida(
  mision: Mision,
  req: Request,
  enviar: (destino: { to: string }, texto: string) => Promise<unknown>,
) {
  const config = configuracion();
  if (!config || req.headers.get("x-bodega-token") !== config.token) {
    return new Response(null, { status: 403 });
  }
  const cantidad = z.number().int().positive().max(9999).safeParse(mision.contexto.cantidad);
  if (!cantidad.success || !z.string().uuid().safeParse(mision.casoId).success) {
    return new Response(null, { status: 400 });
  }
  const ref = mision.casoId.slice(0, 8).toUpperCase();
  try {
    await enviar({ to: config.to }, [
      `Bodega · SIMULACIÓN · ${ref}`,
      `En Acopio A se ven ${cantidad.data} sacos de cemento menos. ¿Cuántos salieron y a qué piso?`,
      `Responde: ${ref} ${cantidad.data} P2 (cambia la cantidad y el piso).`,
      `Si no hubo salida: ${ref} NO`,
    ].join("\n"));
  } catch {
    return new Response(null, { status: 502 });
  }
  return Response.json(Resultado.parse({
    casoId: mision.casoId, agente: "whatsapp", resumen: "Consulta de Bodega enviada.",
    datos: { enviado: true, referencia: ref }, evidencia: [`whatsapp:${ref}`], requierePersona: false,
  }));
}

// Solo texto explícito del destinatario configurado, después de verificar el webhook de Kapso.
// null deja las preguntas, fotos, avisos y audios en el manejo habitual de WhatsApp.
export async function respuestaBodega(remitente: string | undefined, texto: string) {
  const entrada = texto.trim().toUpperCase().match(/^([0-9A-F]{8})\s+(.+)$/);
  if (!entrada) return null;
  const config = configuracion();
  if (!config || remitente !== config.to) return null;
  const [, referencia, respuesta] = entrada;
  const salida = respuesta.match(/^([1-9]\d{0,3})\s+P([1-9]\d?)$/);
  if (!salida && respuesta !== "NO") {
    return `Responde ${referencia} seguido de la cantidad y el piso (por ejemplo, 15 P2), o ${referencia} NO.`;
  }
  const cuerpo = salida
    ? { referencia, tipo: "confirmar", cantidad: Number(salida[1]), destino: `P${salida[2]}` }
    : { referencia, tipo: "descartar" };
  const r = await fetch(config.retorno, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { "Content-Type": "application/json", "x-bodega-token": config.token },
    body: JSON.stringify(cuerpo),
  }).catch(() => null);
  await r?.body?.cancel();
  if (r?.status === 409) return "Esa consulta ya no está pendiente. No se aplicó un nuevo movimiento.";
  if (r?.status === 422) return `Revisa la cantidad y vuelve a responder con la referencia ${referencia}.`;
  if (r?.status !== 204) return "No pude verificar la respuesta con Bodega. Revisa el panel antes de repetirla.";
  return salida
    ? `Simulación ${referencia}: salida confirmada de ${salida[1]} sacos a P${salida[2]}.`
    : `Simulación ${referencia}: observación descartada sin descontar material.`;
}
