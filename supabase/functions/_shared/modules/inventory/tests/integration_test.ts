import { deepEqual, equal, rejects } from "node:assert/strict";
import { resolve } from "../application/resolve.ts";
import { demo } from "../infrastructure/demo.ts";
import { readInventory } from "../infrastructure/repository.ts";

const base = { agent: "inventory" as const, caseId: "prueba" };

Deno.test("guía recibida: obtiene las tres tablas en una sola instantánea", async () => {
  const tables = {
    inventory: demo.inventario.map((row) => ({
      id: row.id,
      material: row.material,
      unit: row.unidad,
      zone_id: row.zone_id,
      stock: row.stock,
      reserved: row.reservado,
      updated_at: row.actualizado,
    })),
    requirements: demo.necesidades.map((row) => ({
      id: row.id,
      activity: row.actividad,
      description: row.descripcion,
      material: row.material,
      quantity: row.cantidad,
      date: row.fecha,
      zone_id: row.zone_id,
    })),
    stock_movements: [{
      id: "g",
      material: demo.inventario[0].material,
      zone_id: "acopio-a",
      origin: "delivery_note",
      quantity: 12,
      confirmed: true,
      confirmed_at: "2027-12-15T12:05:00Z",
      evidence: ["guia:1"],
      created_at: "2027-12-15T12:00:00Z",
    }],
  };
  Deno.env.set("SUPABASE_URL", "https://supabase.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "simulada");
  const original = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = (url, init) => {
    const req = new Request(url, init);
    const operation = new URL(req.url).pathname.split("/").pop();
    requests.push(`${req.method} ${operation}`);
    return Promise.resolve(Response.json({
      snapshot_at: "2027-12-15T12:10:00Z",
      inventory: tables.inventory,
      requirements: tables.requirements,
      stock_movements: tables.stock_movements,
    }));
  };
  try {
    const r = await resolve(
      { ...base, request: "delivery_note_received", context: { movimientoId: "g" } },
      readInventory,
    );
    deepEqual(requests, ["POST read_inventory_snapshot"]);
    equal(r.data.faltan, 8);
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test("el repositorio conserva históricos sin corte y rechaza snapshots inválidos", async () => {
  Deno.env.set("SUPABASE_URL", "https://supabase.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "simulada");
  const original = globalThis.fetch;
  const movement = {
    id: "legacy",
    material: "cemento",
    zone_id: "acopio-a",
    origin: "delivery_note",
    quantity: 12,
    confirmed: true,
    confirmed_at: null,
    evidence: ["guia:legacy"],
    created_at: "2027-12-15T12:00:00Z",
  };
  let payload: unknown = {
    snapshot_at: "2027-12-15T12:10:00Z",
    inventory: [],
    requirements: [],
    stock_movements: [movement],
  };
  globalThis.fetch = () => Promise.resolve(Response.json(payload));
  try {
    const data = await readInventory();
    equal(data.movimientos[0].confirmadoEn, null);
    payload = {
      snapshot_at: "2027-12-15T12:10:00Z",
      inventory: [],
      requirements: [],
      stock_movements: [{ ...movement, quantity: "12" }],
    };
    await rejects(readInventory);
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test("Claude elige una herramienta; su redacción no puede cambiar los números", async () => {
  Deno.env.set("ANTHROPIC_API_KEY", "simulada");
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => {
    const tool = ++calls === 1;
    const content = tool
      ? [{
        type: "tool_use",
        id: "t1",
        name: "forecast_shortages",
        input: { actividad: "4.3.1", material: null },
      }]
      : [{ type: "text", text: "Faltan 9999." }];
    return Promise.resolve(Response.json({
      id: "msg_demo",
      type: "message",
      role: "assistant",
      model: "simulado",
      content,
      stop_reason: tool ? "tool_use" : "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  };
  try {
    const r = await resolve({
      ...base,
      request: "query",
      context: { pregunta: "¿Alcanza para el piso 3?" },
    }, () => Promise.resolve(demo));
    equal(calls, 2);
    equal(r.data.faltan, 20);
    equal(r.summary.includes("9999"), false);
    equal(r.humanAction, "none");
  } finally {
    globalThis.fetch = original;
  }
});
