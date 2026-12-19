// Qué agentes se llaman para cada evento y cómo se les llama. Lo usan index.ts (versión 0) y grafo.ts.
import { Agente, Mision, Resultado, TipoEvento } from "../_shared/contrato.ts";

// Una sola voz: solo los agentes necesarios para cada evento
export const RUTA: Partial<Record<TipoEvento, Agente[]>> = {
  foto_acopio: ["vigia"],
  salida_confirmada: ["bodega", "restricciones"],
  guia_recibida: ["bodega"],
  faltante_previsto: ["restricciones"],
  whatsapp_recibido: ["whatsapp"],
  documento_escaneado: ["bodega"],
  aviso_recibido: ["aviso"],
  reunion_semanal: ["restricciones", "bodega"],
};

/** POST a la Edge Function del agente con la Misión. */
export async function llamar(m: Mision): Promise<Resultado> {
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
