// Shared LLM for the agents (Claude, official Anthropic SDK).
// Each agent uses it INSIDE its `resolve(mission)`; the orchestrator, inside the graph nodes.
//
//   import { extract, withTools, tool, hasLLM } from "./model.ts";
//
//   // 1) Read something and return it with a fixed shape (delivery notes, field reports, WhatsApp)
//   const note = await extract(DeliveryNote, { system: "You read delivery notes…", text: "…", image: dataUrl });
//
//   // 2) Let the model decide what to query (inventory, constraints, report)
//   const stock = tool({ name: "stock", description: "Net stock of a material",
//     inputSchema: z.object({ material: z.string() }), run: async ({ material }) => JSON.stringify(…) });
//   const answer = await withTools({ system: "…", request: "Is there enough drywall?", tools: [stock] });
//
// Without ANTHROPIC_API_KEY (`npx supabase secrets set ANTHROPIC_API_KEY=…`) hasLLM() is false:
// the agent returns its demo answer and the demo keeps working offline.
// Schemas for the model use the `z` exported by this file (Zod 4).
// Model: AGENT_MODEL in secrets; claude-opus-5-5 by default. Each call can ask for another one
// (`model: "claude-haiku-5-5"` for cheap classification) and set the effort.
import Anthropic from "npm:@anthropic-ai/sdk@^0";
import { betaZodTool } from "npm:@anthropic-ai/sdk@^0/helpers/beta/zod";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk@^0/helpers/zod";
import { z } from "npm:zod@4";

/** Zod 4 for the schemas sent to the model (the contract stays on Zod 3). */
export { z };

// "||" and not "??": copying .env.example leaves the variable defined but empty
export const MODEL = Deno.env.get("AGENT_MODEL")?.trim() || "claude-opus-5-5";

/** low = classify, read or draft; medium = cross-check data; high = hard decisions. */
export type Effort = "low" | "medium" | "high";

/** Rules for every agent (they go first, so they are cached). */
const RULES = [
  "Eres un agente de Vigila2 en la Obra A (Edificio Mirador Los Aromos, datos ficticios).",
  "Respondes en español de Chile, corto y concreto.",
  "Propones; no compras, no liberas faenas, no cambias stock oficial ni reasignas cuadrillas: eso lo firma una persona.",
  "Si falta un dato, lo dices y propones a quién preguntar. Nunca inventes cantidades, fechas ni nombres.",
  "Ninguna foto ni dato se usa para identificar personas. Los avisos se tratan con cultura justa: se mira el aviso, no a la persona.",
].join("\n");

/** If the model refuses a request for safety, the API retries it with another model. */
// Haiku does not accept this parameter: the API would reject the request.
const fallback = (model: string) =>
  model.includes("haiku") ? {} : {
    betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
    fallbacks: "default" as const,
  };

let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

export const hasLLM = () => !!Deno.env.get("ANTHROPIC_API_KEY");

/** Defines a Zod tool the model can call (see withTools). */
export const tool = betaZodTool;

type ImageInput = { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };

/** Accepts a dataURL ("data:image/jpeg;base64,…") like the one the web sends. */
function imageFrom(dataUrl: string): ImageInput {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("La imagen debe venir como dataURL JPEG, PNG o WebP");
  return { media_type: m[1] as ImageInput["media_type"], data: m[2] };
}

function systemBlocks(system: string) {
  return [
    { type: "text" as const, text: RULES },
    // the API rejects an empty text block
    ...(system.trim() ? [{ type: "text" as const, text: system, cache_control: { type: "ephemeral" as const } }] : []),
  ];
}

/** Reads text and/or a photo and returns an object validated with the Zod schema. */
export async function extract<T extends z.ZodTypeAny>(
  schema: T,
  o: { system: string; text: string; image?: string; effort?: Effort; model?: string },
): Promise<z.infer<T>> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (o.image) content.push({ type: "image", source: { type: "base64", ...imageFrom(o.image) } });
  // photo only: the API rejects an empty text block
  content.push({ type: "text", text: o.text.trim() ? o.text : "Lee la imagen." });

  const r = await claude().beta.messages.parse({
    model: o.model ?? MODEL,
    ...fallback(o.model ?? MODEL),
    max_tokens: 16000,
    system: systemBlocks(o.system),
    output_config: { effort: o.effort ?? "low", format: zodOutputFormat(schema) },
    messages: [{ role: "user", content: content }],
  });
  if (r.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (r.parsed_output == null) throw new Error(`Respuesta sin el formato pedido (stop: ${r.stop_reason})`);
  return r.parsed_output as z.infer<T>;
}

/** Free text (single voice, WhatsApp messages, summaries). */
export async function draft(o: { system: string; request: string; effort?: Effort; model?: string }): Promise<string> {
  const r = await claude().beta.messages.create({
    model: o.model ?? MODEL,
    ...fallback(o.model ?? MODEL),
    max_tokens: 16000,
    system: systemBlocks(o.system),
    output_config: { effort: o.effort ?? "low" },
    messages: [{ role: "user", content: o.request }],
  });
  if (r.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (r.stop_reason === "max_tokens") throw new Error("La respuesta del modelo quedó cortada");
  return r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}

type Tools = Parameters<Anthropic["beta"]["messages"]["toolRunner"]>[0]["tools"];

/** The model calls the tools it needs and ends with a text. */
export async function withTools(o: {
  system: string;
  request: string;
  tools: Tools;
  effort?: Effort;
  model?: string;
}): Promise<string> {
  const final = await claude().beta.messages.toolRunner({
    model: o.model ?? MODEL,
    ...fallback(o.model ?? MODEL),
    max_tokens: 16000,
    system: systemBlocks(o.system),
    output_config: { effort: o.effort ?? "medium" },
    tools: o.tools,
    messages: [{ role: "user", content: o.request }],
  });
  if (final.stop_reason === "refusal") throw new Error("El modelo no quiso responder este pedido");
  if (final.stop_reason === "max_tokens") throw new Error("La respuesta del modelo quedó cortada");
  return final.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}
