// Tests model.ts against a fake API (no cost, no real key needed).
//   npx -y deno@2 test --allow-env --allow-read --allow-sys supabase/functions/_shared/
import { withTools, extract, tool, draft, z } from "./model.ts";

Deno.env.set("ANTHROPIC_API_KEY", "fake-test-key");

const requests: Record<string, unknown>[] = [];
let replies: unknown[][] = [];
globalThis.fetch = async (_url: string | URL | Request, init?: RequestInit) => {
  requests.push(JSON.parse(String(init?.body)));
  const content = replies.shift()!;
  const usesTool = content.some((b) => (b as { type: string }).type === "tool_use");
  return await Promise.resolve(Response.json({
    id: "msg_demo",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content,
    stop_reason: usesTool ? "tool_use" : "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  }));
};

function assertEqual(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

Deno.test("extract: sends the photo and returns the validated object", async () => {
  replies = [[{ type: "text", text: '{"material":"cemento","quantity":40}' }]];
  const r = await extract(z.object({ material: z.string(), quantity: z.number() }), {
    system: "Lees guías.",
    text: "Lee la guía",
    image: "data:image/jpeg;base64,AAAA",
  });
  assertEqual(r, { material: "cemento", quantity: 40 });
  const p = requests.at(-1) as { messages: { content: { type: string }[] }[]; fallbacks: string };
  assertEqual(p.messages[0].content.map((b) => b.type), ["image", "text"]);
  assertEqual(p.fallbacks, "default");
});

Deno.test("draft with Haiku does not send the fallback", async () => {
  replies = [[{ type: "text", text: "Faltan 20 planchas." }]];
  assertEqual(await draft({ system: "s", request: "p", model: "claude-haiku-5-5" }), "Faltan 20 planchas.");
  assertEqual("fallbacks" in requests.at(-1)!, false);
});

Deno.test("withTools: runs the tool and ends with text", async () => {
  replies = [
    [{ type: "tool_use", id: "t1", name: "stock", input: { material: "plancha" } }],
    [{ type: "text", text: "Quedan 100." }],
  ];
  let queried = "";
  const stock = tool({
    name: "stock",
    description: "Stock neto de un material",
    inputSchema: z.object({ material: z.string() }),
    run: ({ material }) => {
      queried = material;
      return "100";
    },
  });
  assertEqual(await withTools({ system: "s", request: "¿cuánto queda?", tools: [stock] }), "Quedan 100.");
  assertEqual(queried, "plancha");
});
