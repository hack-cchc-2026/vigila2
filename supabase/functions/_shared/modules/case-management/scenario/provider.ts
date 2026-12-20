import { OFFICIAL_RATE, ScenarioBudget, type Usage } from "./budget.ts";

export type OpenAITool = {
  type: "function";
  name: string;
  description: string;
  strict: true;
  parameters: Record<string, unknown>;
};
export type OpenAIRequest = {
  model: string;
  instructions: string;
  input: unknown[];
  tools: OpenAITool[];
  maxOutputTokens: number;
  previousActions?: string[];
};
export type ModelAction = {
  name: string;
  arguments: Record<string, unknown>;
  callId: string;
};
export type ModelResult = {
  action: ModelAction;
  usage: Usage;
  latencyMs: number;
};

function safeError(): Error {
  return new Error(
    "OpenAI model request failed or returned an invalid response.",
  );
}
function safeObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function serializedBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

const MODEL = "gpt-6-luna";
const CONTEXT_LIMIT = 272_000;

export type MeteredStepOptions = {
  enabled: boolean;
  apiKey?: string;
  budget: ScenarioBudget;
  caseId: string;
  agent: string;
  request: OpenAIRequest;
  fetcher?: typeof fetch;
  remainingCaseMs: number;
};

export async function meteredStep(
  options: MeteredStepOptions,
): Promise<ModelResult> {
  if (
    options.enabled !== true || !options.apiKey ||
    options.request.model !== MODEL ||
    options.budget.rate.inputPerMillion !== OFFICIAL_RATE.inputPerMillion ||
    options.budget.rate.cachedInputPerMillion !==
      OFFICIAL_RATE.cachedInputPerMillion ||
    options.budget.rate.outputPerMillion !== OFFICIAL_RATE.outputPerMillion ||
    !Number.isSafeInteger(options.remainingCaseMs) ||
    options.remainingCaseMs <= 0
  ) throw safeError();
  const request = options.request;
  if (request.maxOutputTokens > options.budget.limits.maxOutputTokens) {
    throw safeError();
  }
  const bodyBytes = serializedBytes({
    model: request.model,
    instructions: request.instructions,
    input: request.input,
    tools: request.tools,
    tool_choice: "required",
    parallel_tool_calls: false,
    store: false,
    reasoning: { effort: "none" },
    max_output_tokens: request.maxOutputTokens,
  });
  const reservedInput = bodyBytes + 256;
  if (
    reservedInput > CONTEXT_LIMIT ||
    reservedInput > options.budget.limits.maxInputTokens
  ) throw safeError();
  const reservation = options.budget.reserve(
    options.caseId,
    options.agent,
    reservedInput,
    undefined,
    request.maxOutputTokens,
  );
  try {
    const result = await callOpenAI({
      apiKey: options.apiKey,
      request,
      fetcher: options.fetcher,
      timeoutMs: Math.min(
        options.budget.limits.timeoutMs,
        options.remainingCaseMs,
      ),
    });
    reservation.settle(result.usage);
    return result;
  } catch (error) {
    throw error;
  }
}

async function callOpenAI(
  options: {
    apiKey: string;
    request: OpenAIRequest;
    fetcher?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<ModelResult> {
  const { apiKey, request } = options;
  if (
    !apiKey.trim() || !request.model.trim() || !request.instructions.trim() ||
    !Number.isSafeInteger(request.maxOutputTokens) ||
    request.maxOutputTokens <= 0 || request.tools.length === 0
  ) throw safeError();
  for (const tool of request.tools) {
    if (
      tool.type !== "function" || tool.strict !== true ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(tool.name) || !tool.description.trim() ||
      !safeObject(tool.parameters)
    ) throw safeError();
  }
  const input = {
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
  if (serializedBytes(input) > 1_000_000) throw safeError();
  const controller = new AbortController();
  const timeout = options.timeoutMs ?? 30_000;
  if (!Number.isSafeInteger(timeout) || timeout <= 0) throw safeError();
  const timer = setTimeout(() => controller.abort(), timeout);
  const started = performance.now();
  try {
    const response = await (options.fetcher ?? fetch)(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        redirect: "error",
        signal: controller.signal,
        headers: {
          "authorization": `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(input),
      },
    );
    if (!response.ok) throw safeError();
    const body: unknown = await response.json();
    if (
      !safeObject(body) || body.status !== "completed" ||
      !Array.isArray(body.output) || !safeObject(body.usage)
    ) throw safeError();
    const calls = body.output.filter((item) =>
      safeObject(item) && item.type === "function_call"
    );
    if (calls.length !== 1) throw safeError();
    const call = calls[0] as Record<string, unknown>;
    if (
      typeof call.name !== "string" || !request.tools.some((tool) =>
        tool.name === call.name
      ) || typeof call.arguments !== "string" ||
      typeof call.call_id !== "string"
    ) throw safeError();
    let args: unknown;
    try {
      args = JSON.parse(call.arguments);
    } catch {
      throw safeError();
    }
    if (!safeObject(args)) throw safeError();
    const actionKey = `${call.name}:${JSON.stringify(args)}`;
    if (request.previousActions?.includes(actionKey)) throw safeError();
    const usage = body.usage;
    const details = safeObject(usage.input_tokens_details)
      ? usage.input_tokens_details
      : {};
    const inputTokens = usage.input_tokens;
    const cachedInputTokens = details.cached_tokens ?? 0;
    const outputTokens = usage.output_tokens;
    if (
      ![inputTokens, cachedInputTokens, outputTokens].every((n) =>
        typeof n === "number" && Number.isSafeInteger(n) && n >= 0
      ) || (cachedInputTokens as number) > (inputTokens as number)
    ) throw safeError();
    const resultUsage: Usage = {
      inputTokens: inputTokens as number,
      cachedInputTokens: cachedInputTokens as number,
      outputTokens: outputTokens as number,
    };
    return {
      action: { name: call.name, arguments: args, callId: call.call_id },
      usage: resultUsage as Usage,
      latencyMs: Math.max(0, performance.now() - started),
    };
  } catch {
    throw safeError();
  } finally {
    clearTimeout(timer);
  }
}
