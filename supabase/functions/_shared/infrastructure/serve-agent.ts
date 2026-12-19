// Shared helper: each agent only implements `resolve(mission)`.
// Receives a Mission by POST, validates with Zod and returns a Result.
import { Agent, Mission, Result } from "../contracts/mission.ts";

export function serveAgent(
  name: Agent,
  resolve: (mission: Mission) => Promise<Omit<Result, "caseId" | "agent">>,
) {
  Deno.serve(async (req) => {
    if (req.method !== "POST") return new Response("Use POST with a Mission", { status: 405 });
    const parsed = Mission.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
    if (parsed.data.agent !== name) {
      return Response.json({ error: `This function is '${name}'` }, { status: 400 });
    }
    const partial = await resolve(parsed.data);
    const result = Result.parse({ ...partial, caseId: parsed.data.caseId, agent: name });
    return Response.json(result);
  });
}
