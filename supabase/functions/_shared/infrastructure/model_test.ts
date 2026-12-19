// Prueba llm.ts contra una API simulada (no gasta ni necesita clave real).
//   npx -y deno@2 test --allow-env --allow-read --allow-sys supabase/functions/_shared/
import { conHerramientas, extraer, herramienta, redactar, z } from "./model.ts";

Deno.env.set("ANTHROPIC_API_KEY", "clave-falsa-de-prueba");

const pedidos: Record<string, unknown>[] = [];
let respuestas: unknown[][] = [];
globalThis.fetch = async (_url: string | URL | Request, init?: RequestInit) => {
  pedidos.push(JSON.parse(String(init?.body)));
  const content = respuestas.shift()!;
  const usaHerramienta = content.some((b) => (b as { type: string }).type === "tool_use");
  return await Promise.resolve(Response.json({
    id: "msg_demo",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content,
    stop_reason: usaHerramienta ? "tool_use" : "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  }));
};

function igual(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperaba ${JSON.stringify(b)}, llegó ${JSON.stringify(a)}`);
}

Deno.test("extraer: manda la foto y devuelve el objeto validado", async () => {
  respuestas = [[{ type: "text", text: '{"material":"cemento","cantidad":40}' }]];
  const r = await extraer(z.object({ material: z.string(), cantidad: z.number() }), {
    sistema: "Lees guías.",
    texto: "Lee la guía",
    imagen: "data:image/jpeg;base64,AAAA",
  });
  igual(r, { material: "cemento", cantidad: 40 });
  const p = pedidos.at(-1) as { messages: { content: { type: string }[] }[]; fallbacks: string };
  igual(p.messages[0].content.map((b) => b.type), ["image", "text"]);
  igual(p.fallbacks, "default");
});

Deno.test("redactar con Haiku no manda el respaldo", async () => {
  respuestas = [[{ type: "text", text: "Faltan 20 planchas." }]];
  igual(await redactar({ sistema: "s", request: "p", modelo: "claude-haiku-5-5" }), "Faltan 20 planchas.");
  igual("fallbacks" in pedidos.at(-1)!, false);
});

Deno.test("conHerramientas: ejecuta la herramienta y termina con texto", async () => {
  respuestas = [
    [{ type: "tool_use", id: "t1", name: "stock", input: { material: "plancha" } }],
    [{ type: "text", text: "Quedan 100." }],
  ];
  let consultado = "";
  const stock = herramienta({
    name: "stock",
    description: "Stock neto de un material",
    inputSchema: z.object({ material: z.string() }),
    run: ({ material }) => {
      consultado = material;
      return "100";
    },
  });
  igual(await conHerramientas({ sistema: "s", request: "¿cuánto queda?", herramientas: [stock] }), "Quedan 100.");
  igual(consultado, "plancha");
});
