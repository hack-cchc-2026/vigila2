// The Libera story (ideas/libera_presentacion.html) on the site, for the 3D map.
// Zones come from Libera's 2D plan (its SVG units, ~1 unit = 10 cm) and are converted to meters here.

export type Signal = "r" | "a" | "c" | "g"; // red · amber · critical · green
export const SIGNAL_COLORS: Record<Signal, string> = { r: "#E24B4A", a: "#F2A623", c: "#FF3B30", g: "#1D9E75" };

export type ZoneId =
  | "bod" | "acA" | "acB" | "fach" | "p4" | "p3" | "p2" | "bomba" | "ofi" | "prev" | "acc";

export interface Zone3D {
  id: ZoneId;
  name: string;
  sub: string;
  /** Floor rectangle in meters: x to the east, z to the south (as in the Libera SVG). */
  x: number; z: number; w: number; d: number;
  /** Volume height and the height it sits on (to stack the tower floors). */
  h: number; y0: number;
  type: "tower" | "scaffold" | "container" | "stockpile" | "yard" | "entrance";
}

const m = (v: number) => v / 10; // Libera SVG units → meters
const FLOOR_HEIGHT = 3; // floor-to-floor height of the Libera tower

// The tower footprint is the rectangle of p4 + p3/p2 (x 660–960, y 115–382 in the Libera SVG).
const TOWER = { x: m(660), z: m(115), w: m(300), d: m(267) };

export const ZONES: Zone3D[] = [
  { id: "bod", name: "Bodega", sub: "Contenedor y herramientas", x: m(100), z: m(110), w: m(160), d: m(90), h: 2.6, y0: 0, type: "container" },
  { id: "acA", name: "Acopio A · cemento", sub: "Zona A", x: m(300), z: m(110), w: m(140), d: m(95), h: 1.1, y0: 0, type: "stockpile" },
  { id: "acB", name: "Acopio B · fierro", sub: "Zona B", x: m(455), z: m(110), w: m(120), d: m(95), h: 0.6, y0: 0, type: "stockpile" },
  { id: "fach", name: "Fachada norte · andamio", sub: "", x: TOWER.x, z: TOWER.z - 1.6, w: TOWER.w, d: 1.2, h: FLOOR_HEIGHT * 4 + 1, y0: 0, type: "scaffold" },
  // the tower: floor 2 (partitions), floor 3 (ducts, axis C) and floor 4 slab (Thursday pour)
  { id: "p2", name: "Piso 2", sub: "Tabiquería", ...TOWER, h: FLOOR_HEIGHT, y0: FLOOR_HEIGHT, type: "tower" },
  { id: "p3", name: "Piso 3 · eje C", sub: "Ductos clima", ...TOWER, h: FLOOR_HEIGHT, y0: FLOOR_HEIGHT * 2, type: "tower" },
  { id: "p4", name: "Torre 1 · losa piso 4", sub: "Hormigonado jueves", ...TOWER, h: 0.35, y0: FLOOR_HEIGHT * 3, type: "tower" },
  { id: "bomba", name: "Zona bomba", sub: "Camión bomba", x: m(660), z: m(420), w: m(150), d: m(70), h: 0.1, y0: 0, type: "yard" },
  { id: "ofi", name: "Oficina de faena", sub: "Jefe de obra · OT", x: m(100), z: m(450), w: m(190), d: m(120), h: 3, y0: 0, type: "container" },
  { id: "prev", name: "Prevención", sub: "Charla 7:30", x: m(320), z: m(450), w: m(160), d: m(100), h: 2.6, y0: 0, type: "container" },
  { id: "acc", name: "Acceso", sub: "Caseta", x: m(30), z: m(320), w: m(50), d: m(74), h: 2.4, y0: 0, type: "entrance" },
];

export const SITE = { w: 100, d: 60 }; // meters, the whole site

export interface Step {
  chip: string;
  title: string;
  zones: ZoneId[];
  bubble: [ZoneId, string];
  observation: string;
  action: string;
  /** Cement bags in stockpile A (80 are needed). */
  stock: number;
  /** Difference in the warehouse physical count, still pending human validation in the demo. */
  observedExit?: number;
  consumed?: boolean;
  approval?: string;
  /** Human check that also blocks the clock; it is confirmed in the Bodega panel. */
  confirmation?: string;
  pins: [ZoneId, string, string, Signal][];
  flows?: [ZoneId, ZoneId, string, string][];
  markers?: [ZoneId, string, string][];
}

// Same as in Libera, with crews and no personal names.
export const STEPS: Step[] = [
  { chip: "Conexión", title: "Día 1: el agente aprende el mapa de la obra", zones: ["ofi"], bubble: ["ofi", "Importé 12 restricciones. 3 vencidas."],
    observation: "La oficina de faena: Excel de restricciones y programación.", action: "Ubica cada restricción en su zona de la obra.", stock: 20,
    pins: [["p3", "Ducto P3", "Consulta interferencia ducto · vencida", "r"], ["fach", "Andamio", "Certificación andamio · vencida", "r"]] },
  { chip: "Reunión", title: "La reunión semanal se dibuja sobre el plano", zones: ["ofi", "p4", "p2"], bubble: ["ofi", "5 restricciones nuevas por confirmar."],
    observation: "El audio de la reunión en la oficina de faena.", action: "Marca en el mapa dónde va a pegar cada restricción.", stock: 20, approval: "confirmar las restricciones de la reunión",
    pins: [["p4", "Cemento", "Cemento 80 sacos · losa P4 · medio", "a"], ["p3", "Ducto P3", "Consulta ducto · vencida", "r"], ["fach", "Andamio", "Certificación andamio · alta", "r"], ["p2", "Yeso", "Planchas yeso cartón · media", "a"]] },
  { chip: "7:30", title: "A las 7:30 cada cuadrilla sabe a qué frente ir", zones: ["prev", "p4", "p2"], bubble: ["prev", "Luces: losa P4 roja, piso 2 verde."],
    observation: "La programación del día y el estado de cada frente.", action: "Prende el semáforo de cada frente antes de la charla.", stock: 20,
    flows: [["prev", "p4", "Cuadrilla 1 · 8 personas", "#5DCAA5"], ["prev", "p2", "Cuadrilla 2 · 6 personas", "#5DCAA5"]],
    markers: [["p4", "Cuadrilla 1", "#5DCAA5"], ["p2", "Cuadrilla 2", "#5DCAA5"]],
    pins: [["p4", "Cemento", "Cemento · losa P4 · medio", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Guía", title: "Entra un camión y Bodega registra la guía", zones: ["acc", "acA"], bubble: ["acA", "Guía: 40 de 80. Incompleta."],
    observation: "La guía que Bodega registra al recibir la descarga.", action: "Registra la descarga y deja la restricción abierta.", stock: 60,
    flows: [["acc", "acA", "40 sacos", "#FAC775"]], markers: [["acA", "Camión 1", "#FAC775"]],
    pins: [["p4", "Cemento", "Cemento · llegaron 40 de 80 · medio", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Consumo", title: "Se usan 15 sacos y nadie lo avisa", zones: ["acA", "p3"], bubble: ["p3", "El conteo da 15 sacos menos."],
    observation: "El conteo del acopio: faltan sacos no programados.", action: "Separa el conteo del saldo confirmado y pide verificar la salida.", stock: 45, observedExit: 15,
    flows: [["acA", "p3", "15 sacos a radier", "#F0997B"]], markers: [["p3", "Cuadrilla 1", "#5DCAA5"]],
    pins: [["p4", "Cemento", "Cemento · consumo no previsto · alto", "r"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Conteo", title: "Bodega cuenta lo que queda en el acopio", zones: ["acA", "acB"], bubble: ["acA", "Zona A: 45 sacos. Brecha: 35."],
    observation: "El conteo físico de Bodega en las zonas A y B.", action: "Compara el conteo con el último saldo confirmado.", stock: 45, observedExit: 15, confirmation: "confirmar la salida de Bodega",
    pins: [["p4", "Crítico", "Cemento · riesgo de faltante para el jueves", "c"], ["acB", "Fierro ?", "Fierro zona B · confirmar conteo", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Decide", title: "Luz roja en la losa y compra en borrador", zones: ["ofi", "p4"], bubble: ["ofi", "OC 40 sacos en borrador. Falta firma."],
    observation: "El riesgo crítico de la losa P4 y el stock real.", action: "Pone roja la luz de la losa P4 y deja la OC lista para firmar.", stock: 45, approval: "firmar la OC de 40 sacos",
    flows: [["ofi", "acc", "OC firmada al proveedor", "#F2A623"]],
    pins: [["p4", "Crítico", "Cemento · faltan 35 · crítico", "c"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Despacho", title: "Llega el segundo camión y se propone liberar", zones: ["acc", "acA"], bubble: ["acA", "Hay 85 sacos. Propongo liberar."],
    observation: "La segunda guía y un nuevo conteo del acopio.", action: "Cruza guía y conteo y propone liberar la restricción.", stock: 85, approval: "liberar la restricción del cemento",
    flows: [["acc", "acA", "40 sacos", "#FAC775"]], markers: [["acA", "Camión 2", "#FAC775"]],
    pins: [["p4", "Cemento", "Cemento · condición cumplida · bajo", "g"], ["fach", "Andamio", "Andamio · certificado, liberado", "g"]] },
  { chip: "Hormigonado", title: "Jueves: se hormigona la losa sin detenerse", zones: ["bomba", "p4", "acA"], bubble: ["bomba", "Luz verde. Hormigonado cumplido."],
    observation: "La salida del cemento registrada por Bodega a la hora programada.", action: "Marca la actividad cumplida y cierra la semana.", stock: 5, consumed: true,
    flows: [["bomba", "p4", "Hormigón a losa P4", "#5DCAA5"]], markers: [["bomba", "Camión bomba", "#5DCAA5"], ["p4", "Cuadrilla 1", "#5DCAA5"]],
    pins: [["p4", "Listo", "Hormigonado losa P4 · cumplido", "g"], ["p3", "Ducto P3", "Consulta ducto · sigue abierta", "a"]] },
];

/** Center of a zone in 3D world coordinates (origin at the center of the site). */
export function center(z: Zone3D, top = true): [number, number, number] {
  return [z.x + z.w / 2 - SITE.w / 2, z.y0 + (top ? z.h : 0), z.z + z.d / 2 - SITE.d / 2];
}

// ---------- agents, stoppages and indicators (demo, fictional) ----------

export type AgentId = "orchestrator" | "warehouse" | "constraints" | "report" | "whatsapp";
export const AGENTS: { id: AgentId; name: string; color: string }[] = [
  { id: "orchestrator", name: "Orquestador", color: "#E6EDF6" },
  { id: "warehouse", name: "Bodega", color: "#F59E0B" },
  { id: "constraints", name: "Restricciones", color: "#818CF8" },
  { id: "report", name: "Aviso", color: "#F87171" },
  { id: "whatsapp", name: "WhatsApp", color: "#4ADE80" },
];

/** Which agents act on each step of the story and what each one does (for the visualizer). */
export const AGENTS_BY_STEP: Partial<Record<AgentId, string>>[] = [
  { constraints: "importa 12 restricciones del Excel", orchestrator: "ubica cada una en su zona" },
  { constraints: "extrae 5 restricciones del audio", orchestrator: "pide confirmarlas" },
  { orchestrator: "calcula frentes liberados y prende luces", constraints: "andamio sigue sin certificar" },
  { warehouse: "registra la guía: 40 de 80 sacos" },
  { warehouse: "conteo: 15 sacos menos, pide verificar el consumo" },
  { warehouse: "cuenta 45 sacos en zona A y proyecta el faltante" },
  { orchestrator: "luz roja en P4 y pide firma", warehouse: "OC de 40 sacos en borrador", whatsapp: "lleva la firma al jefe de obra" },
  { warehouse: "segunda guía: 85 sacos, condición cumplida", constraints: "propone liberar R-14" },
  { warehouse: "registra la salida del cemento", constraints: "actividad cumplida, PPC", orchestrator: "cierra la semana" },
];

export interface Stoppage {
  zone: ZoneId;
  /** Step from which it shows as recorded. */
  step: number;
  hours: number;
  people: number;
  cause: string;
  /** Step on which it was resolved (if it was). */
  resolvedAt?: number;
}

// Stoppages of the week (fictional). The P4 slab one never happens: Libera prevents it.
export const STOPPAGES: Stoppage[] = [
  { zone: "fach", step: 0, hours: 6, people: 4, cause: "Andamio sin certificación", resolvedAt: 7 },
  { zone: "p3", step: 0, hours: 4, people: 3, cause: "Consulta de interferencia del ducto sin respuesta" },
  { zone: "p2", step: 1, hours: 1.5, people: 6, cause: "Planchas de yeso-cartón llegaron tarde", resolvedAt: 2 },
  { zone: "acA", step: 4, hours: 0.5, people: 2, cause: "Reconteo de sacos tras consumo no avisado", resolvedAt: 5 },
];

/** Week indicators per step (fictional, consistent with the story). */
export const WEEK = {
  constraints: [
    { total: 12, overdue: 3, atRisk: 2, released: 7 },
    { total: 17, overdue: 3, atRisk: 5, released: 9 },
    { total: 17, overdue: 2, atRisk: 5, released: 10 },
    { total: 17, overdue: 2, atRisk: 5, released: 10 },
    { total: 17, overdue: 2, atRisk: 6, released: 9 },
    { total: 17, overdue: 2, atRisk: 6, released: 9 },
    { total: 17, overdue: 2, atRisk: 6, released: 9 },
    { total: 17, overdue: 1, atRisk: 3, released: 13 },
    { total: 17, overdue: 1, atRisk: 1, released: 15 },
  ],
  /** PPC of previous weeks; week 23 is computed when it closes (step 9). */
  ppc: [
    { week: "S19", value: 61 },
    { week: "S20", value: 58 },
    { week: "S21", value: 66 },
    { week: "S22", value: 64 },
  ],
  closingPpc: { week: "S23", value: 78 },
};

export const CEMENT_ORDER = 80;

export function approvalsThrough(step: number, signatures: Record<number, boolean>) {
  return STEPS.slice(0, step + 1).flatMap((entry, i) => {
    const action = entry.approval ?? entry.confirmation;
    return action ? [{ i, action, signed: !!signatures[i] }] : [];
  });
}

/** Stoppages visible up to step n (0-based), with their state. */
export function stoppagesThrough(n: number) {
  return STOPPAGES.filter((p) => p.step <= n).map((p) => ({ ...p, open: p.resolvedAt === undefined || p.resolvedAt > n }));
}

/** Steps on which the agent acted on a zone, up to step n. */
export function zoneHistory(id: ZoneId, n: number) {
  return STEPS.slice(0, n + 1)
    .map((p, i) => ({ i, p }))
    .filter(({ p }) => p.zones.includes(id) || p.bubble[0] === id || p.pins.some((x) => x[0] === id));
}
