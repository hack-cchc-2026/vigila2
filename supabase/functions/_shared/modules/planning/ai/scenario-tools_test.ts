import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  advanceScenarioTime,
  consume,
  delaySupplier,
} from "../../case-management/scenario/world.ts";
import {
  createScenario,
  project,
  receive,
} from "../../case-management/scenario/state.ts";
import { planningScenarioTools } from "./scenario-tools.ts";

Deno.test("schedule and material are independently queryable; official shortage is 20 then 13", () => {
  const state = createScenario("planning-tools");
  const tools = planningScenarioTools(state);
  assertEquals(tools.schedule("4.3.1").activity.inicio, "2027-12-15");
  assertEquals(tools.material("4.3.1").shortage, 20);
  const replenished = receive(state, {
    eventId: "receipt-event-12",
    receiptId: "guide-12",
    quantity: 12,
    authorized: true,
    at: "2027-12-10T10:00:00Z",
  });
  assertEquals(project(replenished, "4.3.1").shortage, 8);
  const moved = consume(
    replenished,
    state.inventory[0].material,
    5,
    "consume-five",
    "2027-12-11T10:00:00Z",
  );
  assertEquals(project(moved, "4.3.1").shortage, 13);
  assertEquals(planningScenarioTools(moved).material("4.3.1").shortage, 13);
  assertEquals(moved.movements.map((movement) => movement.evidence), [[
    "receipt:guide-12",
  ], ["scenario:planning-tools:consumption:consume-five"]]);
});

Deno.test("arrival is compared to planned start using working days and slack boundary", () => {
  const state = advanceScenarioTime(
    createScenario("planning-impact"),
    "2027-12-15",
  );
  const tools = planningScenarioTools(state);
  assertEquals(
    tools.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 3 })
      .assessment?.arrivalDate,
    "2027-12-20",
  );
  assertEquals(
    tools.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 3 })
      .assessment?.startDelayWorkingDays,
    3,
  );
  assertEquals(
    tools.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 59 })
      .assessment?.finishRisk,
    "within_slack",
  );
  assertEquals(
    tools.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 60 })
      .assessment?.finishRisk,
    "exceeds_slack",
  );
  const earlier = planningScenarioTools(
    advanceScenarioTime(createScenario("planning-earlier"), "2027-12-10"),
  );
  assertEquals(
    earlier.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 3 })
      .assessment?.startDelayWorkingDays,
    0,
  );
});

Deno.test("unknown need and missing lead ask; unrelated delay is not causal and state is immutable", () => {
  const base = createScenario("planning-unknown", { required: null });
  const state = delaySupplier(
    advanceScenarioTime(base, "2027-12-15"),
    "supplier-x",
    "2028-01-01",
    "unrelated",
  );
  const before = JSON.stringify(state);
  const tools = planningScenarioTools(state);
  assertEquals(
    tools.assessImpact("4.3.1", { replenishmentLeadTimeWorkingDays: 3 })
      .question,
    "Confirma la necesidad de material antes de evaluar el impacto en el programa.",
  );
  const shortState = delaySupplier(
    advanceScenarioTime(createScenario("planning-short"), "2027-12-15"),
    "unrelated-supplier",
    "2028-01-01",
    "unrelated-delay",
  );
  const short = planningScenarioTools(shortState);
  assertEquals(short.schedule("4.3.1").supplierDelays.length, 0);
  assertEquals(
    short.schedule("4.3.1").evidence.some((item) =>
      item.includes("supplier-delay")
    ),
    false,
  );
  const missingLead = short.assessImpact("4.3.1");
  assertEquals(
    missingLead.question,
    "¿Cuál es el plazo estimado de reposición para esta actividad, en días hábiles?",
  );
  assertEquals(
    missingLead.evidence?.some((item) => item.includes("unrelated-delay")),
    false,
  );
  const noNeed = planningScenarioTools(createScenario("planning-no-need"));
  const absent = noNeed.assessImpact("3.17");
  assertEquals(
    absent.question,
    "No hay una necesidad registrada para 3.17; confirma el requerimiento antes de evaluar el impacto en el programa.",
  );
  assertEquals(absent.evidence?.includes("gantt:3.17"), true);
  const estimate = short.assessImpact("4.3.1", {
    replenishmentLeadTimeWorkingDays: 1,
  });
  assertEquals(
    estimate.assessment?.evidence.some((item) => item.includes("delay")),
    false,
  );
  assertEquals(estimate.assessment?.evidence.includes("gantt:4.3.1"), true);
  assertEquals(
    estimate.assessment?.evidence.includes(
      "scenario:planning-short:replenishment-lead:4.3.1:1wd",
    ),
    true,
  );
  assertEquals(JSON.stringify(state), before);
  assertThrows(() => tools.assessImpact("missing"));
});

Deno.test("missing need returns no stock quantities or movements through the public material tool", () => {
  const state = createScenario("planning-no-need");
  const tools = planningScenarioTools(state);
  const result = tools.material("3.17");
  assertEquals(result.required, null);
  assertEquals(result.stock, null);
  assertEquals(result.reserved, null);
  assertEquals(result.available, null);
  assertEquals(result.shortage, null);
  assertEquals(result.movements, []);
  assertEquals(result.evidence, ["gantt:3.17"]);
});

Deno.test("sufficient stock does not promise readiness and invalid lead fails safely", () => {
  const state = createScenario("planning-stock");
  const enough = receive(state, {
    eventId: "receipt-enough-event",
    receiptId: "guide-enough",
    quantity: 100,
    authorized: true,
    at: "2027-12-10T10:00:00Z",
  });
  const tools = planningScenarioTools(enough);
  const result = tools.assessImpact("4.3.1", {
    replenishmentLeadTimeWorkingDays: 3,
  });
  assertEquals(result.kind, "no_shortage");
  assertEquals("question" in result, false);
  assertEquals("assessment" in result, false);
  assertEquals(
    result.message,
    "El saldo registrado cubre la necesidad; no se requiere reposición. Esto no confirma la liberación de la actividad.",
  );
  assertThrows(() =>
    planningScenarioTools(state).assessImpact("4.3.1", {
      replenishmentLeadTimeWorkingDays: -1,
    })
  );
  assertThrows(() =>
    planningScenarioTools(state).assessImpact("4.3.1", {
      replenishmentLeadTimeWorkingDays: NaN,
    })
  );
  assertThrows(() =>
    planningScenarioTools(state).assessImpact("4.3.1", {
      replenishmentLeadTimeWorkingDays: Number.MAX_SAFE_INTEGER,
    })
  );
});
