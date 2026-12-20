import { project, type ScenarioState } from "./state.ts";
import { GANTT_OBRA_A } from "../../planning/site-a-schedule.ts";
import type { Actividad } from "../../planning/gantt.ts";

export type Restriction = {
  id: string;
  activity: string;
  kind: string;
  description: string;
};
export type SupplierDelay = { id: string; supplierId: string; arrival: string };
export type World = {
  asOf: string;
  progress: Record<string, number>;
  restrictions: Restriction[];
  supplierDelays: SupplierDelay[];
  evidence: string[];
  plan: Record<string, Partial<Pick<Actividad, "inicio" | "fin">>>;
};
export type Scenario = ScenarioState & { readonly world: World };

function worldOf(state: ScenarioState): World {
  return "world" in state ? (state as Scenario).world : {
    asOf: "2027-12-01",
    progress: {},
    restrictions: [],
    supplierDelays: [],
    evidence: [],
    plan: {},
  };
}
function update(
  state: ScenarioState,
  world: World,
  extra: Partial<ScenarioState> = {},
): Scenario {
  return { ...state, ...extra, world } as Scenario;
}
function record(w: World, id: string): World {
  return { ...w, evidence: [...w.evidence, id] };
}
function validId(id: string): void {
  if (!id.trim()) throw new Error("El evento requiere identificador.");
}
function validDate(date: string): void {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
  ) throw new Error("La fecha debe ser válida en formato AAAA-MM-DD.");
}
export function advanceScenarioTime(
  state: ScenarioState,
  asOf: string,
): Scenario {
  validDate(asOf);
  const w = worldOf(state);
  if (asOf < w.asOf) {
    throw new Error("El tiempo del escenario no puede retroceder.");
  }
  return update(
    state,
    record({ ...w, asOf }, `scenario:${state.scenarioId}:time:${asOf}`),
  );
}
export function setOpeningStock(state: ScenarioState, stock: number): Scenario {
  if (!Number.isSafeInteger(stock) || stock < 0) {
    throw new Error("El stock debe ser un entero seguro no negativo.");
  }
  const inventory = state.inventory.map((row) =>
    row.material === "plancha-yeso-carton-15mm" ? { ...row, stock } : row
  );
  return update(
    state,
    record(worldOf(state), `scenario:${state.scenarioId}:stock:${stock}`),
    { inventory },
  );
}
export function setStock(state: ScenarioState, stock: number): Scenario {
  if (!Number.isSafeInteger(stock) || stock < 0) {
    throw new Error("El stock debe ser un entero seguro no negativo.");
  }
  const material = "plancha-yeso-carton-15mm";
  const cutoff = state.movements.reduce(
    (latest, movement) =>
      movement.material === material && movement.confirmadoEn &&
        movement.confirmadoEn > latest
        ? movement.confirmadoEn
        : latest,
    worldOf(state).asOf + "T00:00:00.000Z",
  );
  const inventory = state.inventory.map((row) =>
    row.material === material ? { ...row, stock, actualizado: cutoff } : row
  );
  return update(
    state,
    record(worldOf(state), `scenario:${state.scenarioId}:stock:${stock}`),
    { inventory },
  );
}
export function consume(
  state: ScenarioState,
  material: string,
  quantity: number,
  eventId: string,
  at: string,
): Scenario {
  validId(eventId);
  if (!material.trim() || !Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new Error("Material y cantidad positiva son obligatorios.");
  }
  if (!Number.isFinite(Date.parse(at))) {
    throw new Error("La fecha del consumo no es válida.");
  }
  if (
    state.movements.some((m) =>
      m.id === `${state.scenarioId}:consumption:${eventId}`
    )
  ) return state as Scenario;
  const rows = state.inventory.filter((row) => row.material === material);
  const saldo = project(
    state,
    state.needs.find((need) => need.material === material)?.actividad ?? "",
  );
  if (!rows.length || saldo.available === null || saldo.available < quantity) {
    throw new Error("No hay stock suficiente en el escenario para consumir.");
  }
  return update(
    state,
    record(
      worldOf(state),
      `scenario:${state.scenarioId}:consumption:${eventId}`,
    ),
    {
      movements: [...state.movements, {
        id: `${state.scenarioId}:consumption:${eventId}`,
        material,
        zone_id: "acopio-a",
        cantidad: -quantity,
        origen: "consumo",
        confirmado: true,
        confirmadoEn: at,
        creado: at,
        evidence: [`scenario:${state.scenarioId}:consumption:${eventId}`],
      }],
    },
  );
}
export function delaySupplier(
  state: ScenarioState,
  id: string,
  arrival: string,
  eventId: string,
): Scenario {
  validId(id);
  validId(eventId);
  validDate(arrival);
  const w = worldOf(state);
  const entry = { id: eventId, supplierId: id, arrival };
  const supplierDelays = [
    ...w.supplierDelays.filter((x) => x.id !== eventId),
    entry,
  ];
  return update(
    state,
    record(
      { ...w, supplierDelays },
      `scenario:${state.scenarioId}:delay:${eventId}`,
    ),
  );
}
export function setProgress(
  state: ScenarioState,
  activity: string,
  progress: number,
): Scenario {
  if (
    !Number.isFinite(progress) || progress < 0 || progress > 1 ||
    !GANTT_OBRA_A.actividades.some((a) => a.edt === activity)
  ) throw new Error("Actividad o avance fuera de rango.");
  const w = worldOf(state);
  return update(
    state,
    record(
      { ...w, progress: { ...w.progress, [activity]: progress } },
      `scenario:${state.scenarioId}:progress:${activity}`,
    ),
  );
}
export function setRestriction(
  state: ScenarioState,
  activity: string,
  kind: string,
  description: string,
  id: string,
): Scenario {
  validId(id);
  if (
    !description.trim() ||
    !GANTT_OBRA_A.actividades.some((a) => a.edt === activity)
  ) throw new Error("Restricción requiere actividad y descripción.");
  const w = worldOf(state);
  const restrictions = [...w.restrictions.filter((r) => r.id !== id), {
    id,
    activity,
    kind,
    description,
  }];
  return update(
    state,
    record(
      { ...w, restrictions },
      `scenario:${state.scenarioId}:restriction:${id}`,
    ),
  );
}
export function changeActivityPlan(
  state: ScenarioState,
  activity: string,
  change: { start?: string; end?: string },
): Scenario {
  if (
    !GANTT_OBRA_A.actividades.some((a) => a.edt === activity) ||
    (!change.start && !change.end)
  ) throw new Error("Plan requiere actividad válida y una fecha.");
  if (change.start) validDate(change.start);
  if (change.end) validDate(change.end);
  if (change.start && change.end && change.end < change.start) {
    throw new Error("El fin no puede preceder al inicio.");
  }
  const w = worldOf(state);
  const plan = {
    ...w.plan,
    [activity]: {
      ...(w.plan[activity] ?? {}),
      ...(change.start ? { inicio: change.start } : {}),
      ...(change.end ? { fin: change.end } : {}),
    },
  };
  const needs = state.needs.map((need) =>
    need.actividad === activity
      ? { ...need, fecha: change.start ?? need.fecha }
      : need
  );
  return update(
    state,
    record({ ...w, plan }, `scenario:${state.scenarioId}:plan:${activity}`),
    { needs },
  );
}
export function planningActivity(state: ScenarioState, activity: string) {
  const base = GANTT_OBRA_A.actividades.find((a) => a.edt === activity);
  if (!base) throw new Error("Actividad no encontrada en el Gantt.");
  const w = worldOf(state);
  const override = w.plan[activity] ?? {};
  return {
    ...base,
    ...override,
    realCorte: w.progress[activity] ?? base.realCorte,
  };
}
export function projectWorld(state: ScenarioState, activity: string) {
  return {
    projection: project(state, activity),
    planning: planningActivity(state, activity),
    world: worldOf(state),
  };
}
