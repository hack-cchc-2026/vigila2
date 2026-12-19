// Case management v0: receive an event, call agents in parallel, join results.
// A question creates a question row. Only humanAction "approval" opens an approval.
import { EventType } from "../../../contracts/mission.ts";
import { db } from "../../../infrastructure/supabase.ts";
import { callAgent, ROUTE } from "./router.ts";

export function serveCaseManagement() {
  Deno.serve(async (req) => {
    const body = await req.json().catch(() => null);
    const event = body?.record ?? body;
    const type = EventType.safeParse(event?.type ?? event?.tipo);
    if (!type.success) return Response.json({ error: "unknown event type" }, { status: 400 });

    const caseId: string = event.case_id ?? event.caso_id ?? crypto.randomUUID();
    const agents = ROUTE[type.data] ?? [];
    const results = await Promise.all(
      agents.map((agent) =>
        callAgent({ caseId, agent, request: type.data, context: event.data ?? event.datos ?? {} })
      ),
    );

    const supabase = db();
    await supabase.from("audit_log").insert(
      results.map((r) => ({
        agent: r.agent,
        case_id: caseId,
        action: type.data,
        data: r.data,
        because: r.summary,
      })),
    );

    const questions = results.filter((r) => r.humanAction === "question");
    if (questions.length) {
      await supabase.from("questions").insert(
        questions.map((r) => ({
          agent: r.agent,
          zone_id: typeof r.data.zone === "string" ? r.data.zone : null,
          text: r.summary,
          options: ["Piso 2", "Piso 3", "Otro"],
          case_id: caseId,
        })),
      );
    }

    if (results.some((r) => r.humanAction === "approval")) {
      await supabase.from("approvals").insert({
        case_id: caseId,
        summary: results.map((r) => r.summary).join(" · "),
        proposal: { results },
      });
    }
    return Response.json({ caseId, results });
  });
}
