// Restricciones · reglas puras (sin base de datos), probadas en restricciones_test.ts.
import { z } from "npm:zod@3";
import { type Actividad, diasHabilesEntre, sumarDiasHabiles } from "./gantt.ts";

/** Tipos de restricción del Last Planner que usa la obra. */
export const TipoRestriccion = z.enum([
  "material", "mano_de_obra", "equipo", "informacion", "permiso", "actividad_previa", "espacio", "calidad", "seguridad",
]);
export type TipoRestriccion = z.infer<typeof TipoRestriccion>;

/** Dueño por defecto: un rol, nunca una persona. */
export const RESPONSABLE: Record<TipoRestriccion, string> = {
  material: "bodega",
  mano_de_obra: "capataz",
  equipo: "jefe de terreno",
  informacion: "oficina técnica",
  permiso: "jefe de obra",
  actividad_previa: "jefe de terreno",
  espacio: "jefe de terreno",
  calidad: "calidad",
  seguridad: "prevención",
};

/** Roles aceptados como responsables: la tabla es de lectura pública y no guarda nombres. */
export const ROLES = new Set([
  ...Object.values(RESPONSABLE), "capataz", "jefe de obra", "administrador de obra", "oficina técnica", "adquisiciones",
  // dueños externos frecuentes del lookahead (roles, no personas)
  "proyectista", "ito", "mandante", "subcontrato", "proveedor",
]);

export function rolValido(rol: string | null | undefined): string | null {
  const r = rol?.trim().toLowerCase();
  return r && ROLES.has(r) ? r : null;
}

export type Estado = "abierta" | "en_riesgo" | "liberada";

/** Días hábiles antes de la fecha requerida en que una restricción con problema pasa a «en riesgo». */
export const MARGEN_RIESGO_DH = 5;

/** Fecha requerida = inicio de la actividad − plazo de entrega (días hábiles). Sin plazo, no se inventa. */
export function fechaRequerida(inicioActividad: string, plazoEntregaDh: number | null | undefined) {
  if (plazoEntregaDh == null) {
    return { fecha: inicioActividad, supuesto: "Falta el plazo de entrega: se usa el inicio de la actividad." };
  }
  return { fecha: sumarDiasHabiles(inicioActividad, -plazoEntregaDh), supuesto: null };
}

export function vencida(fecha: string | null, estado: Estado, hoy: string): boolean {
  return estado !== "liberada" && fecha !== null && fecha < hoy;
}

/**
 * Estado sugerido.
 * - liberada: se mantiene (solo la cambia una aprobación).
 * - en_riesgo: hay un problema conocido (faltante, predecesora sin terminar, peligro)
 *   y faltan ≤ MARGEN_RIESGO_DH días hábiles, o la fecha requerida ya pasó.
 * - abierta: todo lo demás.
 */
export function evaluarEstado(e: { actual?: Estado; fecha: string | null; hoy: string; problema: boolean }): Estado {
  if (e.actual === "liberada") return "liberada";
  if (vencida(e.fecha, e.actual ?? "abierta", e.hoy)) return "en_riesgo";
  if (e.problema && (e.fecha === null || diasHabilesEntre(e.hoy, e.fecha) <= MARGEN_RIESGO_DH)) return "en_riesgo";
  return "abierta";
}

/** Qué pasa con el programa si la actividad parte `atrasoDh` días hábiles tarde. */
export function impacto(a: Actividad, atrasoDh: number | null) {
  const base = { edt: a.edt, holgura: a.holgura, critica: a.critica, atrasoDh };
  if (atrasoDh === null) {
    return {
      ...base,
      afectaTermino: a.critica ? true : null,
      texto: a.critica
        ? `${a.edt} está en la ruta crítica (holgura 0): cualquier atraso mueve el término de la obra.`
        : `${a.edt} tiene ${a.holgura} días hábiles de holgura: un atraso menor no mueve el término.`,
    };
  }
  const afectaTermino = atrasoDh > a.holgura;
  return {
    ...base,
    afectaTermino,
    texto: atrasoDh <= 0
      ? `${a.edt} llega a tiempo.`
      : afectaTermino
      ? `Un atraso de ${atrasoDh} dh supera la holgura de ${a.edt} (${a.holgura} dh): mueve el término de la obra.`
      : `Un atraso de ${atrasoDh} dh cabe en la holgura de ${a.edt} (${a.holgura} dh): no mueve el término.`,
  };
}

/** Orden de la planilla: en riesgo, vencidas, ruta crítica, menos holgura, fecha más próxima. */
export function prioridad(
  r: { estado: Estado; fecha_requerida: string | null },
  a: Actividad | undefined,
  hoy: string,
): number[] {
  return [
    r.estado === "en_riesgo" ? 0 : 1,
    vencida(r.fecha_requerida, r.estado, hoy) ? 0 : 1,
    a?.critica ? 0 : 1,
    a?.holgura ?? 9999,
    r.fecha_requerida ? diasHabilesEntre(hoy, r.fecha_requerida) : 9999,
  ];
}

export function compararPrioridad(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Clave estable para no duplicar: tipo + actividad + origen. */
export function slug(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 60);
}
