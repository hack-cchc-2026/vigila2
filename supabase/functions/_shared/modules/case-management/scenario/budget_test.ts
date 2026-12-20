import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { type Rate, ScenarioBudget } from "./budget.ts";

const rates: Rate = {
  inputPerMillion: 0.1,
  cachedInputPerMillion: 0.01,
  outputPerMillion: 0.5,
};

Deno.test("reserves worst-case scenario budget before calls and settles validated actual usage", () => {
  const budget = new ScenarioBudget({
    budgetUsd: 0.00002,
    callsPerCase: 2,
    iterationsPerAgent: 2,
    maxInputTokens: 100,
    maxOutputTokens: 16,
    timeoutMs: 1000,
  }, rates);
  assertThrows(() =>
    budget.reserve("case-expensive", "agent", 80, undefined, 50)
  );
  const reservation = budget.reserve("case-a", "agent", 80);
  assertEquals(budget.snapshot().reservedUsd > 0, true);
  reservation.settle({
    inputTokens: 40,
    cachedInputTokens: 10,
    outputTokens: 8,
  });
  assertEquals(budget.snapshot().spentUsd, 0.0000071);
  assertThrows(() => budget.reserve("case-b", "agent", 100, undefined, 50));
  assertThrows(() =>
    budget.reserve("case-c", "agent", 80, "blocked-expensive", 50)
  );
  assertEquals(budget.snapshot().calls, 1);
});

Deno.test("enforces call, iteration, repeated-action and token limits across cases", () => {
  const budget = new ScenarioBudget({
    budgetUsd: 1,
    callsPerCase: 4,
    iterationsPerAgent: 2,
    maxInputTokens: 100,
    maxOutputTokens: 10,
    timeoutMs: 1000,
  }, rates);
  const reservation = budget.reserve("case-a", "agent", 20, "case-a:action-x");
  reservation.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
  assertThrows(() =>
    budget.reserve("case-a", "agent", 20, "case-a:action-x", 10)
  );
  const caseBFirst = budget.reserve(
    "case-b",
    "agent",
    20,
    "case-b:action-x",
    10,
  );
  caseBFirst.settle({ inputTokens: 10, cachedInputTokens: 0, outputTokens: 1 });
  const caseBSecond = budget.reserve(
    "case-b",
    "agent",
    20,
    "case-b:second-action",
    10,
  );
  caseBSecond.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
  assertThrows(() =>
    budget.reserve("case-b", "agent", 20, "case-b:third-action", 10)
  );
  const caseCAgentFirst = budget.reserve(
    "case-c",
    "other-agent",
    20,
    "case-c:action-x",
  );
  caseCAgentFirst.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
  assertThrows(() => budget.reserve("case-c", "agent", 101));
  const agentIteration = budget.reserve(
    "case-c",
    "agent",
    20,
    "case-c:agent-action",
    10,
  );
  agentIteration.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
  const agentSecond = budget.reserve(
    "case-c",
    "agent",
    20,
    "case-c:second-agent-action",
    10,
  );
  agentSecond.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
  assertThrows(() =>
    budget.reserve("case-c", "agent", 20, "case-c:third-action", 10)
  );
  const independent = budget.reserve(
    "case-d",
    "agent",
    20,
    "case-d:action-x",
    10,
  );
  independent.settle({
    inputTokens: 10,
    cachedInputTokens: 0,
    outputTokens: 1,
  });
});

Deno.test("rejects invalid configuration and usage without releasing uncertain reservation", () => {
  assertThrows(() =>
    new ScenarioBudget({
      budgetUsd: -1,
      callsPerCase: 1,
      iterationsPerAgent: 1,
      maxInputTokens: 1,
      maxOutputTokens: 1,
      timeoutMs: 1,
    }, rates)
  );
  const budget = new ScenarioBudget({
    budgetUsd: 1,
    callsPerCase: 1,
    iterationsPerAgent: 1,
    maxInputTokens: 10,
    maxOutputTokens: 10,
    timeoutMs: 1000,
  }, rates);
  const reservation = budget.reserve("case", "agent", 10);
  assertThrows(() =>
    reservation.settle({
      inputTokens: -1,
      cachedInputTokens: 0,
      outputTokens: 1,
    })
  );
  assertEquals(budget.snapshot().reservedUsd > 0, true);
});
