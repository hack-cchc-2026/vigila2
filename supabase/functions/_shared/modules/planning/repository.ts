import type { EventType } from "../../contracts/mission.ts";
import { db } from "../../infrastructure/supabase.ts";
import type { Estado } from "./rules.ts";

export interface FilaRestriccion {
  id: string;
  tipo: string;
  descripcion: string;
  zone_id: string | null;
  actividad: string | null;
  responsable: string | null;
  required_on: string | null;
  estado: Estado;
  evidencia: string[];
  creado?: string;
}

export type NuevaRestriccion = Omit<FilaRestriccion, "id" | "creado">;

export interface Necesidad {
  actividad: string;
  descripcion: string;
  material: string;
  cantidad: number;
  fecha: string;
  zone_id: string | null;
}

export interface NuevaPregunta {
  zone_id: string | null;
  texto: string;
  opciones: string[];
  case_id: string;
}

export interface Aprobacion {
  id: string;
  case_id: string;
  decision: "aprobada" | "corregida" | "rechazada" | null;
  propuesta: unknown;
}

export interface Repo {
  restricciones(filtro?: { ids?: string[]; actividades?: string[]; abiertas?: boolean }): Promise<FilaRestriccion[]>;
  insertar(r: NuevaRestriccion): Promise<FilaRestriccion>;
  actualizar(id: string, cambios: Partial<NuevaRestriccion>): Promise<FilaRestriccion>;
  necesidades(filtro: { material?: string; actividades?: string[] }): Promise<Necesidad[]>;
  zonas(): Promise<Set<string>>;
  aprobacion(id: string): Promise<Aprobacion | null>;
  preguntar(p: NuevaPregunta): Promise<void>;
  evento(tipo: EventType, data: Record<string, unknown>, caseId: string): Promise<void>;
  auditar(caseId: string, accion: string, data: Record<string, unknown>, porque: string): Promise<void>;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const statusToDomain: Record<string, Estado> = { open: "abierta", at_risk: "en_riesgo", released: "liberada", abierta: "abierta", en_riesgo: "en_riesgo", liberada: "liberada" };
const statusToDb: Record<Estado, string> = { abierta: "open", en_riesgo: "at_risk", liberada: "released" };
const decisionToDomain: Record<string, Aprobacion["decision"]> = {
  approved: "aprobada",
  corrected: "corregida",
  rejected: "rechazada",
  aprobada: "aprobada",
  corregida: "corregida",
  rechazada: "rechazada",
};

function ok<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

function fromConstraint(row: Record<string, unknown>): FilaRestriccion {
  return {
    id: String(row.id),
    tipo: String(row.type ?? row.tipo ?? ""),
    descripcion: String(row.description ?? row.descripcion ?? ""),
    zone_id: (row.zone_id as string | null) ?? null,
    actividad: (row.activity ?? row.actividad ?? null) as string | null,
    responsable: (row.owner ?? row.responsable ?? null) as string | null,
    required_on: (row.required_on ?? null) as string | null,
    estado: statusToDomain[String(row.status ?? row.estado ?? "open")] ?? "abierta",
    evidencia: (row.evidence ?? row.evidencia ?? []) as string[],
    creado: (row.created_at ?? row.creado) as string | undefined,
  };
}

function toConstraint(row: Partial<NuevaRestriccion>) {
  return {
    type: row.tipo,
    description: row.descripcion,
    zone_id: row.zone_id,
    activity: row.actividad,
    owner: row.responsable,
    required_on: row.required_on,
    status: row.estado ? statusToDb[row.estado] : undefined,
    evidence: row.evidencia,
  };
}

export function supabaseRepo(): Repo {
  const sb = db();
  return {
    async restricciones(f = {}) {
      let q = sb.from("constraints").select("*");
      if (f.ids) {
        const ids = f.ids.filter((id) => UUID.test(id));
        if (!ids.length) return [];
        q = q.in("id", ids);
      }
      if (f.actividades) q = q.in("activity", f.actividades);
      if (f.abiertas) q = q.neq("status", "released");
      return (ok(await q.order("created_at")) as Record<string, unknown>[]).map(fromConstraint);
    },
    async insertar(r) {
      return fromConstraint(ok(await sb.from("constraints").insert(toConstraint(r)).select().single()) as Record<string, unknown>);
    },
    async actualizar(id, cambios) {
      return fromConstraint(ok(await sb.from("constraints").update(toConstraint(cambios)).eq("id", id).select().single()) as Record<string, unknown>);
    },
    async necesidades(f) {
      let q = sb.from("requirements").select("activity, description, material, quantity, date, zone_id");
      if (f.material) q = q.eq("material", f.material);
      if (f.actividades) q = q.in("activity", f.actividades);
      return (ok(await q.order("date")) as Record<string, unknown>[]).map((n) => ({
        actividad: String(n.activity),
        descripcion: String(n.description),
        material: String(n.material),
        cantidad: Number(n.quantity),
        fecha: String(n.date),
        zone_id: (n.zone_id as string | null) ?? null,
      }));
    },
    async zonas() {
      return new Set((ok(await sb.from("zones").select("id")) as { id: string }[]).map((z) => z.id));
    },
    async aprobacion(id) {
      if (!UUID.test(id)) return null;
      const row = ok(await sb.from("approvals").select("id, case_id, decision, proposal").eq("id", id).maybeSingle()) as Record<string, unknown> | null;
      if (!row) return null;
      return {
        id: String(row.id),
        case_id: String(row.case_id),
        decision: row.decision ? decisionToDomain[String(row.decision)] ?? null : null,
        propuesta: row.proposal,
      };
    },
    async preguntar(p) {
      const previas = ok(
        await sb.from("questions").select("id").eq("agent", "planning").eq("text", p.texto).is("answer", null),
      ) as unknown[];
      if (previas.length) return;
      ok(await sb.from("questions").insert({
        agent: "planning",
        zone_id: p.zone_id,
        text: p.texto,
        options: p.opciones,
        case_id: p.case_id,
      }));
    },
    async evento(tipo, data, caseId) {
      ok(await sb.from("events").insert({ type: tipo, data, case_id: caseId }));
    },
    async auditar(caseId, accion, data, porque) {
      ok(await sb.from("audit_log").insert({ agent: "planning", case_id: caseId, action: accion, data, because: porque }));
    },
  };
}

export const repoSupabase = supabaseRepo;
