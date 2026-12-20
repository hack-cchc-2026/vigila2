import { Mission, Result } from "../_shared/contracts/mission.ts";
import { handleForemanReply } from "../_shared/modules/inventory/application/reply.ts";
import { resolve } from "../_shared/modules/inventory/application/resolve.ts";
import { demo } from "../_shared/modules/inventory/infrastructure/demo.ts";
import { readInventory } from "../_shared/modules/inventory/infrastructure/repository.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST with a Mission", { status: 405 });
  if (req.headers.has("x-inventory-token")) return await handleForemanReply(req);

  const parsed = Mission.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.agent !== "inventory") {
    return Response.json({ error: "This function is 'inventory'" }, { status: 400 });
  }

  const local = !Deno.env.get("SUPABASE_URL") && !Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const partial = !local || !parsed.data.caseId.startsWith("demo-")
    ? await resolve(parsed.data, readInventory)
    : await (async () => {
      const result = await resolve(parsed.data, () => Promise.resolve(demo));
      return { ...result, summary: `[Demo] ${result.summary}`, data: { ...result.data, demo: true } };
    })();

  return Response.json(Result.parse({ ...partial, caseId: parsed.data.caseId, agent: "inventory" }));
});
