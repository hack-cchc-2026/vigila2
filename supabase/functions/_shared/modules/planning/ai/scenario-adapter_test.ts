import { assertEquals } from "jsr:@std/assert@1";
import { ScenarioBudget } from "../../case-management/scenario/budget.ts";
import {
  meteredStep,
  type ModelResult,
} from "../../case-management/scenario/provider.ts";
import {
  createScenario,
  receive,
} from "../../case-management/scenario/state.ts";
import {
  advanceScenarioTime,
  consume,
} from "../../case-management/scenario/world.ts";
import {
  type PlanningStepOptions,
  runPlanningAgent,
} from "./scenario-agent.ts";

Deno.test("runPlanningAgent with real meteredStep and synthetic offline provider", async () => {
  const budget = new ScenarioBudget({
    budgetUsd: 1,
    callsPerCase: 8,
    iterationsPerAgent: 8,
    maxInputTokens: 20_000,
    maxOutputTokens: 700,
    timeoutMs: 5_000,
  });
  const received = receive(createScenario("planning-adapter"), {
    eventId: "receipt-12",
    receiptId: "guide-12",
    quantity: 12,
    authorized: true,
    at: "2027-12-10T10:00:00Z",
  });
  const state = advanceScenarioTime(
    consume(
      received,
      received.inventory[0].material,
      5,
      "consume-five",
      "2027-12-11T10:00:00Z",
    ),
    "2027-12-15",
  );
  const before = JSON.stringify(state);
  const calls = [
    "planning_schedule",
    "planning_material",
    "planning_assess_impact",
    "planning_finish",
  ];
  const requests: Record<string, unknown>[] = [];
  const fetcher: typeof fetch = (_input, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    requests.push(body);
    const name = calls[requests.length - 1];
    const action = name === "planning_finish"
      ? {
        activityCode: "4.3.1",
        evidence: [
          "gantt:4.3.1",
          "necesidades:planning-adapter:need-4.3.1",
          "inventario:planning-adapter:stock-1",
          "scenario:planning-adapter:replenishment-lead:4.3.1:3wd",
        ],
      }
      : { activityCode: "4.3.1" };
    const output = [{
      type: "function_call",
      name,
      call_id: `planning-${requests.length}`,
      arguments: JSON.stringify(action),
    }];
    return Promise.resolve(
      new Response(
        JSON.stringify({
          status: "completed",
          output,
          usage: {
            input_tokens: 30,
            output_tokens: 5,
            input_tokens_details: { cached_tokens: 0 },
          },
        }),
        { status: 200 },
      ),
    );
  };
  const step = (options: PlanningStepOptions) =>
    meteredStep({
      enabled: true,
      apiKey: "test-only",
      budget,
      caseId: options.caseId,
      agent: options.agent,
      request: options.request,
      remainingCaseMs: options.remainingCaseMs,
      fetcher,
    });
  const traces: Array<
    {
      actions: Array<{ name: string }>;
      usage: { inputTokens: number; outputTokens: number };
    }
  > = [];
  const result = await runPlanningAgent({
    state,
    mission: {
      caseId: "planning-adapter",
      agent: "planning",
      request: "Evalúa el efecto del faltante",
      context: { activityCode: "4.3.1" },
    },
    budget,
    step,
    replenishmentLeadTimeWorkingDays: 3,
    onTrace: (trace) => traces.push(trace),
  });
  assertEquals(calls.length, 4);
  assertEquals(requests.length, 4);
  assertEquals(result.humanAction, "none");
  const data = result.data as {
    facts: {
      material: { shortage: number };
      impact: {
        assessment: { arrivalDate: string; startDelayWorkingDays: number };
      };
    };
  };
  assertEquals(data.facts.material.shortage, 13);
  assertEquals(data.facts.impact.assessment.arrivalDate, "2027-12-20");
  assertEquals(data.facts.impact.assessment.startDelayWorkingDays, 3);
  assertEquals(result.evidence.includes("gantt:4.3.1"), true);
  assertEquals(
    result.evidence.includes(
      "scenario:planning-adapter:replenishment-lead:4.3.1:3wd",
    ),
    true,
  );
  assertEquals(traces.at(-1)?.actions.map((action) => action.name), calls);
  assertEquals(traces.at(-1)?.usage.inputTokens, 120);
  assertEquals(traces.at(-1)?.usage.outputTokens, 20);
  const finalInput = requests.at(-1)?.input as Array<Record<string, unknown>>;
  assertEquals(
    finalInput.filter((item) => item.type === "function_call_output").length,
    3,
  );
  assertEquals(JSON.stringify(state), before);
  assertEquals(budget.snapshot().calls, 4);
});
