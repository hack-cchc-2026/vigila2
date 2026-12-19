import { deepEqual, equal, match } from "node:assert/strict";
import { Result } from "../../../contracts/mission.ts";
import { resolve } from "../application/resolve.ts";
import { demo } from "../infrastructure/demo.ts";

const mission = {
  caseId: "demo-1",
  agent: "inventory" as const,
  request: "shortage_forecast",
  context: {},
};
const read = () => Promise.resolve(demo);

Deno.test("contrato del orquestador: 130 − 30 disponibles para 120; faltan 20", async () => {
  const r = Result.parse({ ...mission, ...await resolve(mission, read) });
  equal(r.data.disponible, 100);
  equal(r.data.faltan, 20);
  equal(r.humanAction, "none");
  deepEqual(r.evidence, ["inventario:acopio-a", "necesidades:4.3.1"]);
});

Deno.test("solo el borrador con faltante pide firma; nunca compra", async () => {
  const order = { ...mission, request: "prepare_order" };
  const r = await resolve(order, read);
  equal(r.humanAction, "approval");
  deepEqual(r.data.borradores, [{
    estado: "borrador",
    material: demo.necesidades[0].material,
    unidad: "un",
    cantidad: 20,
    actividad: "4.3.1",
    fecha: "2027-12-15",
  }]);
  const covered = await resolve(order, () =>
    Promise.resolve({
      ...demo,
      inventario: [{ ...demo.inventario[0], stock: 150 }],
    }));
  equal(covered.humanAction, "none");
  deepEqual(covered.data.borradores, []);
});

Deno.test("al faltar cubicación se consulta a la OT, sin inventar ni proponer", async () => {
  const r = await resolve({ ...mission, request: "prepare_order" }, () =>
    Promise.resolve({
      ...demo,
      necesidades: [{ ...demo.necesidades[0], cantidad: null }],
    }));
  match(r.summary, /Oficina técnica/);
  equal(r.data.faltan, undefined);
  equal(r.humanAction, "none");
});

Deno.test("una foto o una cantidad en el evento no sustituye el movimiento confirmado", async () => {
  const context = { cantidad: 999, confirmado: true };
  const r = await resolve({ ...mission, request: "document_scanned", context }, read);
  equal(r.data.estado, "por_confirmar");
  equal(r.data.disponible, undefined);
});

Deno.test("salida confirmada de 5 aumenta la brecha, sin usar la cantidad del mensaje", async () => {
  const context = { movimientoId: "vale", cantidad: 999 };
  const r = await resolve({ ...mission, request: "outbound_movement_confirmed", context }, () =>
    Promise.resolve({
      ...demo,
      movimientos: [{
        id: "vale",
        material: demo.inventario[0].material,
        zone_id: "acopio-a",
        cantidad: -5,
        confirmado: true,
        confirmadoEn: "2027-12-15T12:05:00Z",
        evidence: ["vale:1"],
        origen: "vale",
        creado: "2027-12-15T12:00:00Z",
      }],
    }));
  equal(r.data.disponible, 95);
  equal(r.data.faltan, 25);
});

Deno.test("una falla de base no se reemplaza por cifras de demo ni expone el error", async () => {
  const r = await resolve(mission, () => Promise.reject(new Error("detalle privado")));
  equal(r.data.estado, "sin_datos");
  equal(r.summary.includes("privado"), false);
  equal(r.data.faltan, undefined);
});
