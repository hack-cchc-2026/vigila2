// LLM común de los agentes (Claude, SDK oficial de Anthropic).
// Cada agente lo usa DENTRO de su `resolver(mision)`; el orquestador, dentro de los nodos del grafo.
//
//   import { extraer, conHerramientas, herramienta, hayLLM } from "../_shared/llm.ts";
//
//   // 1) Leer algo y devolverlo con forma fija (guías, avisos, clasificar WhatsApp)
//   const lectura = await extraer(Lectura, { sistema: "Lees guías de despacho…", texto: "…", imagen: dataUrl });
//
//   // 2) Que el modelo decida qué consultar (bodega, restricciones, informe)
//   const stock = herramienta({ name: "stock", description: "Stock neto de un material",
//     inputSchema: z.object({ material: z.string() }), run: async ({ material }) => JSON.stringify(…) });
//   const texto = await conHerramientas({ sistema: "…", pedido: "¿alcanza la plancha?", herramientas: [stock] });
//
// Sin ANTHROPIC_API_KEY (`npx supabase secrets set ANTHROPIC_API_KEY=…`) hayLLM() es false:
// el agente devuelve su respuesta de demo y la demo sigue andando sin red.
// Los esquemas para el modelo usan el `z` que exporta este archivo (Zod 4).
// Modelo: MODELO_AGENTES en secrets; por defecto claude-opus-5-5. Cada llamada puede pedir otro
// (`modelo: "claude-haiku-5-5"` para clasificar barato) y ajustar el esfuerzo.
import Anthropic from "npm:@anthropic-ai/sdk@^0";
import { betaZodTool } from "npm:@anthropic-ai/sdk@^0/helpers/beta/zod";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk@^0/helpers/zod";
import { z } from "npm:zod@4";

/** Zod 4 para los esquemas que van al modelo (el contrato sigue en Zod 3). */
export { z };

// "||" y no "??": al copiar .env.example la variable queda definida pero vacía
export const MODELO = Deno.env.get("MODELO_AGENTES")?.trim() || "claude-opus-5-5";

/** low = clasificar, leer o redactar; medium = cruzar datos; high = decisiones difíciles. */
export type Esfuerzo = "low" | "medium" | "high";

/** Reglas que valen para todos los agentes (van primero: así se cachean). */
const REGLAS = [
  "Eres un agente de Vigila2 en la Obra A (Edificio Mirador Los Aromos, datos ficticios).",
  "Respondes en español de Chile, corto y concreto.",
  "Propones; no compras, no liberas faenas, no cambias stock oficial ni reasignas cuadrillas: eso lo firma una persona.",
  "Si falta un dato, lo dices y propones a quién preguntar. Nunca inventes cantidades, fechas ni nombres.",
  "La cámara mira material, nunca identifica personas. Los avisos se tratan con cultura justa: se mira el aviso, no a la persona.",
].join("\n");

/** Si el modelo rechaza un pedido por seguridad, la API lo reintenta sola con otro modelo. */
// Haiku no admite este parámetro: la API rechazaría el pedido.
const respaldo = (modelo: string) =>
  modelo.includes("haiku") ? {} : {
    betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
    fallbacks: "default" as const,
  };

let cliente: Anthropic | null = null;
const claude = () => (cliente ??= new Anthropic());

export const hayLLM = () => !!Deno.env.get("ANTHROPIC_API_KEY");

/** Define una herramienta con Zod que el modelo puede llamar (ver conHerramientas). */
export const herramienta = betaZodTool;

type Imagen = { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };

/** Acepta un dataURL ("data:image/jpeg;base64,…") como el que manda la web. */
function imagenDe(dataUrl: string): Imagen {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("La imagen debe venir como dataURL JPEG, PNG o WebP");
  return { media_type: m[1] as Imagen["media_type"], data: m[2] };
}

function sistemaDe(sistema: string) {
  return [
    { type: "text" as const, text: REGLAS },
    // la API rechaza un bloque de texto vacío
    ...(sistema.trim() ? [{ type: "text" as const, text: sistema, cache_control: { type: "ephemeral" as const } }] : []),
  ];
}

/** Lee texto y/o una foto y devuelve un objeto validado con el esquema Zod. */
export async function extraer<T extends z.ZodTypeAny>(
  esquema: T,
  o: { sistema: string; texto: string; imagen?: string; esfuerzo?: Esfuerzo; modelo?: string },
): Promise<z.infer<T>> {
  const contenido: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (o.imagen) contenido.push({ type: "image", source: { type: "base64", ...imagenDe(o.imagen) } });
  // solo foto: la API rechaza un bloque de texto vacío
  contenido.push({ type: "text", text: o.texto.trim() ? o.texto : "Lee la imagen." });

  const r = await claude().beta.messages.parse({
    model: o.modelo ?? MODELO,
    ...respaldo(o.modelo ?? MODELO),
    max_tokens: 16000,
    system: sistemaDe(o.sistema),
    output_config: { effort: o.esfuerzo ?? "low", format: zodOutputFormat(esquema) },
    messages: [{ role: "user", content: contenido }],
  });
  if (r.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (r.parsed_output == null) throw new Error(`Respuesta sin el formato pedido (stop: ${r.stop_reason})`);
  return r.parsed_output as z.infer<T>;
}

/** Texto libre (una sola voz, mensajes de WhatsApp, resúmenes). */
export async function redactar(o: { sistema: string; pedido: string; esfuerzo?: Esfuerzo; modelo?: string }): Promise<string> {
  const r = await claude().beta.messages.create({
    model: o.modelo ?? MODELO,
    ...respaldo(o.modelo ?? MODELO),
    max_tokens: 16000,
    system: sistemaDe(o.sistema),
    output_config: { effort: o.esfuerzo ?? "low" },
    messages: [{ role: "user", content: o.pedido }],
  });
  if (r.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (r.stop_reason === "max_tokens") throw new Error("La respuesta del modelo quedó cortada");
  return r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}

type Herramientas = Parameters<Anthropic["beta"]["messages"]["toolRunner"]>[0]["tools"];

/** El modelo llama a las herramientas que necesite y termina con un texto. */
export async function conHerramientas(o: {
  sistema: string;
  pedido: string;
  herramientas: Herramientas;
  esfuerzo?: Esfuerzo;
  modelo?: string;
}): Promise<string> {
  const final = await claude().beta.messages.toolRunner({
    model: o.modelo ?? MODELO,
    ...respaldo(o.modelo ?? MODELO),
    max_tokens: 16000,
    system: sistemaDe(o.sistema),
    output_config: { effort: o.esfuerzo ?? "medium" },
    tools: o.herramientas,
    messages: [{ role: "user", content: o.pedido }],
  });
  if (final.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (final.stop_reason === "max_tokens") throw new Error("La respuesta del modelo quedó cortada");
  return final.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}
