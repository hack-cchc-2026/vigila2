import { proyectar, type DatosBodega, type Necesidad } from "../../inventory/domain/shortages.ts";
import type { Existencia } from "../../inventory/domain/inventory.ts";
import { movimientosPosteriores, type Movimiento } from "../../inventory/domain/movements.ts";

export type Receipt = {
  eventId: string;
  receiptId: string;
  quantity: number;
  authorized: boolean;
  at: string;
};

export type Observation = { eventId: string; description: string; at: string };
export type ScenarioState = {
  readonly scenarioId: string;
  readonly inventory: readonly Existencia[];
  readonly needs: readonly Necesidad[];
  readonly movements: readonly Movimiento[];
  readonly receipts: readonly Receipt[];
  readonly observations: readonly Observation[];
};

export type Projection = {
  scenarioId: string;
  activity: string;
  required: number | null;
  stock: number | null;
  reserved: number | null;
  available: number | null;
  shortage: number | null;
  evidence: string[];
};

const MATERIAL = "plancha-yeso-carton-15mm";
const SCENARIO_TIME = "2027-12-01T00:00:00.000Z";

export function createScenario(scenarioId: string, options: { required?: number | null } = {}): ScenarioState {
  if (!scenarioId.trim()) throw new Error("El escenario requiere identidad.");
  const required = options.required === undefined ? 120 : options.required;
  if (required !== null && (!Number.isFinite(required) || required < 0)) {
    throw new Error("La necesidad debe ser un número no negativo o desconocida.");
  }
  const inventory: Existencia[] = [{
    id: `${scenarioId}:stock-1`, material: MATERIAL, unidad: "planchas", zone_id: "acopio-a",
    stock: 130, reservado: 30, actualizado: SCENARIO_TIME,
  }];
  const needs: Necesidad[] = [{
    id: `${scenarioId}:need-4.3.1`, actividad: "4.3.1", descripcion: "Tabiquería piso 3",
    material: MATERIAL, cantidad: required, fecha: "2027-12-15", zone_id: "piso-3",
  }];
  return { scenarioId, inventory, needs, movements: [], receipts: [], observations: [] };
}

export function receive(state: ScenarioState, receipt: Receipt): ScenarioState {
  if (!receipt.eventId.trim() || !receipt.receiptId.trim()) throw new Error("La recepción requiere identificadores.");
  if (receipt.eventId !== receipt.eventId.trim()) throw new Error("El identificador del evento no admite espacios exteriores.");
  if (receipt.receiptId !== receipt.receiptId.trim()) throw new Error("El identificador de recepción no admite espacios exteriores.");
  if (receipt.authorized !== true) throw new Error("La recepción requiere autorización humana.");
  if (!Number.isSafeInteger(receipt.quantity) || receipt.quantity <= 0) throw new Error("La cantidad recibida debe ser un entero seguro positivo.");
  const timestamp = new Date(receipt.at);
  if (!Number.isFinite(timestamp.getTime()) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(receipt.at) || timestamp.toISOString().replace(".000Z", "Z") !== receipt.at.replace(".000Z", "Z")) throw new Error("La recepción requiere una fecha válida.");
  if (state.observations.some((item) => item.eventId === receipt.eventId)) throw new Error("El evento ya fue registrado como observación.");
  const byEvent = state.receipts.find((item) => item.eventId === receipt.eventId);
  const byReceipt = state.receipts.find((item) => item.receiptId === receipt.receiptId);
  for (const prior of [byEvent, byReceipt]) {
    if (prior && (prior.receiptId !== receipt.receiptId || prior.quantity !== receipt.quantity)) {
      throw new Error("La identidad de recepción contradice un registro existente.");
    }
  }
  if (byReceipt) return state;
  if (state.inventory.some((item) => item.material === MATERIAL && timestamp.getTime() <= Date.parse(item.actualizado))) {
    throw new Error("La recepción debe ser posterior al corte del inventario.");
  }

  const activity = state.needs.find((need) => need.material === MATERIAL)?.actividad ?? "";
  const currentStock = project(state, activity).stock;
  if (currentStock === null || !Number.isSafeInteger(currentStock) || !Number.isSafeInteger(currentStock + receipt.quantity)) {
    throw new Error("La recepción excede el rango seguro de stock.");
  }

  const movement: Movimiento = {
    id: `${state.scenarioId}:receipt:${receipt.receiptId}`, material: MATERIAL, zone_id: "acopio-a",
    cantidad: receipt.quantity, origen: "guia", confirmado: true, confirmadoEn: receipt.at,
    evidence: [`receipt:${receipt.receiptId}`], creado: receipt.at,
  };
  return {
    ...state,
    receipts: [...state.receipts, { ...receipt }],
    movements: [...state.movements, movement],
  };
}

export function observe(state: ScenarioState, observation: Observation): ScenarioState {
  if (!observation.eventId.trim() || !observation.description.trim()) throw new Error("La observación requiere identificador y descripción.");
  if (observation.eventId !== observation.eventId.trim()) throw new Error("El identificador del evento no admite espacios exteriores.");
  const timestamp = new Date(observation.at);
  if (!Number.isFinite(timestamp.getTime()) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(observation.at) || timestamp.toISOString().replace(".000Z", "Z") !== observation.at.replace(".000Z", "Z")) throw new Error("La observación requiere una fecha válida.");
  if (state.receipts.some((item) => item.eventId === observation.eventId)) throw new Error("El evento ya fue registrado como recepción.");
  if (state.observations.some((item) => item.eventId === observation.eventId)) return state;
  return { ...state, observations: [...state.observations, { ...observation }] };
}

export function project(state: ScenarioState, activity: string): Projection {
  const needs = state.needs.filter((need) => need.actividad === activity);
  const required = needs.length === 1 ? needs[0].cantidad : null;
  const data: DatosBodega = {
    inventario: state.inventory.map((item) => ({ ...item })),
    movimientos: state.movements.map((item) => ({ ...item, evidence: [...item.evidence] })),
    necesidades: state.needs.map((item) => ({ ...item })),
  };
  const result = proyectar(data, { actividad: activity, material: MATERIAL, fecha: "9999-12-31" });
  const saldo = result.existencias[0];
  const appliedMovementQuantity = state.inventory
    .filter((item) => item.material === MATERIAL)
    .reduce((total, item) => {
      const applied = movimientosPosteriores(
        state.movements.filter((movement) => movement.zone_id === item.zone_id),
        item.actualizado,
      );
      return total + (applied.ok
        ? applied.movimientos
          .filter((movement) => movement.material === MATERIAL)
          .reduce((sum, movement) => sum + movement.cantidad, 0)
        : 0);
    }, 0);
  const baseStock = state.inventory
    .filter((item) => item.material === MATERIAL)
    .reduce((sum, item) => sum + item.stock, 0);
  const stock = state.inventory.some((item) => item.material === MATERIAL)
    ? baseStock + appliedMovementQuantity
    : null;
  if (result.preguntas.length || result.existencias.length !== 1 || required === null) {
    return { scenarioId: state.scenarioId, activity, required, stock, reserved: saldo?.reservado ?? null, available: saldo?.disponible ?? null, shortage: null, evidence: result.evidence };
  }
  const available = saldo.disponible;
  return { scenarioId: state.scenarioId, activity, required, stock, reserved: saldo.reservado, available, shortage: Math.max(0, required - available), evidence: result.evidence };
}
