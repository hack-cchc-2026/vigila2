export type Rate = {
  inputPerMillion: number;
  cachedInputPerMillion: number;
  outputPerMillion: number;
};
export type Usage = {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
};
export type BudgetLimits = {
  budgetUsd: number;
  callsPerCase: number;
  iterationsPerAgent: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  timeoutMs: number;
};
export const OFFICIAL_RATE: Rate = Object.freeze({
  inputPerMillion: 0.1,
  cachedInputPerMillion: 0.01,
  outputPerMillion: 0.5,
});

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
function validCount(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}
function upperBoundCost(usage: Usage, rate: Rate): number {
  return ((usage.inputTokens - usage.cachedInputTokens) * 0.125 +
    usage.cachedInputTokens * rate.cachedInputPerMillion +
    usage.outputTokens * rate.outputPerMillion) / 1_000_000;
}
function cost(usage: Usage, rate: Rate): number {
  return ((usage.inputTokens - usage.cachedInputTokens) * rate.inputPerMillion +
    usage.cachedInputTokens * rate.cachedInputPerMillion +
    usage.outputTokens * rate.outputPerMillion) / 1_000_000;
}

export class ScenarioBudget {
  #spent = 0;
  #reserved = 0;
  #upperBound = 0;
  #uncertainHold = 0;
  #calls = new Map<string, number>();
  #iterations = new Map<string, number>();
  #actions = new Set<string>();
  readonly limits: Readonly<BudgetLimits>;
  readonly rate: Readonly<Rate>;
  constructor(
    limits: BudgetLimits,
    rate: Rate = OFFICIAL_RATE,
  ) {
    if (
      !positive(limits.budgetUsd) || !validCount(limits.callsPerCase) ||
      !validCount(limits.iterationsPerAgent) ||
      !validCount(limits.maxInputTokens) ||
      !validCount(limits.maxOutputTokens) || !validCount(limits.timeoutMs) ||
      rate.inputPerMillion !== OFFICIAL_RATE.inputPerMillion ||
      rate.cachedInputPerMillion !== OFFICIAL_RATE.cachedInputPerMillion ||
      rate.outputPerMillion !== OFFICIAL_RATE.outputPerMillion
    ) throw new Error("Invalid model budget configuration.");
    this.limits = Object.freeze({ ...limits });
    this.rate = Object.freeze({ ...rate });
  }
  reserve(
    caseId: string,
    agent: string,
    inputTokens: number,
    action?: string,
    outputTokens = this.limits.maxOutputTokens,
  ) {
    if (
      !caseId.trim() || !agent.trim() || !validCount(inputTokens) ||
      inputTokens > this.limits.maxInputTokens || !validCount(outputTokens) ||
      outputTokens > this.limits.maxOutputTokens
    ) throw new Error("Invalid or over-limit model request.");
    const callKey = caseId;
    const iterationKey = `${caseId}:${agent}`;
    if (
      (this.#calls.get(callKey) ?? 0) >= this.limits.callsPerCase ||
      (this.#iterations.get(iterationKey) ?? 0) >=
        this.limits.iterationsPerAgent
    ) throw new Error("Scenario model call limit reached.");
    if (action && this.#actions.has(action)) {
      throw new Error("Repeated model action detected.");
    }
    const reservationUsd = (inputTokens * 0.125 +
      outputTokens * this.rate.outputPerMillion) / 1_000_000;
    if (
      this.#upperBound + this.#uncertainHold + reservationUsd >
        this.limits.budgetUsd
    ) {
      throw new Error("Scenario model budget exceeded.");
    }
    this.#calls.set(callKey, (this.#calls.get(callKey) ?? 0) + 1);
    this.#iterations.set(
      iterationKey,
      (this.#iterations.get(iterationKey) ?? 0) + 1,
    );
    if (action) this.#actions.add(action);
    this.#reserved += reservationUsd;
    this.#upperBound += reservationUsd;
    let settled = false;
    return {
      reservationUsd,
      settle: (usage: Usage) => {
        if (
          settled || !Number.isSafeInteger(usage.inputTokens) ||
          !Number.isSafeInteger(usage.cachedInputTokens) ||
          !Number.isSafeInteger(usage.outputTokens) || usage.inputTokens < 0 ||
          usage.cachedInputTokens < 0 ||
          usage.cachedInputTokens > usage.inputTokens ||
          usage.outputTokens < 0 || usage.inputTokens > inputTokens ||
          usage.outputTokens > outputTokens
        ) throw new Error("Invalid or over-limit model usage.");
        const actual = cost(usage, this.rate);
        this.#reserved -= reservationUsd;
        this.#spent += actual;
        this.#upperBound -= reservationUsd - actual;
        this.#uncertainHold += Math.max(
          0,
          upperBoundCost(usage, this.rate) - actual,
        );
        settled = true;
      },
    };
  }
  snapshot() {
    return {
      spentUsd: this.#spent,
      reservedUsd: this.#reserved,
      upperBoundUsd: this.#upperBound + this.#uncertainHold,
      calls: [...this.#calls.values()].reduce((a, b) => a + b, 0),
    };
  }
}
