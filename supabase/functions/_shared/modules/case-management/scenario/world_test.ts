import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import { createScenario, project, receive } from "./state.ts";
import {
  advanceScenarioTime,
  changeActivityPlan,
  consume,
  delaySupplier,
  setOpeningStock,
  setProgress,
  setRestriction,
  setStock,
} from "./world.ts";

Deno.test("world mutations are immutable and time/plan changes move planning facts", () => {
  const initial = createScenario("world");
  const progressed = advanceScenarioTime(initial, "2027-12-10");
  const changed = changeActivityPlan(progressed, "4.3.1", {
    start: "2027-12-20",
  });
  assertEquals(initial.needs[0].fecha, "2027-12-15");
  assertEquals(changed.needs[0].fecha, "2027-12-20");
  assertEquals(changed.world.asOf, "2027-12-10");
});

Deno.test("consumption uses effective net stock, preserves event history and checks each successive projection", () => {
  let state = createScenario("effective-stock");
  state = setOpeningStock(state, 150);
  state = consume(
    state,
    "plancha-yeso-carton-15mm",
    20,
    "first",
    "2027-12-10T00:00:00Z",
  );
  assertEquals(project(state, "4.3.1").stock, 130);
  state = consume(
    state,
    "plancha-yeso-carton-15mm",
    20,
    "second",
    "2027-12-11T00:00:00Z",
  );
  assertEquals(project(state, "4.3.1").stock, 110);
  state = consume(
    state,
    "plancha-yeso-carton-15mm",
    10,
    "same-time",
    "2027-12-11T00:00:00Z",
  );
  assertEquals(project(state, "4.3.1").stock, 100);
  const before = structuredClone(state);
  assertThrows(() =>
    consume(
      state,
      "plancha-yeso-carton-15mm",
      81,
      "overdraw",
      "2027-12-12T00:00:00Z",
    )
  );
  assertEquals(state, before);
});

Deno.test("consumption follows the inventory cutoff for equal and later timestamps", () => {
  const state = setOpeningStock(createScenario("cutoff-consumption"), 150);
  const sameCutoff = consume(
    state,
    "plancha-yeso-carton-15mm",
    20,
    "at-cutoff",
    "2027-12-01T00:00:00.000Z",
  );
  assertEquals(project(sameCutoff, "4.3.1").stock, 150);
  const later = consume(
    sameCutoff,
    "plancha-yeso-carton-15mm",
    20,
    "after-cutoff",
    "2027-12-02T00:00:00.000Z",
  );
  assertEquals(project(later, "4.3.1").stock, 130);
});

Deno.test("absolute stock changes preserve movement history and deduplication", () => {
  let state = createScenario("absolute-stock");
  state = receive(state, {
    eventId: "e",
    receiptId: "r",
    quantity: 12,
    authorized: true,
    at: "2027-12-02T00:00:00Z",
  });
  state = setStock(state, 100);
  assertEquals(state.movements.length, 1);
  assertEquals(project(state, "4.3.1").stock, 100);
  assertEquals(project(state, "4.3.1").available, 70);
  state = receive(state, {
    eventId: "e",
    receiptId: "r",
    quantity: 12,
    authorized: true,
    at: "2027-12-02T00:00:00Z",
  });
  assertEquals(project(state, "4.3.1").stock, 100);
  state = receive(state, {
    eventId: "later",
    receiptId: "r2",
    quantity: 5,
    authorized: true,
    at: "2027-12-03T00:00:00Z",
  });
  assertEquals(project(state, "4.3.1").stock, 105);
  state = setStock(state, 0);
  assertEquals(project(state, "4.3.1").stock, 0);
});

Deno.test("stock updates, consumption and supplier delays are evidenced", () => {
  let state = setOpeningStock(createScenario("stock"), 150);
  state = consume(
    state,
    "plancha-yeso-carton-15mm",
    20,
    "consume-1",
    "2027-12-10T00:00:00Z",
  );
  assertEquals(project(state, "4.3.1").stock, 130);
  state = delaySupplier(state, "supplier-1", "2027-12-18", "delay-1");
  assertEquals(state.world.supplierDelays[0].arrival, "2027-12-18");
  assert(state.world.evidence.includes("scenario:stock:delay:delay-1"));
});

Deno.test("progress and restrictions are visible and invalid commands are atomic", () => {
  const state = createScenario("atomic");
  const before = structuredClone(state);
  assertThrows(() =>
    consume(state, "plancha-yeso-carton-15mm", 0, "bad", "2027-12-10T00:00:00Z")
  );
  assertEquals(state, before);
  const next = setRestriction(
    state,
    "4.3.1",
    "espacio",
    "acceso restringido",
    "restriction-1",
  );
  const final = setProgress(next, "4.3.1", 0.5);
  assertEquals(final.world.progress["4.3.1"], 0.5);
  assertEquals(final.world.restrictions.length, 1);
});
