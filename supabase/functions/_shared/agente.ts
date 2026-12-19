// Helper común: cada agente solo implementa `resolver(mision)`.
// Recibe una Misión por POST, valida con Zod y devuelve un Resultado.
import { Agente, Mision, Resultado } from "./contrato.ts";

export function servirAgente(
  nombre: Agente,
  resolver: (mision: Mision) => Promise<Omit<Resultado, "casoId" | "agente">>,
) {
  Deno.serve(async (req) => {
    if (req.method !== "POST") return new Response("Usa POST con una Misión", { status: 405 });
    const parsed = Mision.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
    if (parsed.data.agente !== nombre) {
      return Response.json({ error: `Esta función es '${nombre}'` }, { status: 400 });
    }
    const parcial = await resolver(parsed.data);
    const resultado = Resultado.parse({ ...parcial, casoId: parsed.data.casoId, agente: nombre });
    return Response.json(resultado);
  });
}
