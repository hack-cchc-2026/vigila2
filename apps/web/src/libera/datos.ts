// La historia de Libera (ideas/libera_presentacion.html) sobre la faena, para el mapa 3D.
// Las zonas vienen del plano 2D de Libera (unidades de su SVG, ~1 unidad = 10 cm) y aquí se pasan a metros.

export type Semaforo = "r" | "a" | "c" | "g"; // rojo · amarillo · crítico · verde
export const COLOR_SEMAFORO: Record<Semaforo, string> = { r: "#E24B4A", a: "#F2A623", c: "#FF3B30", g: "#1D9E75" };

export type ZonaId =
  | "bod" | "acA" | "acB" | "cam" | "fach" | "p4" | "p3" | "p2" | "bomba" | "ofi" | "prev" | "acc";

export interface Zona3D {
  id: ZonaId;
  nombre: string;
  sub: string;
  /** Rectángulo en planta, metros: x hacia el este, z hacia el sur (como el SVG de Libera). */
  x: number; z: number; w: number; d: number;
  /** Altura del volumen y altura a la que se apoya (para apilar los pisos de la torre). */
  h: number; y0: number;
  tipo: "torre" | "andamio" | "contenedor" | "acopio" | "camara" | "patio" | "acceso";
}

const m = (v: number) => v / 10; // unidades del SVG de Libera → metros
const PISO = 3; // altura piso a piso de la torre de Libera

// La torre ocupa en planta el rectángulo de p4 + p3/p2 (x 660–960, y 115–382 en el SVG de Libera).
const TORRE = { x: m(660), z: m(115), w: m(300), d: m(267) };

export const ZONAS: Zona3D[] = [
  { id: "bod", nombre: "Bodega", sub: "Contenedor y herramientas", x: m(100), z: m(110), w: m(160), d: m(90), h: 2.6, y0: 0, tipo: "contenedor" },
  { id: "acA", nombre: "Acopio A · cemento", sub: "QR zona A", x: m(300), z: m(110), w: m(140), d: m(95), h: 1.1, y0: 0, tipo: "acopio" },
  { id: "acB", nombre: "Acopio B · fierro", sub: "QR zona B", x: m(455), z: m(110), w: m(120), d: m(95), h: 0.6, y0: 0, tipo: "acopio" },
  { id: "cam", nombre: "Cámara fija", sub: "foto cada hora", x: m(395), z: m(60), w: m(120), d: m(32), h: 5, y0: 0, tipo: "camara" },
  { id: "fach", nombre: "Fachada norte · andamio", sub: "", x: TORRE.x, z: TORRE.z - 1.6, w: TORRE.w, d: 1.2, h: PISO * 4 + 1, y0: 0, tipo: "andamio" },
  // la torre: piso 2 (tabiquería), piso 3 (ductos, eje C) y losa piso 4 (hormigonado jueves)
  { id: "p2", nombre: "Piso 2", sub: "Tabiquería", ...TORRE, h: PISO, y0: PISO, tipo: "torre" },
  { id: "p3", nombre: "Piso 3 · eje C", sub: "Ductos clima", ...TORRE, h: PISO, y0: PISO * 2, tipo: "torre" },
  { id: "p4", nombre: "Torre 1 · losa piso 4", sub: "Hormigonado jueves", ...TORRE, h: 0.35, y0: PISO * 3, tipo: "torre" },
  { id: "bomba", nombre: "Zona bomba", sub: "Camión bomba", x: m(660), z: m(420), w: m(150), d: m(70), h: 0.1, y0: 0, tipo: "patio" },
  { id: "ofi", nombre: "Oficina de faena", sub: "Jefe de obra · OT", x: m(100), z: m(450), w: m(190), d: m(120), h: 3, y0: 0, tipo: "contenedor" },
  { id: "prev", nombre: "Prevención", sub: "Charla 7:30", x: m(320), z: m(450), w: m(160), d: m(100), h: 2.6, y0: 0, tipo: "contenedor" },
  { id: "acc", nombre: "Acceso", sub: "Caseta", x: m(30), z: m(320), w: m(50), d: m(74), h: 2.4, y0: 0, tipo: "acceso" },
];

export const SITIO = { w: 100, d: 60 }; // metros, el terreno completo

export interface Paso {
  chip: string;
  titulo: string;
  zonas: ZonaId[];
  burbuja: [ZonaId, string];
  ve: string;
  hace: string;
  /** Sacos de cemento en el acopio A (se necesitan 80). */
  stock: number;
  /** Diferencia observada en cámara y aún pendiente de validación humana en la demo. */
  salidaObservada?: number;
  consumido?: boolean;
  aprobacion?: string;
  pines: [ZonaId, string, string, Semaforo][];
  flujos?: [ZonaId, ZonaId, string, string][];
  fichas?: [ZonaId, string, string][];
}

// Igual que en Libera, con las cuadrillas sin nombres de personas.
export const PASOS: Paso[] = [
  { chip: "Conexión", titulo: "Día 1: el agente aprende el mapa de la obra", zonas: ["ofi"], burbuja: ["ofi", "Importé 12 restricciones. 3 vencidas."],
    ve: "La oficina de faena: Excel de restricciones y programación.", hace: "Ubica cada restricción en su zona de la obra.", stock: 20,
    pines: [["p3", "Ducto P3", "Consulta interferencia ducto · vencida", "r"], ["fach", "Andamio", "Certificación andamio · vencida", "r"]] },
  { chip: "Reunión", titulo: "La reunión semanal se dibuja sobre el plano", zonas: ["ofi", "p4", "p2"], burbuja: ["ofi", "5 restricciones nuevas por confirmar."],
    ve: "El audio de la reunión en la oficina de faena.", hace: "Marca en el mapa dónde va a pegar cada restricción.", stock: 20, aprobacion: "confirmar las restricciones de la reunión",
    pines: [["p4", "Cemento", "Cemento 80 sacos · losa P4 · medio", "a"], ["p3", "Ducto P3", "Consulta ducto · vencida", "r"], ["fach", "Andamio", "Certificación andamio · alta", "r"], ["p2", "Yeso", "Planchas yeso cartón · media", "a"]] },
  { chip: "7:30", titulo: "A las 7:30 cada cuadrilla sabe a qué frente ir", zonas: ["prev", "p4", "p2"], burbuja: ["prev", "Luces: losa P4 roja, piso 2 verde."],
    ve: "La programación del día y el estado de cada frente.", hace: "Prende el semáforo de cada frente antes de la charla.", stock: 20,
    flujos: [["prev", "p4", "Cuadrilla 1 · 8 personas", "#5DCAA5"], ["prev", "p2", "Cuadrilla 2 · 6 personas", "#5DCAA5"]],
    fichas: [["p4", "Cuadrilla 1", "#5DCAA5"], ["p2", "Cuadrilla 2", "#5DCAA5"]],
    pines: [["p4", "Cemento", "Cemento · losa P4 · medio", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Guía", titulo: "Entra un camión y la guía se lee en la caseta", zonas: ["acc", "acA"], burbuja: ["acA", "Caseta: guía 40 de 80. Incompleta."],
    ve: "La guía que el guardia dejó en el mesón de la caseta.", hace: "Registra la descarga y deja la restricción abierta.", stock: 60,
    flujos: [["acc", "acA", "40 sacos", "#FAC775"]], fichas: [["acA", "Camión 1", "#FAC775"]],
    pines: [["p4", "Cemento", "Cemento · llegaron 40 de 80 · medio", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Consumo", titulo: "Se usan 15 sacos y nadie lo avisa", zonas: ["cam", "acA", "p3"], burbuja: ["p3", "La cámara vio 15 sacos menos."],
    ve: "La foto horaria del acopio: faltan sacos no programados.", hace: "Separa el conteo de cámara del saldo confirmado y pide verificar la salida.", stock: 45, salidaObservada: 15,
    flujos: [["acA", "p3", "15 sacos a radier", "#F0997B"]], fichas: [["p3", "Cuadrilla 1", "#5DCAA5"]],
    pines: [["p4", "Cemento", "Cemento · consumo no previsto · alto", "r"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Cámara", titulo: "La cámara estima lo que queda en el acopio", zonas: ["cam", "acA", "acB"], burbuja: ["acA", "Zona A: ~45 sacos. Brecha estimada: 35."],
    ve: "La foto de la cámara fija sobre las zonas A y B.", hace: "Compara la estimación con el último saldo de Bodega.", stock: 45, salidaObservada: 15,
    pines: [["p4", "Crítico", "Cemento · riesgo de faltante para el jueves", "c"], ["acB", "Fierro ?", "Fierro zona B · confirmar conteo", "a"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Decide", titulo: "Luz roja en la losa y compra en borrador", zonas: ["ofi", "p4"], burbuja: ["ofi", "OC 40 sacos en borrador. Falta firma."],
    ve: "El riesgo crítico de la losa P4 y el stock real.", hace: "Pone roja la luz de la losa P4 y deja la OC lista para firmar.", stock: 45, aprobacion: "firmar la OC de 40 sacos",
    flujos: [["ofi", "acc", "OC firmada al proveedor", "#F2A623"]],
    pines: [["p4", "Crítico", "Cemento · faltan 35 · crítico", "c"], ["fach", "Andamio", "Certificación andamio · alta", "r"]] },
  { chip: "Despacho", titulo: "Llega el segundo camión y se propone liberar", zonas: ["acc", "acA", "cam"], burbuja: ["acA", "Hay ~85 sacos. Propongo liberar."],
    ve: "La segunda guía y una nueva foto del acopio.", hace: "Cruza guía y cámara y propone liberar la restricción.", stock: 85, aprobacion: "liberar la restricción del cemento",
    flujos: [["acc", "acA", "40 sacos", "#FAC775"]], fichas: [["acA", "Camión 2", "#FAC775"]],
    pines: [["p4", "Cemento", "Cemento · condición cumplida · bajo", "g"], ["fach", "Andamio", "Andamio · certificado, liberado", "g"]] },
  { chip: "Hormigonado", titulo: "Jueves: se hormigona la losa sin detenerse", zonas: ["bomba", "p4", "acA"], burbuja: ["bomba", "Luz verde. Hormigonado cumplido."],
    ve: "La cámara: el cemento sale del acopio a la hora programada.", hace: "Marca la actividad cumplida y cierra la semana.", stock: 5, consumido: true,
    flujos: [["bomba", "p4", "Hormigón a losa P4", "#5DCAA5"]], fichas: [["bomba", "Camión bomba", "#5DCAA5"], ["p4", "Cuadrilla 1", "#5DCAA5"]],
    pines: [["p4", "Listo", "Hormigonado losa P4 · cumplido", "g"], ["p3", "Ducto P3", "Consulta ducto · sigue abierta", "a"]] },
];

/** Centro de una zona en coordenadas del mundo 3D (origen en el centro del terreno). */
export function centro(z: Zona3D, arriba = true): [number, number, number] {
  return [z.x + z.w / 2 - SITIO.w / 2, z.y0 + (arriba ? z.h : 0), z.z + z.d / 2 - SITIO.d / 2];
}

// ---------- agentes, paros, cámaras e indicadores (demo, ficticio) ----------

export type AgenteId = "orquestador" | "vigia" | "bodega" | "restricciones" | "aviso" | "escaneo" | "whatsapp";
export const AGENTES: { id: AgenteId; nombre: string; color: string }[] = [
  { id: "orquestador", nombre: "Orquestador", color: "#E6EDF6" },
  { id: "vigia", nombre: "Vigía", color: "#2DD4BF" },
  { id: "bodega", nombre: "Bodega", color: "#F59E0B" },
  { id: "restricciones", nombre: "Restricciones", color: "#818CF8" },
  { id: "aviso", nombre: "Aviso", color: "#F87171" },
  { id: "escaneo", nombre: "Escaneo", color: "#E879F9" },
  { id: "whatsapp", nombre: "WhatsApp", color: "#4ADE80" },
];

/** Qué agentes actúan en cada paso de la historia y qué hace cada uno (para el visualizador). */
export const AGENTES_POR_PASO: Partial<Record<AgenteId, string>>[] = [
  { restricciones: "importa 12 restricciones del Excel", orquestador: "ubica cada una en su zona" },
  { restricciones: "extrae 5 restricciones del audio", orquestador: "pide confirmarlas" },
  { orquestador: "calcula frentes liberados y prende luces", restricciones: "andamio sigue sin certificar" },
  { escaneo: "lee la guía: 40 de 80 sacos", bodega: "registra la descarga" },
  { vigia: "la cámara ve 15 sacos menos", bodega: "verifica el consumo" },
  { vigia: "estima ~45 sacos en zona A", bodega: "proyecta el faltante" },
  { orquestador: "luz roja en P4 y pide firma", bodega: "OC de 40 sacos en borrador", whatsapp: "lleva la firma al jefe de obra" },
  { escaneo: "lee la segunda guía", vigia: "foto: ~85 sacos", bodega: "condición cumplida", restricciones: "propone liberar R-14" },
  { vigia: "el cemento sale a la hora", restricciones: "actividad cumplida, PPC", orquestador: "cierra la semana" },
];

export interface Paro {
  zona: ZonaId;
  /** Paso desde el que aparece registrado. */
  paso: number;
  horas: number;
  personas: number;
  causa: string;
  /** Paso en que se resolvió (si se resolvió). */
  resuelto?: number;
}

// Paros de la semana (ficticios). El de la losa P4 no ocurre: es el que Libera evita.
export const PAROS: Paro[] = [
  { zona: "fach", paso: 0, horas: 6, personas: 4, causa: "Andamio sin certificación", resuelto: 7 },
  { zona: "p3", paso: 0, horas: 4, personas: 3, causa: "Consulta de interferencia del ducto sin respuesta" },
  { zona: "p2", paso: 1, horas: 1.5, personas: 6, causa: "Planchas de yeso-cartón llegaron tarde", resuelto: 2 },
  { zona: "acA", paso: 4, horas: 0.5, personas: 2, causa: "Reconteo de sacos tras consumo no avisado", resuelto: 5 },
];

/** Zonas que tienen cámara (o donde se escanean documentos). */
export const CAMARAS: Partial<Record<ZonaId, { titulo: string; escanea?: boolean }>> = {
  cam: { titulo: "Cámara fija · acopios A y B" },
  acA: { titulo: "Cámara fija · acopio A" },
  acB: { titulo: "Cámara fija · acopio B" },
  acc: { titulo: "Cámara de la caseta · guías", escanea: true },
  bod: { titulo: "Bodega · vales y guías", escanea: true },
};

/** Indicadores de la semana por paso (ficticios, coherentes con la historia). */
export const SEMANA = {
  restricciones: [
    { total: 12, vencidas: 3, enRiesgo: 2, liberadas: 7 },
    { total: 17, vencidas: 3, enRiesgo: 5, liberadas: 9 },
    { total: 17, vencidas: 2, enRiesgo: 5, liberadas: 10 },
    { total: 17, vencidas: 2, enRiesgo: 5, liberadas: 10 },
    { total: 17, vencidas: 2, enRiesgo: 6, liberadas: 9 },
    { total: 17, vencidas: 2, enRiesgo: 6, liberadas: 9 },
    { total: 17, vencidas: 2, enRiesgo: 6, liberadas: 9 },
    { total: 17, vencidas: 1, enRiesgo: 3, liberadas: 13 },
    { total: 17, vencidas: 1, enRiesgo: 1, liberadas: 15 },
  ],
  /** PPC de semanas anteriores; la semana 23 se calcula al cerrar (paso 9). */
  ppc: [
    { semana: "S19", valor: 61 },
    { semana: "S20", valor: 58 },
    { semana: "S21", valor: 66 },
    { semana: "S22", valor: 64 },
  ],
  ppcCierre: { semana: "S23", valor: 78 },
};

export const PEDIDO_CEMENTO = 80;

/** Paros visibles hasta el paso n (0-based), con su estado. */
export function parosHasta(n: number) {
  return PAROS.filter((p) => p.paso <= n).map((p) => ({ ...p, abierto: p.resuelto === undefined || p.resuelto > n }));
}

/** Pasos en que el agente actuó sobre una zona, hasta el paso n. */
export function historialZona(id: ZonaId, n: number) {
  return PASOS.slice(0, n + 1)
    .map((p, i) => ({ i, p }))
    .filter(({ p }) => p.zonas.includes(id) || p.burbuja[0] === id || p.pines.some((x) => x[0] === id));
}
