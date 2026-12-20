import {
  inventorySnapshot,
  planningSnapshot,
} from "../../case-management/scenario/tools.ts";
import type { ScenarioState } from "../../case-management/scenario/state.ts";
import {
  buscarActividad,
  diasHabilesEntre,
  sumarDiasHabiles,
} from "../gantt.ts";
import { GANTT_OBRA_A } from "../site-a-schedule.ts";
import { impacto } from "../rules.ts";

export type ReplenishmentEstimate = {
  replenishmentLeadTimeWorkingDays?: number;
};
export type ImpactAssessment = {
  kind: "scenario_estimate";
  leadTimeWorkingDays: number;
  arrivalDate: string;
  plannedStart: string;
  startDelayWorkingDays: number;
  plannedFinish: string | null;
  estimatedFinish: string | null;
  slackWorkingDays: number;
  finishRisk: "within_slack" | "exceeds_slack";
  scheduleImpact: ReturnType<typeof impacto>;
  evidence: string[];
};

/** Maximum supported estimate: one working year (52 weeks). */
const MAX_REPLENISHMENT_LEAD_WORKING_DAYS = 260;

/** Read-only schedule and material tools for the planning specialist. */

export function planningScenarioTools(state: ScenarioState) {
  function schedule(activityCode: string) {
    const snapshot = planningSnapshot(state, activityCode);
    return {
      ...snapshot,
      supplierDelays: [],
      evidence: snapshot.evidence.filter((item) =>
        !item.startsWith("scenario:supplier-delay:")
      ),
    };
  }
  function material(activityCode: string) {
    const need = state.needs.find((item) => item.actividad === activityCode);
    if (!need) {
      if (!buscarActividad(GANTT_OBRA_A, activityCode)) {
        throw new Error("La actividad no existe en el Gantt.");
      }
      return {
        tool: "inventory_get_requirement_and_stock",
        scenarioId: state.scenarioId,
        activity: activityCode,
        required: null,
        stock: null,
        reserved: null,
        available: null,
        shortage: null,
        movements: [],
        evidence: [`gantt:${activityCode}`],
      };
    }
    return inventorySnapshot(state, activityCode);
  }
  return {
    schedule,
    material,
    assessImpact(activityCode: string, estimate: ReplenishmentEstimate = {}) {
      const activity = buscarActividad(GANTT_OBRA_A, activityCode);
      if (!activity) throw new Error("Activity not found in the Gantt.");
      const facts = material(activityCode);
      if (facts.required === null || facts.shortage === null) {
        return {
          question: facts.required === null &&
              !state.needs.some((need) => need.actividad === activityCode)
            ? `No hay una necesidad registrada para ${activityCode}; confirma el requerimiento antes de evaluar el impacto en el programa.`
            : "Confirma la necesidad de material antes de evaluar el impacto en el programa.",
          evidence: facts.evidence,
        };
      }
      if (facts.shortage === 0) {
        return {
          kind: "no_shortage" as const,
          message:
            "El saldo registrado cubre la necesidad; no se requiere reposición. Esto no confirma la liberación de la actividad.",
          evidence: facts.evidence,
        };
      }
      const lead = estimate.replenishmentLeadTimeWorkingDays;
      if (lead === undefined) {
        return {
          question:
            "¿Cuál es el plazo estimado de reposición para esta actividad, en días hábiles?",
          evidence: facts.evidence,
        };
      }
      if (
        !Number.isSafeInteger(lead) || lead < 0 ||
        lead > MAX_REPLENISHMENT_LEAD_WORKING_DAYS
      ) {
        throw new Error(
          `El plazo de reposición debe ser un entero seguro entre 0 y ${MAX_REPLENISHMENT_LEAD_WORKING_DAYS} días hábiles.`,
        );
      }
      const scheduled = schedule(activityCode);
      const plannedStart = scheduled.activity.inicio;
      if (!plannedStart || !scheduled.activity.fin) {
        return {
          question:
            "Confirma las fechas planificadas de inicio y término antes de evaluar el impacto en el programa.",
          evidence: scheduled.evidence,
        };
      }
      const arrivalDate = sumarDiasHabiles(scheduled.asOf, lead);
      const delay = arrivalDate > plannedStart
        ? diasHabilesEntre(plannedStart, arrivalDate)
        : 0;
      const finishRisk = delay > scheduled.activity.holgura
        ? "exceeds_slack"
        : "within_slack";
      const scheduleImpact = impacto(scheduled.activity, delay);
      const plannedFinish = scheduled.activity.fin;
      return {
        assessment: {
          kind: "scenario_estimate" as const,
          leadTimeWorkingDays: lead,
          arrivalDate,
          plannedStart,
          startDelayWorkingDays: delay,
          plannedFinish,
          estimatedFinish: delay > 0
            ? sumarDiasHabiles(plannedFinish, delay)
            : plannedFinish,
          slackWorkingDays: scheduled.activity.holgura,
          finishRisk,
          scheduleImpact,
          evidence: [
            ...new Set([
              ...facts.evidence,
              `gantt:${activityCode}`,
              ...scheduled.predecessors.map((item) => item.evidence),
              ...scheduled.restrictions.map((item) =>
                `scenario:restriction:${item.id}`
              ),
              `scenario:${state.scenarioId}:replenishment-lead:${activityCode}:${lead}wd`,
            ]),
          ],
        } satisfies ImpactAssessment,
      };
    },
  };
}
