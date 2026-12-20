// Map data: contract types (supabase/migrations/*_contrato.sql) + demo mode + live mode.
import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Status = "green" | "yellow" | "red";

export interface Zone {
  id: string;
  name: string;
  type: "stockpile" | "warehouse" | "front" | "floor" | "work";
  floor: number | null;
  /** [[x,y], ...] in meters. Origin: axis 1 / axis A. x to the east (axis 9), y to the north (axis D). */
  polygon: [number, number][];
  status: Status;
}

export interface Question {
  id: string;
  agent: string;
  zone_id: string | null;
  text: string;
  options: string[];
  answer: string | null;
}

export interface Approval {
  id: string;
  case_id: string;
  summary: string;
  decision: "approved" | "corrected" | "rejected" | null;
}

export interface InventoryItem {
  material: string;
  unit: string;
  zone_id: string;
  stock: number;
  reserved: number;
}

export interface SiteState {
  zones: Zone[];
  questions: Question[];
  approvals: Approval[];
  inventory: InventoryItem[];
  /** Timeline of what happened (demo only). */
  timeline: { time: string; agent: string; text: string }[];
}

// ---------- Site A geometry (typical floor, axes in meters) ----------
export const X_AXES = { 1: 0, 2: 8.5, 3: 9.5, 4: 14, 5: 17, 6: 20, 7: 24.5, 8: 25.5, 9: 34 } as const;
export const Y_AXES = { A: 0, B: 8, C: 10, D: 18 } as const;
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0], [x1, y0], [x1, y1], [x0, y1],
];
const BUILDING = rect(0, 0, 34, 18);

/** Apartments of the typical floor (finishing fronts). */
export const APARTMENTS: { id: string; polygon: [number, number][] }[] = [
  { id: "X01", polygon: rect(X_AXES[1], Y_AXES.C, X_AXES[3], Y_AXES.D) },
  { id: "X02", polygon: rect(X_AXES[3], Y_AXES.C, X_AXES[4], Y_AXES.D) },
  { id: "X03", polygon: rect(X_AXES[6], Y_AXES.C, X_AXES[7], Y_AXES.D) },
  { id: "X04", polygon: rect(X_AXES[7], Y_AXES.C, X_AXES[9], Y_AXES.D) },
  { id: "X05", polygon: rect(X_AXES[8], Y_AXES.A, X_AXES[9], Y_AXES.B) },
  { id: "X06", polygon: rect(X_AXES[5], Y_AXES.A, X_AXES[8], Y_AXES.B) },
  { id: "X07", polygon: rect(X_AXES[2], Y_AXES.A, X_AXES[5], Y_AXES.B) },
  { id: "X08", polygon: rect(X_AXES[1], Y_AXES.A, X_AXES[2], Y_AXES.B) },
];

// ---------- demo mode: Site A, 15-Dec-2027 (plan-maestro §10) ----------
const initialZones = (): Zone[] => [
  { id: "acopio-a", name: "Acopio A · yeso-cartón", type: "stockpile", floor: null, polygon: rect(2, -8, 10, -3), status: "green" },
  { id: "acopio-b", name: "Acopio B · fierro", type: "stockpile", floor: null, polygon: rect(12, -8, 20, -3), status: "green" },
  { id: "bodega", name: "Bodega", type: "warehouse", floor: null, polygon: rect(22, -8, 30, -3), status: "green" },
  { id: "grua", name: "Grúa torre", type: "work", floor: null, polygon: rect(31, -6, 33, -4), status: "green" },
  ...Array.from({ length: 14 }, (_, i): Zone => ({
    id: `piso-${i + 1}`,
    name: `Piso ${i + 1}`,
    type: "floor",
    floor: i + 1,
    polygon: BUILDING,
    status: "green",
  })),
];

export const INITIAL_DEMO: SiteState = {
  zones: initialZones(),
  questions: [],
  approvals: [],
  inventory: [
    { material: "plancha-yeso-carton-15mm", unit: "un", zone_id: "acopio-a", stock: 130, reserved: 30 },
    { material: "fierro-a630-12mm", unit: "kg", zone_id: "acopio-b", stock: 4200, reserved: 0 },
  ],
  timeline: [],
};

const withStatus = (o: SiteState, changes: Record<string, Status>): Zone[] =>
  o.zones.map((z) => (changes[z.id] ? { ...z, status: changes[z.id] } : z));

/** The demo steps. Each one takes the previous state and returns the next one. */
export const DEMO_STEPS: { title: string; apply: (o: SiteState) => SiteState }[] = [
  {
    title: "8:05 · Bodega cruza stock con la necesidad del piso 3",
    apply: (o) => ({
      ...o,
      zones: withStatus(o, { "piso-3": "yellow", "acopio-a": "yellow" }),
      timeline: [
        ...o.timeline,
        { time: "8:00", agent: "planning", text: "Tabiquería piso 3 parte hoy: necesita 120 planchas." },
        { time: "8:05", agent: "inventory", text: "130 en stock − 30 reservadas = 100. Faltan 20 planchas." },
      ],
    }),
  },
  {
    title: "11:00 · El conteo del Acopio A muestra un pallet menos",
    apply: (o) => ({
      ...o,
      questions: [
        {
          id: "p-demo-1",
          agent: "case-management",
          zone_id: "acopio-a",
          text: "Salió 1 pallet de planchas de yeso-cartón del Acopio A y no estaba programado. ¿A dónde fue?",
          options: ["Piso 2", "Piso 3", "Otro"],
          answer: null,
        },
      ],
      timeline: [...o.timeline, { time: "11:00", agent: "inventory", text: "Conteo Acopio A: salida no programada (1 pallet ≈ 20 planchas)." }],
    }),
  },
];

/** What happens when the foreman answers the site question (demo). */
export function answerDemo(o: SiteState, id: string, answer: string): SiteState {
  const questions = o.questions.map((p) => (p.id === id ? { ...p, answer } : p));
  const inventory = o.inventory.map((i) =>
    i.material === "plancha-yeso-carton-15mm" ? { ...i, stock: i.stock - 20 } : i,
  );
  const red = answer !== "Piso 3";
  return {
    ...o,
    questions,
    inventory,
    zones: withStatus(o, red ? { "piso-3": "red", "acopio-a": "red" } : { "acopio-a": "yellow" }),
    approvals: red
      ? [
          {
            id: "a-demo-1",
            case_id: "obra-a-piso-3",
            summary: "Piso 3 tiene holgura; piso 7 no. Propongo cerrar piso 2 primero y dejar en borrador un pedido de 40 planchas (20 que faltaban + 20 del pallet).",
            decision: null,
          },
        ]
      : o.approvals,
    timeline: [
      ...o.timeline,
      { time: "11:02", agent: "whatsapp", text: `Capataz responde con un toque: «${answer}».` },
      ...(red ? [{ time: "11:05", agent: "orchestrator", text: "Piso 3 en rojo. Propuesta lista para firmar." }] : []),
    ],
  };
}

/** Spanish wording of a decision, as the person reads it in the timeline. */
const DECISION_LABELS: Record<NonNullable<Approval["decision"]>, string> = { approved: "aprobada", corrected: "corregida", rejected: "rechazada" };

export function decideDemo(o: SiteState, id: string, decision: Approval["decision"]): SiteState {
  const signed = decision === "approved";
  return {
    ...o,
    approvals: o.approvals.map((a) => (a.id === id ? { ...a, decision } : a)),
    zones: signed ? withStatus(o, { "piso-3": "yellow", "acopio-a": "yellow" }) : o.zones,
    timeline: [
      ...o.timeline,
      { time: "11:10", agent: "jefe de obra", text: signed ? "Firmó. Pedido enviado a compras; piso 3 vuelve a amarillo." : `Decisión: ${decision && DECISION_LABELS[decision]}.` },
    ],
  };
}

// ---------- live mode (Supabase + Realtime) ----------
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

/** Reads zones, questions, approvals and inventory and subscribes to their changes. */
export function useLiveSite(): SiteState | null {
  const [site, setSite] = useState<SiteState | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const load = async () => {
      const [z, p, a, i] = await Promise.all([
        sb.from("zones").select("*"),
        sb.from("questions").select("*").is("answer", null).order("created_at", { ascending: false }),
        sb.from("approvals").select("*").is("decision", null).order("created_at", { ascending: false }),
        sb.from("inventory").select("*"),
      ]);
      const statusToUi: Record<string, Status> = { green: "green", yellow: "yellow", "red": "red", "verde": "green", "amarillo": "yellow", "rojo": "red" };
      // lang-ok: legacy Spanish DB values
      const typeToUi: Record<string, Zone["type"]> = { stockpile: "stockpile", warehouse: "warehouse", front: "front", floor: "floor", work: "work", "acopio": "stockpile", "bodega": "warehouse", frente: "front", "piso": "floor", faena: "work" };
      setSite({
        zones: ((z.data ?? []) as Record<string, unknown>[]).map((row) => ({
          id: String(row.id),
          name: String(row.name ?? row["nombre"]),
          type: typeToUi[String(row.type ?? row["tipo"])] ?? "floor",
          floor: (row.floor ?? row["piso"] ?? null) as number | null,
          polygon: (row.polygon ?? row["poligono"] ?? []) as [number, number][],
          status: statusToUi[String(row.status ?? row["estado"])] ?? "green",
        })),
        questions: ((p.data ?? []) as Record<string, unknown>[]).map((row) => ({
          id: String(row.id),
          agent: String(row.agent ?? row["agente"]),
          zone_id: (row.zone_id as string | null) ?? null,
          text: String(row.text ?? row["texto"]),
          options: (row.options ?? row["opciones"] ?? []) as string[],
          answer: (row.answer ?? row["respuesta"] ?? null) as string | null,
        })),
        approvals: ((a.data ?? []) as Record<string, unknown>[]).map((row) => ({
          id: String(row.id),
          case_id: String(row.case_id),
          summary: String(row.summary ?? row.resumen), // lang-ok: legacy column name
          decision: row.decision === "approved" ? "approved" : row.decision === "corrected" ? "corrected" : row.decision === "rejected" ? "rejected" : (row.decision as Approval["decision"]),
        })),
        inventory: ((i.data ?? []) as Record<string, unknown>[]).map((row) => ({
          material: String(row.material),
          unit: String(row.unit ?? row["unidad"]),
          zone_id: String(row.zone_id),
          stock: Number(row.stock),
          reserved: Number(row.reserved ?? row["reservado"]),
        })),
        timeline: [],
      });
    };
    load();
    const channel = sb
      .channel("mapa")
      .on("postgres_changes", { event: "*", schema: "public" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, []);

  return site;
}
