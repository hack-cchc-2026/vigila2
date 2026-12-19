// Restricciones · lectura del Gantt (leer_gantt).
// Calendario del programa: lunes a viernes, sin feriados (fila 3 de la Carta Gantt).
// Fechas en ISO "AAAA-MM-DD"; todo se calcula en UTC para no depender de la zona horaria.

export interface Actividad {
  id: number; // columna ID del Gantt (la usan las predecesoras)
  edt: string; // ej: "4.3.1"
  nombre: string;
  duracion: number; // días hábiles
  predecesoras: string; // ej: "20FC, 36FC-5"
  inicio: string | null;
  fin: string | null;
  holgura: number; // días hábiles
  critica: boolean;
  planCorte: number | null; // 0..1
  realCorte: number | null; // 0..1
  inicioReal: string | null;
  finReal: string | null;
}

export interface Programa {
  obra: string;
  fuente: string;
  inicioObra: string | null;
  corte: string | null;
  termino: string | null;
  actividades: Actividad[];
}

export interface Predecesora {
  id: number;
  tipo: "FC";
  desfase: number; // días hábiles; negativo = traslapo
}

const DIA = 86_400_000;

function aFecha(iso: string): Date {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function aIso(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

export function esHabil(iso: string): boolean {
  const dia = aFecha(iso).getUTCDay();
  return dia !== 0 && dia !== 6;
}

/** Suma (o resta) días hábiles, como WORKDAY de Excel sin feriados. */
export function sumarDiasHabiles(iso: string, dias: number): string {
  const fecha = aFecha(iso);
  const paso = dias < 0 ? -1 : 1;
  let faltan = Math.abs(dias);
  while (faltan > 0) {
    fecha.setTime(fecha.getTime() + paso * DIA);
    if (esHabil(aIso(fecha))) faltan--;
  }
  return aIso(fecha);
}

/** Días hábiles desde `desde` hasta `hasta` (positivo si `hasta` es posterior). */
export function diasHabilesEntre(desde: string, hasta: string): number {
  if (desde === hasta) return 0;
  const signo = desde < hasta ? 1 : -1;
  const [a, b] = signo > 0 ? [desde, hasta] : [hasta, desde];
  let n = 0;
  let cursor = a;
  while (cursor < b) {
    cursor = aIso(new Date(aFecha(cursor).getTime() + DIA));
    if (esHabil(cursor)) n++;
  }
  return signo * n;
}

/** "20FC, 36FC-5" → [{id:20, desfase:0}, {id:36, desfase:-5}] */
export function leerPredecesoras(texto: string): Predecesora[] {
  return [...texto.matchAll(/(\d+)\s*FC\s*([+-]\s*\d+)?/gi)].map((m) => ({
    id: Number(m[1]),
    tipo: "FC" as const,
    desfase: m[2] ? Number(m[2].replace(/\s/g, "")) : 0,
  }));
}

export function buscarActividad(p: Programa, edt: string): Actividad | undefined {
  return p.actividades.find((a) => a.edt === edt);
}

/** "Tabiquería y shafts piso 3" → "piso-3". Solo si la zona existe en el mapa. */
export function zonaDeActividad(a: Actividad, zonas: Set<string>): string | null {
  const piso = a.nombre.match(/piso (\d+)/i);
  const id = piso ? `piso-${piso[1]}` : null;
  return id && zonas.has(id) ? id : null;
}

export function terminada(a: Actividad): boolean {
  return (a.realCorte ?? 0) >= 1 || a.finReal !== null;
}

/** Último día hábil de la ventana de `semanas` semanas que parte en `desde`. */
export function finVentana(desde: string, semanas: number): string {
  const inicio = esHabil(desde) ? desde : sumarDiasHabiles(desde, 1);
  return sumarDiasHabiles(inicio, semanas * 5 - 1);
}

/** Lookahead: actividades sin terminar que parten dentro de la ventana. */
export function ventana(p: Programa, desde: string, semanas = 2): Actividad[] {
  const hasta = finVentana(desde, semanas);
  return p.actividades
    .filter((a) => a.inicio && a.inicio >= desde && a.inicio <= hasta && a.duracion > 0 && !terminada(a))
    .sort((a, b) => a.inicio!.localeCompare(b.inicio!) || a.holgura - b.holgura);
}

/** Predecesoras que al corte todavía no terminan. */
export function predecesorasPendientes(p: Programa, a: Actividad): { actividad: Actividad; desfase: number }[] {
  return leerPredecesoras(a.predecesoras)
    .map((pr) => ({ actividad: p.actividades.find((x) => x.id === pr.id), desfase: pr.desfase }))
    .filter((x): x is { actividad: Actividad; desfase: number } => !!x.actividad && !terminada(x.actividad));
}
