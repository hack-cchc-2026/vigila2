import { serveAgent } from "../_shared/infrastructure/serve-agent.ts";
import { resolve } from "../_shared/modules/inventory/application/resolve.ts";
import { demo } from "../_shared/modules/inventory/infrastructure/demo.ts";
import { readInventory } from "../_shared/modules/inventory/infrastructure/repository.ts";

serveAgent("inventory", async (mission) => {
  const local = !Deno.env.get("SUPABASE_URL") && !Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!local || !mission.caseId.startsWith("demo-")) return resolve(mission, readInventory);

  const result = await resolve(mission, () => Promise.resolve(demo));
  return { ...result, summary: `[Demo] ${result.summary}`, data: { ...result.data, demo: true } };
});
