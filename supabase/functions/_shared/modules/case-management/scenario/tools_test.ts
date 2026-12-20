import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import { createScenario, receive } from "./state.ts";
import { changeActivityPlan, delaySupplier, setProgress } from "./world.ts";
import {
  inventorySnapshot,
  planningSnapshot,
  SPECIALIST_TOOLS,
} from "./tools.ts";
import { GANTT_OBRA_A } from "../../planning/site-a-schedule.ts";
import { predecesorasPendientes, ventana } from "../../planning/gantt.ts";

Deno.test("inventory tool reports shortage, sufficient stock and unknown requirement from same snapshot", () => {
  const state = createScenario("tool");
  assertEquals(inventorySnapshot(state, "4.3.1").shortage, 20);
  assertEquals(
    inventorySnapshot({
      ...state,
      needs: state.needs.map((n) => ({ ...n, cantidad: 80 })),
    }, "4.3.1").shortage,
    0,
  );
  assertEquals(
    inventorySnapshot({
      ...state,
      needs: state.needs.map((n) => ({ ...n, cantidad: null })),
    }, "4.3.1").shortage,
    null,
  );
});

Deno.test("planning tool reflects plan overrides, completed predecessors, merged bounds and delay identity", () => {
  let state = createScenario("plan");
  state = changeActivityPlan(state, "4.3.1", {
    start: "2027-12-18",
    end: "2027-12-31",
  });
  state = setProgress(state, "3.16", 1);
  state = delaySupplier(state, "supplier-42", "2027-12-20", "delay-1");
  const result = planningSnapshot(state, "4.3.1", "2027-12-17");
  assertEquals(result.activity.inicio, "2027-12-18");
  assertEquals(result.activity.fin, "2027-12-31");
  assert(!result.predecessors.some((item) => item.edt === "3.16"));
  assert(
    result.lookahead.some((item) =>
      item.edt === "4.3.1" && item.inicio === "2027-12-18"
    ),
  );
  assertEquals(result.supplierDelays[0].supplierId, "supplier-42");
  assert(result.evidence.includes("scenario:supplier-delay:delay-1"));
  assertThrows(() => planningSnapshot(state, "4.3.1", "2027-02-30"));
  const startOnly = planningSnapshot(
    changeActivityPlan(createScenario("start-only"), "4.3.1", {
      start: "2027-12-20",
    }),
    "4.3.1",
  );
  assertEquals(startOnly.activity.fin, "2027-12-28");
  const endOnly = planningSnapshot(
    changeActivityPlan(createScenario("end-only"), "4.3.1", {
      end: "2027-12-30",
    }),
    "4.3.1",
  );
  assertEquals(endOnly.activity.inicio, "2027-12-15");
});

Deno.test("inventory tool reports the actual movements included in its projection", () => {
  let state = createScenario("movement-tool");
  state = receive(state, {
    eventId: "e",
    receiptId: "receipt",
    quantity: 12,
    authorized: true,
    at: "2027-12-02T00:00:00Z",
  });
  const result = inventorySnapshot(state, "4.3.1");
  assertEquals(result.movements.length, 1);
  assertEquals(result.movements[0].id, "movement-tool:receipt:receipt");
  assert(result.evidence.includes("receipt:receipt"));
});

Deno.test("tool registry matches wire names and unchanged Gantt domain projections", () => {
  assertEquals(
    SPECIALIST_TOOLS.map((tool) => tool.name).sort(),
    ["inventory_get_requirement_and_stock", "planning_get_activity_schedule"]
      .sort(),
  );
  const state = createScenario("differential");
  const result = planningSnapshot(state, "4.3.1", "2027-12-17");
  assertEquals(
    result.lookahead.map((item) => item.edt),
    ventana(GANTT_OBRA_A, "2027-12-17").map((item) => item.edt),
  );
  const selected = GANTT_OBRA_A.actividades.find((item) =>
    item.edt === "4.3.1"
  )!;
  assertEquals(
    result.predecessors.map((item) => item.edt),
    predecesorasPendientes(GANTT_OBRA_A, selected).map((item) =>
      item.actividad.edt
    ),
  );
  assert(
    result.evidence.includes("predecesora:3.16") ||
      result.evidence.includes("predecesora:3.17"),
  );
});

Deno.test("tool inputs are validated", () => {
  assertThrows(() => inventorySnapshot(createScenario("bad"), " "));
  assertThrows(() => planningSnapshot(createScenario("bad"), "missing"));
});
