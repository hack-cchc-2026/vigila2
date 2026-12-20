import { project, type ScenarioState } from "./state.ts";
import { GANTT_OBRA_A } from "../../planning/site-a-schedule.ts";
import {
  type Actividad,
  buscarActividad,
  predecesorasPendientes,
  ventana,
} from "../../planning/gantt.ts";
import { impacto } from "../../planning/rules.ts";
import { planningActivity } from "./world.ts";

function activityId(value: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Se requiere el código de actividad.");
  }
  return value.trim();
}
function activity(state: ScenarioState, id: string): Actividad {
  const key = activityId(id);
  const base = buscarActividad(GANTT_OBRA_A, key);
  if (!base) throw new Error("Actividad no encontrada en el Gantt.");
  return planningActivity(state, key);
}
export function inventorySnapshot(state: ScenarioState, activityCode: string) {
  const code = activityId(activityCode);
  if (!state.needs.some((need) => need.actividad === code)) {
    throw new Error("No hay necesidad registrada para la actividad.");
  }
  const projection = project(state, code);
  return {
    tool: "inventory_get_requirement_and_stock",
    ...projection,
    movements: state.movements.filter((movement) =>
      movement.material ===
        state.needs.find((need) => need.actividad === code)?.material
    ),
    evidence: [
      ...new Set([
        ...projection.evidence,
        ...state.movements.flatMap((m) => m.evidence),
      ]),
    ],
  };
}
export function planningSnapshot(
  state: ScenarioState,
  activityCode: string,
  asOf?: string,
) {
  const key = activityId(activityCode);
  const selected = activity(state, key);
  const world = "world" in state
    ? (state as ScenarioState & {
      world: {
        asOf: string;
        restrictions: { id: string; activity: string; description: string }[];
        supplierDelays: { id: string; supplierId: string; arrival: string }[];
      };
    }).world
    : null;
  const today = asOf ?? world?.asOf ?? "2027-12-01";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
    Number.isNaN(Date.parse(`${today}T00:00:00Z`)) ||
    new Date(`${today}T00:00:00Z`).toISOString().slice(0, 10) !== today
  ) throw new Error("La fecha de consulta debe ser AAAA-MM-DD.");
  const mergedProgram = {
    ...GANTT_OBRA_A,
    actividades: GANTT_OBRA_A.actividades.map((item) =>
      planningActivity(state, item.edt)
    ),
  };
  const mergedActivity = mergedProgram.actividades.find((item) =>
    item.edt === key
  )!;
  const predecessors = predecesorasPendientes(mergedProgram, mergedActivity)
    .map(({ actividad: a, desfase }) => ({
      edt: a.edt,
      nombre: a.nombre,
      desfase,
      evidence: `predecesora:${a.edt}`,
    }));
  const constraints =
    world?.restrictions.filter((item) => item.activity === key) ?? [];
  const delays = world?.supplierDelays ?? [];
  const activityWindow = ventana(mergedProgram, today).map((a) => ({
    edt: a.edt,
    nombre: a.nombre,
    inicio: a.inicio,
    holgura: a.holgura,
    critica: a.critica,
  }));
  return {
    tool: "planning_get_activity_schedule",
    scenarioId: state.scenarioId,
    asOf: today,
    activity: selected,
    predecessors,
    restrictions: constraints,
    supplierDelays: delays,
    lookahead: activityWindow,
    impact: impacto(selected, null),
    evidence: [
      `gantt:${key}`,
      ...predecessors.map((p) => p.evidence),
      ...constraints.map((c) => `scenario:restriction:${c.id}`),
      ...delays.map((d) => `scenario:supplier-delay:${d.id}`),
    ],
  };
}
export const SPECIALIST_TOOLS = [
  {
    name: "inventory_get_requirement_and_stock",
    description:
      "Consulta requerimiento, stock, reservas, saldo disponible y faltante del escenario actual.",
  },
  {
    name: "planning_get_activity_schedule",
    description:
      "Consulta actividad Gantt, lookahead, predecesoras, restricciones y retrasos del escenario actual.",
  },
] as const;
