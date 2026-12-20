import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { proyectar } from "../../inventory/domain/shortages.ts";
import { createScenario, observe, project, receive } from "./state.ts";

const at = "2027-12-10T10:00:00Z";
const validReceipt = { eventId: "event-1", receiptId: "guide-12", quantity: 12, authorized: true, at };

Deno.test("projects the Obra A shortage from inventory domain math", () => {
  const result = project(createScenario("obra-a"), "4.3.1");
  assertEquals({ stock: result.stock, reserved: result.reserved, available: result.available, required: result.required, shortage: result.shortage },
    { stock: 130, reserved: 30, available: 100, required: 120, shortage: 20 });
  assertEquals(result.evidence.length > 0, true);
});

Deno.test("authorized receipt updates effective totals once and replay is idempotent", () => {
  let state = receive(createScenario("obra-a"), validReceipt);
  assertEquals({ stock: project(state, "4.3.1").stock, reserved: project(state, "4.3.1").reserved,
    available: project(state, "4.3.1").available, shortage: project(state, "4.3.1").shortage },
    { stock: 142, reserved: 30, available: 112, shortage: 8 });
  state = receive(state, { ...validReceipt, eventId: "different-event", at: "2027-12-10T10:01:00Z" });
  assertEquals(state.movements.length, 1);
  assertEquals(project(state, "4.3.1").stock, 142);
});

Deno.test("only literal true authorizes; every rejected command preserves full public state", () => {
  const state = createScenario("atomic");
  const before = structuredClone(state);
  for (const authorized of [false, "false", 1] as unknown[]) {
    assertThrows(() => receive(state, { ...validReceipt, authorized } as never));
    assertEquals(state, before);
  }
});

Deno.test("receipts require positive safe integer quantities and cannot overflow stock", () => {
  const state = createScenario("bounds");
  for (const quantity of [0, -1, 1.5, Number.MAX_SAFE_INTEGER] ) {
    assertThrows(() => receive(state, { ...validReceipt, receiptId: `guide-${quantity}`, quantity }));
    assertEquals(state, createScenario("bounds"));
  }
  const nearLimit = createScenario("near-limit");
  const highBase = { ...nearLimit, inventory: nearLimit.inventory.map((row) => ({ ...row, stock: Number.MAX_SAFE_INTEGER - 2, reservado: 0 })) };
  assertThrows(() => receive(highBase, { ...validReceipt, quantity: 3 }));
  assertEquals(highBase.movements.length, 0);
});

Deno.test("receipt keys reject whitespace padding and valid duplicate receipts are idempotent", () => {
  const state = createScenario("keys");
  assertThrows(() => receive(state, { ...validReceipt, receiptId: " guide-12 " }));
  assertEquals(state, createScenario("keys"));
  assertEquals(receive(receive(state, validReceipt), { ...validReceipt, eventId: "event-2" }).movements.length, 1);
});

Deno.test("receipt identities reject conflicts atomically and camera events cannot become receipts", () => {
  const initial = createScenario("identity");
  const first = receive(initial, validReceipt);
  for (const conflicting of [
    { ...validReceipt, receiptId: "another" },
    { ...validReceipt, eventId: "event-2", quantity: 22 },
  ]) {
    assertThrows(() => receive(first, conflicting));
    assertEquals(first, receive(initial, validReceipt));
  }
  const observed = observe(initial, { eventId: "camera-1", description: "Material observado", at });
  assertThrows(() => receive(observed, { ...validReceipt, eventId: "camera-1" }));
  assertEquals(observed.movements.length, 0);
  assertEquals(observed.receipts.length, 0);
});

Deno.test("receipt event IDs and timestamps are canonical, real, and after inventory cutoffs", () => {
  const initial = createScenario("dates");
  for (const bad of [
    { ...validReceipt, eventId: " event-1" },
    { ...validReceipt, eventId: "" },
    { ...validReceipt, at: "2027-02-30T10:00:00.000Z" },
    { ...validReceipt, at: "2027-11-30T23:59:59.000Z" },
  ]) {
    assertThrows(() => receive(initial, bad));
    assertEquals(initial.movements.length, 0);
    assertEquals(initial.receipts.length, 0);
  }
  assertThrows(() => observe(initial, { eventId: " event-1", description: "camera", at }));
  assertEquals(initial.observations.length, 0);
});

Deno.test("scenario projection matches direct inventory math for multiple receipt quantities", () => {
  for (const quantity of [1, 8, 12, 20, 100]) {
    const state = receive(createScenario(`diff-${quantity}`), { ...validReceipt, receiptId: `diff-${quantity}`, quantity });
    const direct = proyectar({
      inventario: [{ id: "base", material: "plancha-yeso-carton-15mm", unidad: "planchas", zone_id: "acopio-a", stock: 130, reservado: 30, actualizado: "2027-12-01T00:00:00.000Z" }],
      movimientos: [{ id: "direct-receipt", material: "plancha-yeso-carton-15mm", zone_id: "acopio-a", cantidad: quantity, origen: "guia", confirmado: true, confirmadoEn: at, evidence: ["receipt:direct"], creado: at }],
      necesidades: [{ id: "need", actividad: "4.3.1", descripcion: "Tabiquería piso 3", material: "plancha-yeso-carton-15mm", cantidad: 120, fecha: "2027-12-15", zone_id: "piso-3" }],
    }, { actividad: "4.3.1", material: "plancha-yeso-carton-15mm", fecha: "9999-12-31" });
    assertEquals(project(state, "4.3.1").available, direct.existencias[0].disponible);
    assertEquals(project(state, "4.3.1").stock, direct.existencias[0].stock + quantity);
    assertEquals(project(state, "4.3.1").reserved, direct.existencias[0].reservado);
  }
});

Deno.test("sufficient stock has zero shortage", () => {
  const state = createScenario("enough", { required: 100 });
  assertEquals(project(state, "4.3.1").shortage, 0);
});

Deno.test("camera observation remains evidence-only and scenario state is isolated", () => {
  const first = createScenario("obra-a");
  const second = createScenario("obra-b");
  const observed = observe(first, { eventId: "camera-1", description: "Material observado", at });
  assertEquals(project(observed, "4.3.1").available, 100);
  assertEquals(observed.observations.length, 1);
  assertEquals(second.observations.length, 0);
  assertEquals(project(second, "4.3.1").available, 100);
});

Deno.test("missing requirement remains unknown rather than zero", () => {
  assertEquals(project(createScenario("incomplete", { required: null }), "4.3.1").shortage, null);
});
