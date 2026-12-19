// Simulación · parámetros. TODOS son hipótesis de simulación, no mediciones de obra:
// la investigación (ideas/vigila2-example) no confirma estas proporciones ni plazos.
// Se validan en terreno con las preguntas 1, 2 y 4 de 4-Propuesta/VALIDACION-Y-VACIOS.md.
import type { TipoRestriccion } from "../reglas.ts";

export type Escenario = "normal" | "preventivo" | "critico" | "extremo" | "inconsistente";
export type Rango = [number, number];

export interface ParamEscenario {
  descripcion: string;
  probFaltante: number; // la necesidad tiene faltante cuando entra al lookahead
  plazoEntregaDh: Rango; // plazo del proveedor
  atrasoProveedorDh: Rango; // atraso sobre el plazo prometido
  probParcial: number; // la guía llega incompleta
  probDesvio: number; // una salida va a otro frente sin registro (el pallet que sale)
  respuestaDh: Rango; // cuánto tarda el responsable en resolver una restricción
  probNoResponde: number; // ignora los avisos hasta que la restricción vence y se escala
  probRechazo: number; // el jefe de obra rechaza o corrige la propuesta de liberación
  atrasoActividadDh: Rango; // atraso de la actividad respecto del Gantt base
  avisosSemana: number; // avisos de terreno por semana
  probInconsistencia: number; // eventos duplicados, datos inválidos, aprobaciones falsas
}

export const ESCENARIOS: Record<Escenario, ParamEscenario> = {
  normal: {
    descripcion: "Entregas oportunas y restricciones resueltas a tiempo",
    probFaltante: 0.1, plazoEntregaDh: [1, 3], atrasoProveedorDh: [0, 0], probParcial: 0.1, probDesvio: 0.01,
    respuestaDh: [1, 4], probNoResponde: 0.05, probRechazo: 0.05, atrasoActividadDh: [0, 1], avisosSemana: 2,
    probInconsistencia: 0.01,
  },
  preventivo: {
    descripcion: "Retrasos que se detectan con anticipación",
    probFaltante: 0.25, plazoEntregaDh: [2, 5], atrasoProveedorDh: [0, 2], probParcial: 0.2, probDesvio: 0.03,
    respuestaDh: [2, 6], probNoResponde: 0.1, probRechazo: 0.1, atrasoActividadDh: [0, 3], avisosSemana: 3,
    probInconsistencia: 0.02,
  },
  critico: {
    descripcion: "Faltantes que alcanzan la ruta crítica",
    probFaltante: 0.45, plazoEntregaDh: [3, 8], atrasoProveedorDh: [1, 5], probParcial: 0.35, probDesvio: 0.06,
    respuestaDh: [3, 9], probNoResponde: 0.2, probRechazo: 0.15, atrasoActividadDh: [1, 6], avisosSemana: 5,
    probInconsistencia: 0.03,
  },
  extremo: {
    descripcion: "Varios incumplimientos simultáneos",
    probFaltante: 0.7, plazoEntregaDh: [5, 12], atrasoProveedorDh: [3, 10], probParcial: 0.5, probDesvio: 0.1,
    respuestaDh: [5, 15], probNoResponde: 0.35, probRechazo: 0.2, atrasoActividadDh: [3, 10], avisosSemana: 8,
    probInconsistencia: 0.05,
  },
  inconsistente: {
    descripcion: "Evidencia incompleta, eventos duplicados, aprobaciones rechazadas y datos faltantes",
    probFaltante: 0.3, plazoEntregaDh: [2, 6], atrasoProveedorDh: [0, 3], probParcial: 0.3, probDesvio: 0.05,
    respuestaDh: [2, 8], probNoResponde: 0.15, probRechazo: 0.25, atrasoActividadDh: [0, 4], avisosSemana: 4,
    probInconsistencia: 0.35,
  },
};

/** Qué escenario toca cada semana (se sortea). */
export const MEZCLA_SEMANAS: Record<Escenario, number> = {
  normal: 0.4, preventivo: 0.25, critico: 0.15, extremo: 0.1, inconsistente: 0.1,
};

/** Tipos de los compromisos de la reunión semanal (hipótesis, ver §3.2 de la investigación). */
export const DISTRIBUCION_TIPOS: Record<TipoRestriccion, number> = {
  material: 0.3, informacion: 0.2, actividad_previa: 0.15, equipo: 0.1, mano_de_obra: 0.08,
  permiso: 0.07, espacio: 0.05, calidad: 0.03, seguridad: 0.02,
};

/** Modelo del seguimiento manual (línea base para comparar; hipótesis). */
export const MANUAL = {
  /** Probabilidad de que alguien retome una restricción pendiente en una semana sin seguimiento sistemático. */
  probSeguimientoSemanal: 0.5,
  /** El faltante se detecta el día en que se necesita (proceso manual #4). */
  deteccionFaltante: "el día en que se necesita",
};

export interface Config {
  semilla: number;
  semanas: number;
  desde: string; // se ajusta al lunes siguiente
  compromisos: number; // total de compromisos de reunión en toda la simulación
  escenario?: Escenario; // fuerza un escenario para todas las semanas
}

/**
 * Perfiles de volumen. El Gantt tiene 113 actividades: con 3.000 compromisos cada actividad carga ~30
 * restricciones (prueba de estrés; el PPC queda bajo por construcción). «realista» deja ~6 por actividad.
 */
export const PERFILES = { masivo: { compromisos: 3000 }, realista: { compromisos: 600 } } as const;
export type Perfil = keyof typeof PERFILES;

export const CONFIG_POR_DEFECTO: Config = {
  semilla: 2027,
  semanas: 52,
  desde: "2027-08-02",
  compromisos: 3000,
};
