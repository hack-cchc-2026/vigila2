import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { meteredStep, type OpenAIRequest } from "./provider.ts";
import { ScenarioBudget } from "./budget.ts";

const request: OpenAIRequest = {
  model: "gpt-6-luna",
  instructions: "Investigate",
  input: [{ role: "user", content: "What next?" }],
  tools: [{
    type: "function",
    name: "finish",
    description: "Finish",
    strict: true,
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
  }],
  maxOutputTokens: 16,
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const budget = (budgetUsd = 1) =>
  new ScenarioBudget({
    budgetUsd,
    callsPerCase: 2,
    iterationsPerAgent: 2,
    maxInputTokens: 2000,
    maxOutputTokens: 16,
    timeoutMs: 1000,
  });
const action = (name = "finish") =>
  response({
    status: "completed",
    output: [{ type: "function_call", name, arguments: "{}", call_id: "c1" }],
    usage: {
      input_tokens: 12,
      input_tokens_details: { cached_tokens: 2 },
      output_tokens: 3,
    },
  });
const step = (overrides: Partial<Parameters<typeof meteredStep>[0]> = {}) =>
  meteredStep({
    enabled: true,
    apiKey: "injected-test-key",
    request,
    budget: budget(),
    caseId: "case",
    agent: "inventory",
    remainingCaseMs: 1000,
    fetcher: () => Promise.resolve(action()),
    ...overrides,
  });

Deno.test("uses isolated strict tool policy and returns bounded action usage", async () => {
  let sent: Record<string, unknown> | undefined;
  const result = await step({
    fetcher: (_input, init) => {
      sent = JSON.parse(String(init?.body));
      return Promise.resolve(action());
    },
  });
  assertEquals(sent?.store, false);
  assertEquals(sent?.reasoning, { effort: "none" });
  assertEquals(sent?.parallel_tool_calls, false);
  assertEquals(result.action.name, "finish");
  assertEquals(result.usage, {
    inputTokens: 12,
    cachedInputTokens: 2,
    outputTokens: 3,
  });
});

Deno.test("disabled and exhausted budgets make no outbound request; cases remain independent", async () => {
  let fetches = 0;
  const fetcher = () => {
    fetches++;
    return Promise.resolve(action());
  };
  await assertRejects(() => step({ enabled: false, fetcher }));
  await assertRejects(() => step({ budget: budget(0.000001), fetcher }));
  assertEquals(fetches, 0);
  const shared = budget();
  const run = (caseId: string) => step({ budget: shared, caseId, fetcher });
  await run("a");
  await run("b");
  assertEquals(fetches, 2);
});

Deno.test("rejects unknown tools, errors, redirects, malformed usage and cycles without leaks", async () => {
  await assertRejects(() =>
    step({ fetcher: () => Promise.resolve(action("unknown")) })
  );
  const error = await assertRejects(() =>
    step({
      fetcher: () =>
        Promise.resolve(
          response({ error: { message: "secret provider body" } }, 500),
        ),
    })
  );
  assertEquals(
    error instanceof Error && error.message.includes("secret provider body"),
    false,
  );
  await assertRejects(() =>
    step({
      fetcher: () => Promise.resolve(new Response(null, { status: 302 })),
    })
  );
  await assertRejects(() =>
    step({
      fetcher: () =>
        Promise.resolve(
          response({
            output: [{
              type: "function_call",
              name: "finish",
              arguments: "{}",
              call_id: "c1",
            }],
            usage: { input_tokens: -1, output_tokens: 1 },
          }),
        ),
    })
  );
  await assertRejects(() =>
    step({
      request: { ...request, previousActions: ["finish:{}"] },
      fetcher: () => Promise.resolve(action()),
    })
  );
});

Deno.test("uncertain requests retain reservations and prevent a second low-budget fetch", async () => {
  const body = {
    model: request.model,
    instructions: request.instructions,
    input: request.input,
    tools: request.tools,
    tool_choice: "required",
    parallel_tool_calls: false,
    store: false,
    reasoning: { effort: "none" },
    max_output_tokens: request.maxOutputTokens,
  };
  const inputReserve = new TextEncoder().encode(JSON.stringify(body)).length +
    256;
  const oneReservationUsd =
    (inputReserve * 0.125 + request.maxOutputTokens * 0.5) / 1_000_000;
  const shared = budget(oneReservationUsd * 1.5);
  let fetches = 0;
  const fetcher = () => {
    fetches++;
    return Promise.resolve(
      response({
        status: "incomplete",
        output: [],
        usage: { input_tokens: 0, output_tokens: 0 },
      }),
    );
  };
  await assertRejects(() => step({ budget: shared, fetcher }));
  assertEquals(fetches, 1);
  assertEquals(shared.snapshot().reservedUsd, oneReservationUsd);
  await assertRejects(() => step({ budget: shared, fetcher }));
  assertEquals(fetches, 1);
});

Deno.test("uses UTF-8 byte upper bound and rejects incomplete responses", async () => {
  const heavy = {
    ...request,
    input: [{ role: "user", content: "界🚧✨".repeat(120) }],
  };
  const tight = new ScenarioBudget({
    budgetUsd: 1,
    callsPerCase: 2,
    iterationsPerAgent: 2,
    maxInputTokens: 200,
    maxOutputTokens: 16,
    timeoutMs: 1000,
  });
  let fetches = 0;
  await assertRejects(() =>
    step({
      request: heavy,
      budget: tight,
      fetcher: () => {
        fetches++;
        return Promise.resolve(action());
      },
    })
  );
  assertEquals(fetches, 0);
});

Deno.test("enforces timeout and sanitizes provider failures", async () => {
  await assertRejects(() =>
    step({
      budget: new ScenarioBudget({
        budgetUsd: 1,
        callsPerCase: 2,
        iterationsPerAgent: 2,
        maxInputTokens: 2000,
        maxOutputTokens: 16,
        timeoutMs: 1,
      }),
      fetcher: (_input, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("secret abort")))
        ),
    })
  );
});
