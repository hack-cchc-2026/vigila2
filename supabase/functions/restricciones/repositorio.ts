// Restricciones · acceso a datos. La lógica usa la interfaz `Repo`;
// en producción va a Supabase y en las pruebas a memoria (memoria.ts).
import type { TipoEvento } from "../_shared/contrato.ts";
import { db } from "../_shared/supabase.ts";
import type { Estado } from "./reglas.ts";

export interface FilaRestriccion {
  id: string;
  tipo: string;
  descripcion: string;
  zona_id: string | null;
  actividad: string | null;
  responsable: string | null;
  fecha_requerida: string | null;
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
  zona_id: string | null;
}

export interface NuevaPregunta {
  zona_id: string | null;
  texto: string;
  opciones: string[];
  caso_id: string;
}

export interface Aprobacion {
  id: string;
  caso_id: string;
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
  /** Crea la pregunta solo si no hay otra igual sin responder. */
  preguntar(p: NuevaPregunta): Promise<void>;
  evento(tipo: TipoEvento, datos: Record<string, unknown>, casoId: string): Promise<void>;
  auditar(casoId: string, accion: string, datos: Record<string, unknown>, porque: string): Promise<void>;
}

/** Las claves de `restricciones` y `aprobaciones` son uuid: otro formato haría fallar la consulta. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ok<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

export function repoSupabase(): Repo {
  const sb = db();
  return {
    async restricciones(f = {}) {
      let q = sb.from("restricciones").select("*");
      if (f.ids) {
        const ids = f.ids.filter((id) => UUID.test(id));
        if (!ids.length) return [];
        q = q.in("id", ids);
      }
      if (f.actividades) q = q.in("actividad", f.actividades);
      if (f.abiertas) q = q.neq("estado", "liberada");
      return ok(await q.order("creado"));
    },
    async insertar(r) {
      return ok(await sb.from("restricciones").insert(r).select().single());
    },
    async actualizar(id, cambios) {
      return ok(await sb.from("restricciones").update(cambios).eq("id", id).select().single());
    },
    async necesidades(f) {
      let q = sb.from("necesidades").select("actividad, descripcion, material, cantidad, fecha, zona_id");
      if (f.material) q = q.eq("material", f.material);
      if (f.actividades) q = q.in("actividad", f.actividades);
      return (ok(await q.order("fecha")) as Necesidad[]).map((n) => ({ ...n, cantidad: Number(n.cantidad) }));
    },
    async zonas() {
      return new Set((ok(await sb.from("zonas").select("id")) as { id: string }[]).map((z) => z.id));
    },
    async aprobacion(id) {
      if (!UUID.test(id)) return null;
      return ok(await sb.from("aprobaciones").select("id, caso_id, decision, propuesta").eq("id", id).maybeSingle());
    },
    async preguntar(p) {
      const previas = ok(
        await sb.from("preguntas").select("id").eq("agente", "restricciones").eq("texto", p.texto).is("respuesta", null),
      ) as unknown[];
      if (previas.length) return;
      ok(await sb.from("preguntas").insert({ agente: "restricciones", ...p }));
    },
    async evento(tipo, datos, casoId) {
      ok(await sb.from("eventos").insert({ tipo, datos, caso_id: casoId }));
    },
    async auditar(casoId, accion, datos, porque) {
      ok(await sb.from("auditoria").insert({ agente: "restricciones", caso_id: casoId, accion, datos, porque }));
    },
  };
}
