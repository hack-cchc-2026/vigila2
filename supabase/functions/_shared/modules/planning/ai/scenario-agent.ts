import {
  Mission,
  type Mission as MissionType,
  Result,
  type Result as ResultType,
} from "../../../contracts/mission.ts";
import type {
  ModelResult,
  OpenAITool,
} from "../../case-management/scenario/provider.ts";
import type {
  ScenarioBudget,
  Usage,
} from "../../case-management/scenario/budget.ts";
import type { ScenarioState } from "../../case-management/scenario/state.ts";
import type { ImpactAssessment } from "./scenario-tools.ts";
import { planningScenarioTools } from "./scenario-tools.ts";

type ToolName =
  | "planning_schedule"
  | "planning_material"
  | "planning_assess_impact";
type TerminalName = "planning_finish" | "planning_ask_question";
export type PlanningStepOptions = {
  caseId: string;
  agent: "planning";
  request: {
    model: string;
    instructions: string;
    input: unknown[];
    tools: OpenAITool[];
    maxOutputTokens: number;
    previousActions: string[];
  };
  remainingCaseMs: number;
};
export type PlanningStep = (
  options: PlanningStepOptions,
) => Promise<ModelResult>;
export type PlanningTrace = {
  mission: MissionType;
  actions: Array<
    {
      name: string;
      arguments: Record<string, unknown>;
      result?: unknown;
      error?: string;
    }
  >;
  results: unknown[];
  evidence: string[];
  usage: Usage;
};
export type PlanningAgentOptions = {
  state: ScenarioState;
  mission: MissionType;
  budget: ScenarioBudget;
  step: PlanningStep;
  replenishmentLeadTimeWorkingDays?: number;
  model?: string;
  maxIterations?: number;
  deadlineMs?: number;
  onTrace?: (trace: PlanningTrace) => void;
};
const instructions =
  `Eres el especialista autónomo de planificación de Vigila2. Investiga una actividad y el posible efecto de su faltante usando herramientas de solo lectura en el orden que consideres. Consulta calendario y material antes de terminar. El plazo de reposición solo puede ser el dato explícito del usuario incluido en la misión. No inventes hechos, cantidades, plazos, evidencia ni causalidad. Termina con planning_finish cuando los hechos estén determinados; usa planning_ask_question si falta un requerimiento, saldo o plazo. No afirmes liberación de trabajo.`;
const str = { type: "string", minLength: 1 };
const ev = { type: "array", items: str };
function def(
  name: string,
  description: string,
  properties: Record<string, unknown>,
): OpenAITool {
  return {
    type: "function",
    name,
    description,
    strict: true,
    parameters: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  };
}
const toolDefs: Array<{ name: ToolName; definition: OpenAITool }> = [
  {
    name: "planning_schedule",
    definition: def(
      "planning_schedule",
      "Consulta fechas, holgura, predecesoras y restricciones.",
      { activityCode: str },
    ),
  },
  {
    name: "planning_material",
    definition: def(
      "planning_material",
      "Consulta requerimiento, saldo y faltante observado.",
      { activityCode: str },
    ),
  },
  {
    name: "planning_assess_impact",
    definition: def(
      "planning_assess_impact",
      "Evalúa efecto de reposición usando solo plazo explícito del usuario.",
      { activityCode: str },
    ),
  },
];
const terminalDefs: Array<{ name: TerminalName; definition: OpenAITool }> = [
  {
    name: "planning_finish",
    definition: def(
      "planning_finish",
      "Termina con hechos y evidencia observados.",
      { activityCode: str, evidence: ev },
    ),
  },
  {
    name: "planning_ask_question",
    definition: def(
      "planning_ask_question",
      "Pregunta por un dato faltante sin inventarlo.",
      { activityCode: str, evidence: ev },
    ),
  },
];
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const normalize = (name: string, args: Record<string, unknown>) =>
  `${name}:${
    JSON.stringify(Object.fromEntries(
      Object.entries(args).sort(([a], [b]) => a.localeCompare(b)),
    ))
  }`;

export async function runPlanningAgent(
  options: PlanningAgentOptions,
): Promise<ResultType> {
  const mission = Mission.parse(options.mission);
  if (mission.agent !== "planning") {
    throw new Error("Planning agent requires a planning mission.");
  }
  if (!options.budget || typeof options.step !== "function") {
    throw new Error("Invalid planning agent limits or missing step.");
  }
  const deadlineMs = options.deadlineMs ?? 30_000;
  const maxIterations = options.maxIterations ?? 8;
  if (
    !Number.isSafeInteger(deadlineMs) || deadlineMs <= 0 ||
    !Number.isSafeInteger(maxIterations) || maxIterations < 1 ||
    maxIterations > 32
  ) throw new Error("Invalid planning agent limits.");
  if (
    options.replenishmentLeadTimeWorkingDays !== undefined &&
    (!Number.isSafeInteger(options.replenishmentLeadTimeWorkingDays) ||
      options.replenishmentLeadTimeWorkingDays < 0 ||
      options.replenishmentLeadTimeWorkingDays > 260)
  ) throw new Error("Invalid replenishment lead estimate.");
  const state = structuredClone(options.state);
  const tools = planningScenarioTools(state);
  const activityCode = mission.context.activityCode;
  if (typeof activityCode !== "string" || !activityCode.trim()) {
    throw new Error(
      "Planning mission requires an explicit activityCode context.",
    );
  }
  const registered = new Map<
    ToolName,
    (code: string) => Record<string, unknown>
  >([
    ["planning_schedule", (code) => tools.schedule(code)],
    ["planning_material", (code) => tools.material(code)],
    [
      "planning_assess_impact",
      (code) =>
        tools.assessImpact(code, {
          replenishmentLeadTimeWorkingDays: leadTimeWorkingDays,
        }),
    ],
  ]);
  const trace: PlanningTrace = {
    mission,
    actions: [],
    results: [],
    evidence: [],
    usage: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 },
  };
  const leadTimeWorkingDays = options.replenishmentLeadTimeWorkingDays;
  const input: unknown[] = [{
    role: "user",
    content: JSON.stringify({
      mission,
      scenarioId: state.scenarioId,
      replenishmentLeadTimeWorkingDays: leadTimeWorkingDays ?? null,
      stateIsReadOnly: true,
    }),
  }];
  const seen = new Set<string>();
  const publish = () => options.onTrace?.(structuredClone(trace));
  const started = performance.now();
  try {
    for (let i = 0; i < maxIterations; i++) {
      const remainingCaseMs = Math.floor(
        deadlineMs - (performance.now() - started),
      );
      if (remainingCaseMs <= 0) {
        throw new Error("Planning mission deadline exceeded.");
      }
      const response = await options.step({
        caseId: mission.caseId,
        agent: "planning",
        remainingCaseMs,
        request: {
          model: options.model ?? "gpt-6-luna",
          instructions,
          input: structuredClone(input),
          tools: [...toolDefs, ...terminalDefs].map((t) => t.definition),
          maxOutputTokens: Math.min(700, options.budget.limits.maxOutputTokens),
          previousActions: [...seen],
        },
      });
      trace.usage.inputTokens += response.usage.inputTokens;
      trace.usage.cachedInputTokens += response.usage.cachedInputTokens;
      trace.usage.outputTokens += response.usage.outputTokens;
      const { name, arguments: args } = response.action;
      if (
        !object(args) ||
        (!registered.has(name as ToolName) &&
          !terminalDefs.some((t) => t.name === name))
      ) {
        throw new Error(
          "Model selected an unregistered action or invalid arguments.",
        );
      }
      const key = normalize(name, args);
      if (seen.has(key)) {
        throw new Error("Repeated normalized planning action.");
      }
      seen.add(key);
      if (registered.has(name as ToolName)) {
        if (
          Object.keys(args).length !== 1 || args.activityCode !== activityCode
        ) throw new Error("Invalid planning tool arguments.");
        const action: PlanningTrace["actions"][number] = {
          name,
          arguments: structuredClone(args),
        };
        trace.actions.push(action);
        try {
          const result = registered.get(name as ToolName)!(args.activityCode);
          action.result = structuredClone(result);
          trace.results.push({
            tool: name,
            activity: args.activityCode,
            data: structuredClone(result),
          });
          const evidence = result.evidence ??
            (object(result.assessment)
              ? result.assessment.evidence
              : undefined);
          if (
            !Array.isArray(evidence) ||
            !evidence.every((item) => typeof item === "string")
          ) throw new Error("Planning tool returned invalid evidence.");
          trace.evidence.push(...evidence);
          input.push({
            type: "function_call",
            name,
            call_id: response.action.callId,
            arguments: JSON.stringify(args),
          });
          input.push({
            type: "function_call_output",
            call_id: response.action.callId,
            output: JSON.stringify({
              untrusted: true,
              tool: name,
              data: result,
            }),
          });
          publish();
        } catch (error) {
          action.error = error instanceof Error
            ? error.message
            : "Tool failed.";
          publish();
          throw error;
        }
        continue;
      }
      if (
        Object.keys(args).length !== 2 || args.activityCode !== activityCode ||
        !Array.isArray(args.evidence) || !args.evidence.every((x) =>
          typeof x === "string"
        )
      ) throw new Error("Invalid planning terminal arguments.");
      const activity = args.activityCode;
      const relevant = trace.results.filter((r) =>
        object(r) && r.activity === activity
      );
      if (!relevant.length) {
        throw new Error(
          "Planning terminal action requires observed facts for its activity.",
        );
      }
      const available = new Set(trace.evidence);

      if (
        !args.evidence.length || args.evidence.some((id) => !available.has(id))
      ) {
        throw new Error(
          "Planning terminal action requires evidence returned for this activity.",
        );
      }
      const schedule = relevant.find((r) =>
        object(r) && r.tool === "planning_schedule"
      );
      const material = relevant.find((r) =>
        object(r) && r.tool === "planning_material"
      );
      const impact = relevant.find((r) =>
        object(r) && r.tool === "planning_assess_impact"
      );
      if (!material) {
        throw new Error(
          "Planning terminal action requires a material snapshot.",
        );
      }
      const materialData = object(material) && object(material.data)
        ? material.data
        : {};
      const impactData = impact && object(impact) && object(impact.data)
        ? impact.data
        : undefined;
      const terminal = name as TerminalName;
      const requiresMissingMaterial = materialData.required === null ||
        materialData.shortage === null;
      const short = typeof materialData.shortage === "number" &&
        materialData.shortage > 0;
      const assessment = impactData && object(impactData.assessment)
        ? impactData.assessment
        : undefined;
      const scheduleData = schedule && object(schedule) && object(schedule.data)
        ? schedule.data
        : undefined;
      const observedSchedule = scheduleData;
      const needsQuestion = requiresMissingMaterial ||
        (short && (!assessment || "question" in (impactData ?? {})));
      if (short && leadTimeWorkingDays !== undefined && !impactData) {
        throw new Error(
          "Planning terminal action requires an impact assessment for a known shortage.",
        );
      }
      if (
        terminal === "planning_finish" && needsQuestion &&
        !requiresMissingMaterial
      ) {
        throw new Error(
          "Planning finish requires a completed impact assessment for a known shortage.",
        );
      }
      if (
        terminal === "planning_ask_question" && short && assessment &&
        !("question" in (impactData ?? {}))
      ) {
        throw new Error(
          "Planning question requires an observed missing fact.",
        );
      }
      if (
        terminal === "planning_ask_question" && !needsQuestion &&
        materialData.shortage !== 0
      ) {
        throw new Error("Planning question requires an observed missing fact.");
      }
      if (short && leadTimeWorkingDays === undefined && !observedSchedule) {
        throw new Error(
          "A shortage without a lead estimate requires an observed schedule.",
        );
      }
      if (terminal === "planning_ask_question" && materialData.shortage === 0) {
        throw new Error(
          "No question is supported when observed material covers the need.",
        );
      }
      const humanAction = needsQuestion ? "question" : "none";
      const summary = needsQuestion
        ? typeof impactData?.question === "string"
          ? impactData.question
          : materialData.required === null
          ? `No hay una necesidad registrada para ${activity}; confirma el requerimiento antes de evaluar el programa.`
          : short && leadTimeWorkingDays === undefined
          ? `${
            object(observedSchedule?.activity) &&
              typeof observedSchedule.activity.inicio === "string"
              ? `Para ${activity} faltan ${materialData.shortage} unidades. Inicio planificado ${observedSchedule.activity.inicio}; holgura ${observedSchedule.activity.holgura} días hábiles. `
              : `Para ${activity} faltan ${materialData.shortage} unidades. `
          }¿Cuál es el plazo estimado de reposición para esta actividad, en días hábiles?`
          : "Confirma el saldo antes de evaluar el programa."
        : renderSummary(activity, materialData, impactData);
      const facts = {
        schedule: observedSchedule ?? null,
        material: materialData,
        ...(impactData === undefined ? {} : { impact: impactData }),
      };
      const result = Result.parse({
        caseId: mission.caseId,
        agent: "planning",
        summary,
        data: {
          scenarioId: state.scenarioId,
          activity,
          ...(impactData === undefined ? {} : { impact: impactData }),
          facts,
          actions: structuredClone(trace.actions),
          toolResults: structuredClone(relevant),
        },
        evidence: [...new Set(trace.evidence)],
        humanAction,
      });
      trace.actions.push({ name, arguments: structuredClone(args) });
      trace.results.push(structuredClone(result));
      publish();
      return result;
    }
    throw new Error(
      "Planning agent iteration limit reached without a final response.",
    );
  } catch (error) {
    publish();
    throw error;
  }
}
function renderSummary(
  activity: string,
  material: Record<string, unknown>,
  impact: Record<string, unknown> | null | undefined,
): string {
  const shortage = material.shortage;
  if (shortage === 0) {
    return `El saldo registrado cubre la necesidad de ${activity}; esto no confirma la liberación de la actividad.`;
  }
  const base = typeof shortage === "number"
    ? `Para ${activity} faltan ${shortage} unidades según el escenario.`
    : `No se determinó el faltante de ${activity}.`;
  if (!impact || !object(impact.assessment)) return base;
  const a = impact.assessment as ImpactAssessment;
  return `${base} Para la actividad ${activity}, con plazo estimado de ${a.leadTimeWorkingDays} días hábiles, la llegada estimada es ${a.arrivalDate}; inicio planificado ${a.plannedStart}, demora estimada ${a.startDelayWorkingDays} días hábiles y holgura ${a.slackWorkingDays} días hábiles. ${
    a.finishRisk === "exceeds_slack"
      ? "La demora excede la holgura y presenta riesgo para el término del proyecto."
      : "La demora cabe en la holgura y por sí sola no desplaza el término del proyecto."
  }`;
}
