import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ScenarioBudget } from "../../case-management/scenario/budget.ts";
import type { ModelResult } from "../../case-management/scenario/provider.ts";
import {
  createScenario,
  receive,
} from "../../case-management/scenario/state.ts";
import { advanceScenarioTime } from "../../case-management/scenario/world.ts";
import { meteredStep } from "../../case-management/scenario/provider.ts";
import {
  type PlanningStepOptions,
  runPlanningAgent,
} from "./scenario-agent.ts";

const budget = () =>
  new ScenarioBudget({
    budgetUsd: 1,
    callsPerCase: 8,
    iterationsPerAgent: 8,
    maxInputTokens: 20_000,
    maxOutputTokens: 700,
    timeoutMs: 5_000,
  });
const response = (
  name: string,
  args: Record<string, unknown>,
  callId: string,
): ModelResult => ({
  action: { name, arguments: args, callId },
  usage: { inputTokens: 10, cachedInputTokens: 0, outputTokens: 5 },
  latencyMs: 1,
});
const mission = {
  caseId: "planning-agent",
  agent: "planning" as const,
  request: "Evalúa el efecto del faltante de la actividad 4.3.1",
  context: { activityCode: "4.3.1" },
};
function queue(...items: ModelResult[]) {
  const seen: PlanningStepOptions[] = [];
  return {
    seen,
    step: async (options: PlanningStepOptions) => {
      seen.push(options);
      const item = items.shift();
      if (!item) throw new Error("unexpected step");
      return item;
    },
  };
}

Deno.test("dynamic order derives shortage and asks when lead is missing", async () => {
  const q = queue(
    response("planning_schedule", { activityCode: "4.3.1" }, "1"),
    response("planning_material", { activityCode: "4.3.1" }, "2"),
    response("planning_ask_question", {
      activityCode: "4.3.1",
      evidence: ["gantt:4.3.1"],
    }, "3"),
  );
  const result = await runPlanningAgent({
    state: advanceScenarioTime(
      createScenario("planning-agent"),
      "2027-12-15",
    ),
    mission,
    budget: budget(),
    step: q.step,
  });
  assertEquals(result.agent, "planning");
  assertEquals(result.humanAction, "question");
  assertEquals(
    (result.data.facts as { material: { shortage: number } }).material.shortage,
    20,
  );
  assertEquals(q.seen.length, 3);
  assertEquals(q.seen[0].agent, "planning");
  assertEquals(result.summary.includes("faltan 20"), true);
  assertEquals(result.summary.includes("Inicio planificado 2027-12-15"), true);
  assertEquals(result.summary.includes("holgura 59 días hábiles"), true);
  assertEquals(result.summary.includes("4.3.1"), true);
  assertEquals(
    result.summary.includes(
      "¿Cuál es el plazo estimado de reposición para esta actividad, en días hábiles?",
    ),
    true,
  );
});

Deno.test("impact uses caller lead and grounded evidence; arbitrary factual claims are ignored", async () => {
  const q = queue(
    response("planning_material", { activityCode: "4.3.1" }, "1"),
    response("planning_assess_impact", { activityCode: "4.3.1" }, "2"),
    response("planning_finish", {
      activityCode: "4.3.1",
      evidence: ["scenario:planning-impact:replenishment-lead:4.3.1:3wd"],
    }, "3"),
  );
  const result = await runPlanningAgent({
    state: advanceScenarioTime(
      createScenario("planning-impact", { required: 140 }),
      "2027-12-15",
    ),
    mission,
    budget: budget(),
    step: q.step,
    replenishmentLeadTimeWorkingDays: 3,
  });
  const impact = result.data.impact as {
    assessment: {
      startDelayWorkingDays: number;
      slackWorkingDays: number;
      plannedStart: string;
      finishRisk: string;
    };
  };
  assertEquals(impact.assessment.startDelayWorkingDays, 3);
  assertEquals(impact.assessment.slackWorkingDays, 59);
  assertEquals(impact.assessment.plannedStart, "2027-12-15");
  assertEquals(impact.assessment.finishRisk, "within_slack");
  assertEquals(result.summary.includes("demora estimada 3 días hábiles"), true);
  assertEquals(
    result.summary.includes(
      "La demora cabe en la holgura y por sí sola no desplaza el término del proyecto.",
    ),
    true,
  );
  assertEquals(
    result.evidence.includes(
      "scenario:planning-impact:replenishment-lead:4.3.1:3wd",
    ),
    true,
  );
  assertEquals(result.summary.includes("999"), false);
  assertEquals(result.humanAction, "none");
});

Deno.test("no shortage, unknown need, and missing lead never invent an impact", async () => {
  const q = queue(
    response("planning_material", { activityCode: "3.17" }, "1"),
    response("planning_ask_question", {
      activityCode: "3.17",
      evidence: ["gantt:3.17"],
    }, "2"),
  );
  const result = await runPlanningAgent({
    state: createScenario("planning-unknown"),
    mission: {
      ...mission,
      request: "Consulta 3.17",
      context: { activityCode: "3.17" },
    },
    budget: budget(),
    step: q.step,
  });
  assertEquals(result.humanAction, "question");
  assertEquals(result.data.impact, undefined);
});

Deno.test("rejects finishing a shortage with a supplied lead before impact assessment", async () => {
  const q = queue(
    response("planning_material", { activityCode: "4.3.1" }, "1"),
    response("planning_finish", {
      activityCode: "4.3.1",
      evidence: ["inventario:premature:stock-1"],
    }, "2"),
  );
  await assertRejects(
    () =>
      runPlanningAgent({
        state: createScenario("premature"),
        mission,
        budget: budget(),
        step: q.step,
        replenishmentLeadTimeWorkingDays: 3,
      }),
    Error,
    "requires an impact assessment",
  );
});

Deno.test("rejects asking before assessing a known shortage with caller lead", async () => {
  const q = queue(
    response("planning_material", { activityCode: "4.3.1" }, "1"),
    response("planning_ask_question", {
      activityCode: "4.3.1",
      evidence: ["inventario:premature-question:stock-1"],
    }, "2"),
  );
  await assertRejects(
    () =>
      runPlanningAgent({
        state: createScenario("premature-question"),
        mission,
        budget: budget(),
        step: q.step,
        replenishmentLeadTimeWorkingDays: 3,
      }),
    Error,
    "requires an impact assessment",
  );
});

Deno.test("rejects arbitrary questions for complete material and returns schedule facts", async () => {
  const q = queue(
    response("planning_schedule", { activityCode: "4.3.1" }, "1"),
    response("planning_material", { activityCode: "4.3.1" }, "2"),
    response("planning_ask_question", {
      activityCode: "4.3.1",
      evidence: ["gantt:4.3.1"],
    }, "3"),
  );
  await assertRejects(() =>
    runPlanningAgent({
      state: advanceScenarioTime(
        createScenario("complete", { required: 80 }),
        "2027-12-15",
      ),
      mission,
      budget: budget(),
      step: q.step,
    })
  );
  const finish = queue(
    response("planning_schedule", { activityCode: "4.3.1" }, "1"),
    response("planning_material", { activityCode: "4.3.1" }, "2"),
    response("planning_finish", {
      activityCode: "4.3.1",
      evidence: ["gantt:4.3.1"],
    }, "3"),
  );
  const result = await runPlanningAgent({
    state: advanceScenarioTime(
      createScenario("complete-result", { required: 80 }),
      "2027-12-15",
    ),
    mission,
    budget: budget(),
    step: finish.step,
  });
  assertEquals(result.humanAction, "none");
  assertEquals(
    (result.data.facts as { schedule: unknown }).schedule !== null,
    true,
  );
});

Deno.test("rejects cross-activity tool arguments", async () => {
  const q = queue(response("planning_material", { activityCode: "3.17" }, "1"));
  await assertRejects(() =>
    runPlanningAgent({
      state: createScenario("cross-activity"),
      mission,
      budget: budget(),
      step: q.step,
    })
  );
});

Deno.test("early finish without facts, invalid evidence, provider errors, and iteration bounds fail safely", async () => {
  await assertRejects(() =>
    runPlanningAgent({
      state: createScenario("early"),
      mission,
      budget: budget(),
      step: async () =>
        response("planning_finish", {
          activityCode: "4.3.1",
          evidence: ["fake"],
        }, "1"),
    })
  );
  await assertRejects(() =>
    runPlanningAgent({
      state: createScenario("bad-evidence"),
      mission,
      budget: budget(),
      step: async () =>
        response("planning_material", {
          activityCode: "4.3.1",
          extra: "fabricated",
        }, "1"),
    })
  );
  await assertRejects(() =>
    runPlanningAgent({
      state: createScenario("provider-error"),
      mission,
      budget: budget(),
      step: async () => {
        throw new Error("offline failure");
      },
    })
  );
  await assertRejects(() =>
    runPlanningAgent({
      state: createScenario("bound"),
      mission,
      budget: budget(),
      maxIterations: 1,
      step: async () =>
        response("planning_material", { activityCode: "4.3.1" }, "1"),
    })
  );
});

Deno.test("meteredStep-compatible request is bounded and state remains unchanged", async () => {
  const state = createScenario("planning-integration");
  const before = JSON.stringify(state);
  const q = queue(
    response("planning_schedule", { activityCode: "4.3.1" }, "1"),
    response("planning_material", { activityCode: "4.3.1" }, "2"),
    response("planning_ask_question", {
      activityCode: "4.3.1",
      evidence: ["gantt:4.3.1"],
    }, "3"),
  );
  await runPlanningAgent({ state, mission, budget: budget(), step: q.step });
  assertEquals(JSON.stringify(state), before);
  assertEquals(q.seen[0].request.tools.length > 0, true);
  assertEquals(
    q.seen[0].request.maxOutputTokens <= budget().limits.maxOutputTokens,
    true,
  );
});
