// Datos del mapa: tipos del contrato (supabase/migrations/*_contrato.sql) + modo demo + modo en vivo.
import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Estado = "verde" | "amarillo" | "rojo";

export interface Zona {
  id: string;
  nombre: string;
  tipo: "acopio" | "bodega" | "frente" | "piso" | "faena";
  piso: number | null;
  /** [[x,y], ...] en metros. Origen: cruce eje 1 / eje A. x hacia el este (eje 9), y hacia el norte (eje D). */
  poligono: [number, number][];
  estado: Estado;
}

export interface Pregunta {
  id: string;
  agente: string;
  zona_id: string | null;
  texto: string;
  opciones: string[];
  respuesta: string | null;
}

export interface Aprobacion {
  id: string;
  caso_id: string;
  resumen: string;
  decision: "aprobada" | "corregida" | "rechazada" | null;
}

export interface Inventario {
  material: string;
  unidad: string;
  zona_id: string;
  stock: number;
  reservado: number;
}

export interface EstadoObra {
  zonas: Zona[];
  preguntas: Pregunta[];
  aprobaciones: Aprobacion[];
  inventario: Inventario[];
  /** Línea de tiempo de lo que pasó (solo demo). */
  bitacora: { hora: string; agente: string; texto: string }[];
}

// ---------- geometría de la Obra A (planta tipo, ejes en metros) ----------
export const EJES_X = { 1: 0, 2: 8.5, 3: 9.5, 4: 14, 5: 17, 6: 20, 7: 24.5, 8: 25.5, 9: 34 } as const;
export const EJES_Y = { A: 0, B: 8, C: 10, D: 18 } as const;
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0], [x1, y0], [x1, y1], [x0, y1],
];
const EDIFICIO = rect(0, 0, 34, 18);

/** Departamentos de la planta tipo (frentes de terminaciones). */
export const DEPTOS: { id: string; poligono: [number, number][] }[] = [
  { id: "X01", poligono: rect(EJES_X[1], EJES_Y.C, EJES_X[3], EJES_Y.D) },
  { id: "X02", poligono: rect(EJES_X[3], EJES_Y.C, EJES_X[4], EJES_Y.D) },
  { id: "X03", poligono: rect(EJES_X[6], EJES_Y.C, EJES_X[7], EJES_Y.D) },
  { id: "X04", poligono: rect(EJES_X[7], EJES_Y.C, EJES_X[9], EJES_Y.D) },
  { id: "X05", poligono: rect(EJES_X[8], EJES_Y.A, EJES_X[9], EJES_Y.B) },
  { id: "X06", poligono: rect(EJES_X[5], EJES_Y.A, EJES_X[8], EJES_Y.B) },
  { id: "X07", poligono: rect(EJES_X[2], EJES_Y.A, EJES_X[5], EJES_Y.B) },
  { id: "X08", poligono: rect(EJES_X[1], EJES_Y.A, EJES_X[2], EJES_Y.B) },
];

// ---------- modo demo: Obra A, 15-dic-2027 (plan-maestro §10) ----------
const zonasBase = (): Zona[] => [
  { id: "acopio-a", nombre: "Acopio A · yeso-cartón", tipo: "acopio", piso: null, poligono: rect(2, -8, 10, -3), estado: "verde" },
  { id: "acopio-b", nombre: "Acopio B · fierro", tipo: "acopio", piso: null, poligono: rect(12, -8, 20, -3), estado: "verde" },
  { id: "bodega", nombre: "Bodega", tipo: "bodega", piso: null, poligono: rect(22, -8, 30, -3), estado: "verde" },
  { id: "grua", nombre: "Grúa torre", tipo: "faena", piso: null, poligono: rect(31, -6, 33, -4), estado: "verde" },
  ...Array.from({ length: 14 }, (_, i): Zona => ({
    id: `piso-${i + 1}`,
    nombre: `Piso ${i + 1}`,
    tipo: "piso",
    piso: i + 1,
    poligono: EDIFICIO,
    estado: "verde",
  })),
];

export const DEMO_INICIAL: EstadoObra = {
  zonas: zonasBase(),
  preguntas: [],
  aprobaciones: [],
  inventario: [
    { material: "plancha-yeso-carton-15mm", unidad: "un", zona_id: "acopio-a", stock: 130, reservado: 30 },
    { material: "fierro-a630-12mm", unidad: "kg", zona_id: "acopio-b", stock: 4200, reservado: 0 },
  ],
  bitacora: [],
};

const conEstado = (o: EstadoObra, cambios: Record<string, Estado>): Zona[] =>
  o.zonas.map((z) => (cambios[z.id] ? { ...z, estado: cambios[z.id] } : z));

/** Los pasos de la demo. Cada uno recibe el estado anterior y devuelve el siguiente. */
export const PASOS_DEMO: { titulo: string; aplicar: (o: EstadoObra) => EstadoObra }[] = [
  {
    titulo: "8:05 · Bodega cruza stock con la necesidad del piso 3",
    aplicar: (o) => ({
      ...o,
      zonas: conEstado(o, { "piso-3": "amarillo", "acopio-a": "amarillo" }),
      bitacora: [
        ...o.bitacora,
        { hora: "8:00", agente: "restricciones", texto: "Tabiquería piso 3 parte hoy: necesita 120 planchas." },
        { hora: "8:05", agente: "bodega", texto: "130 en stock − 30 reservadas = 100. Faltan 20 planchas." },
      ],
    }),
  },
  {
    titulo: "11:00 · La cámara del Acopio A ve salir un pallet",
    aplicar: (o) => ({
      ...o,
      preguntas: [
        {
          id: "p-demo-1",
          agente: "vigia",
          zona_id: "acopio-a",
          texto: "Salió 1 pallet de planchas de yeso-cartón del Acopio A y no estaba programado. ¿A dónde fue?",
          opciones: ["Piso 2", "Piso 3", "Otro"],
          respuesta: null,
        },
      ],
      bitacora: [...o.bitacora, { hora: "11:00", agente: "vigia", texto: "Cámara Acopio A: salida no programada (1 pallet ≈ 20 planchas)." }],
    }),
  },
];

/** Qué pasa cuando el capataz responde la pregunta del Vigía (demo). */
export function responderDemo(o: EstadoObra, id: string, respuesta: string): EstadoObra {
  const preguntas = o.preguntas.map((p) => (p.id === id ? { ...p, respuesta } : p));
  const inventario = o.inventario.map((i) =>
    i.material === "plancha-yeso-carton-15mm" ? { ...i, stock: i.stock - 20 } : i,
  );
  const rojo = respuesta !== "Piso 3";
  return {
    ...o,
    preguntas,
    inventario,
    zonas: conEstado(o, rojo ? { "piso-3": "rojo", "acopio-a": "rojo" } : { "acopio-a": "amarillo" }),
    aprobaciones: rojo
      ? [
          {
            id: "a-demo-1",
            caso_id: "obra-a-piso-3",
            resumen:
              "Piso 3 tiene holgura; piso 7 no. Propongo cerrar piso 2 primero y dejar en borrador un pedido de 40 planchas (20 que faltaban + 20 del pallet).",
            decision: null,
          },
        ]
      : o.aprobaciones,
    bitacora: [
      ...o.bitacora,
      { hora: "11:02", agente: "whatsapp", texto: `Capataz responde con un toque: «${respuesta}».` },
      ...(rojo ? [{ hora: "11:05", agente: "orquestador", texto: "Piso 3 en rojo. Propuesta lista para firmar." }] : []),
    ],
  };
}

export function decidirDemo(o: EstadoObra, id: string, decision: Aprobacion["decision"]): EstadoObra {
  const firmada = decision === "aprobada";
  return {
    ...o,
    aprobaciones: o.aprobaciones.map((a) => (a.id === id ? { ...a, decision } : a)),
    zonas: firmada ? conEstado(o, { "piso-3": "amarillo", "acopio-a": "amarillo" }) : o.zonas,
    bitacora: [
      ...o.bitacora,
      { hora: "11:10", agente: "jefe de obra", texto: firmada ? "Firmó. Pedido enviado a compras; piso 3 vuelve a amarillo." : `Decisión: ${decision}.` },
    ],
  };
}

// ---------- modo en vivo (Supabase + Realtime) ----------
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

/** Lee zonas, preguntas, aprobaciones e inventario y se suscribe a sus cambios. */
export function useObraEnVivo(): EstadoObra | null {
  const [obra, setObra] = useState<EstadoObra | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const cargar = async () => {
      const [z, p, a, i] = await Promise.all([
        sb.from("zonas").select("*"),
        sb.from("preguntas").select("*").is("respuesta", null).order("creado", { ascending: false }),
        sb.from("aprobaciones").select("*").is("decision", null).order("creado", { ascending: false }),
        sb.from("inventario").select("*"),
      ]);
      setObra({
        zonas: (z.data ?? []) as Zona[],
        preguntas: (p.data ?? []) as Pregunta[],
        aprobaciones: (a.data ?? []) as Aprobacion[],
        inventario: (i.data ?? []) as Inventario[],
        bitacora: [],
      });
    };
    cargar();
    const canal = sb
      .channel("mapa")
      .on("postgres_changes", { event: "*", schema: "public" }, () => cargar())
      .subscribe();
    return () => {
      sb.removeChannel(canal);
    };
  }, []);

  return obra;
}
