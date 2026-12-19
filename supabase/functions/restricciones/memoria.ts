// Restricciones · repositorio en memoria para pruebas (mismos datos que supabase/seed.sql).
import type { TipoEvento } from "../_shared/contrato.ts";
import type { Aprobacion, FilaRestriccion, Necesidad, NuevaPregunta, Repo } from "./repositorio.ts";

export interface Memoria extends Repo {
  filas: FilaRestriccion[];
  eventos: { tipo: TipoEvento; datos: Record<string, unknown>; casoId: string }[];
  preguntas: NuevaPregunta[];
  aprobaciones: Aprobacion[];
  auditoria: { accion: string; porque: string }[];
}

export const NECESIDADES_SEED: Necesidad[] = [
  { actividad: "4.3.1", descripcion: "Tabiquería y shafts piso 3", material: "plancha-yeso-carton-15mm", cantidad: 120, fecha: "2027-12-15", zona_id: "piso-3" },
  { actividad: "3.17", descripcion: "Obra gruesa piso 7 (ruta crítica, holgura 0)", material: "fierro-a630-12mm", cantidad: 3800, fecha: "2027-12-15", zona_id: "piso-7" },
];

export const ZONAS_SEED = ["acopio-a", "acopio-b", "bodega", "grua", "piso-2", "piso-3", "piso-7"];

export function repoMemoria(necesidades = NECESIDADES_SEED, zonas = ZONAS_SEED): Memoria {
  let n = 0;
  const m: Memoria = {
    filas: [],
    eventos: [],
    preguntas: [],
    aprobaciones: [],
    auditoria: [],
    restricciones(f = {}) {
      return Promise.resolve(m.filas.filter((r) =>
        (!f.ids || f.ids.includes(r.id)) &&
        (!f.actividades || f.actividades.includes(r.actividad ?? "")) &&
        (!f.abiertas || r.estado !== "liberada")
      ).map((r) => ({ ...r, evidencia: [...r.evidencia] })));
    },
    insertar(r) {
      const fila = { ...r, id: `r-${++n}`, evidencia: [...r.evidencia] };
      m.filas.push(fila);
      return Promise.resolve({ ...fila });
    },
    actualizar(id, cambios) {
      const fila = m.filas.find((r) => r.id === id);
      if (!fila) return Promise.reject(new Error(`No existe la restricción ${id}`));
      Object.assign(fila, cambios);
      return Promise.resolve({ ...fila, evidencia: [...fila.evidencia] });
    },
    necesidades(f) {
      return Promise.resolve(necesidades.filter((x) =>
        (!f.material || x.material === f.material) && (!f.actividades || f.actividades.includes(x.actividad))
      ));
    },
    zonas() {
      return Promise.resolve(new Set(zonas));
    },
    aprobacion(id) {
      return Promise.resolve(m.aprobaciones.find((a) => a.id === id) ?? null);
    },
    preguntar(p) {
      if (!m.preguntas.some((q) => q.texto === p.texto)) m.preguntas.push(p);
      return Promise.resolve();
    },
    evento(tipo, datos, casoId) {
      m.eventos.push({ tipo, datos, casoId });
      return Promise.resolve();
    },
    auditar(_casoId, accion, _datos, porque) {
      m.auditoria.push({ accion, porque });
      return Promise.resolve();
    },
  };
  return m;
}
