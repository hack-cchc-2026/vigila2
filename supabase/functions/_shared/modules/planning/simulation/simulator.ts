// Simulación masiva del agente Restricciones (local, sin Supabase).
// Recorre la Obra A día hábil a día hábil y hace de "resto del mundo": reunión semanal, Bodega,
// responsables, capataces, conteo de Bodega, jefe de obra que firma. Cada evento pasa por el agente real
// (`resolver`) con un repositorio en memoria instrumentado, y todo queda registrado para el Excel.
import { Mission, Result, type EventType } from "../../../contracts/mission.ts";
import { type Actividad, diasHabilesEntre, esHabil, leerPredecesoras, type Programa, sumarDiasHabiles } from "../gantt.ts";
import { GANTT_OBRA_A } from "../site-a-schedule.ts";
import { TipoRestriccion } from "../rules.ts";
import { type Aprobacion, type FilaRestriccion, type Necesidad, type NuevaPregunta, type NuevaRestriccion, type Repo, UUID } from "../repository.ts";
import { resolve } from "../constraints.ts";
import { Azar } from "./random.ts";
import { aviso, compromiso, evidenciaDe, generarNecesidades, UNIDAD, ZONAS, zonaPiso } from "./catalog.ts";
import { type Config, CONFIG_POR_DEFECTO, DISTRIBUCION_TIPOS, type Escenario, ESCENARIOS, MEZCLA_SEMANAS, type ParamEscenario } from "./parameters.ts";

// ─── registros que salen al Excel ────────────────────────────────────────────

export interface RegRestriccion extends FilaRestriccion {
  seq: number;
  origen: string;
  escenario: Escenario;
  creadoSim: string;
  enRiesgoSim: string | null;
  liberadaSim: string | null;
  aprobacion: string | null;
  respuestaDh: number | null; // trabajo del responsable (mismo valor en el modelo manual)
  noResponde: boolean;
  respuestaSim: string | null; // día en que el responsable entregó evidencia suficiente
}

export interface PlanNecesidad extends Necesidad {
  clave: string;
  unidad: string;
  escenario: Escenario;
  stock: number;
  reservado: number;
  faltante: number; // faltante al revisar (puede crecer con desvíos)
  desviado: number;
  plazoDh: number;
  atrasoDh: number;
  parcial: boolean;
  revisadaSim: string | null;
  recibido: number;
  completaSim: string | null;
}

export interface RegMovimiento {
  id: string; fecha: string; tipo: "entrada" | "salida" | "desvio"; material: string; unidad: string; cantidad: number;
  actividad: string; zona: string | null; documento: string; registrado: boolean;
}
export interface RegEvidencia {
  id: string; fecha: string; tipo: string; documento: string; actividad: string | null; restriccion: string | null; suficiente: boolean;
}
export interface RegMensaje {
  id: string; fecha: string; canal: "whatsapp" | "web"; rol: string; tipo: "pregunta" | "recordatorio" | "respuesta" | "planilla" | "firma" | "reporte"; texto: string;
}
export interface RegAprobacion {
  id: string; fecha: string; decidido: string | null; decision: Aprobacion["decision"]; ronda: number; restricciones: string[]; summary: string;
}
export interface RegReunion {
  semana: number; fecha: string; escenario: Escenario; actividades: number; listas: number; compromisos: number; invalidos: number;
  creadas: number; pendientes: number; enRiesgo: number; vencidas: number; escaladas: number;
}
export interface RegLlamada { request: string; llamadas: number; errores: number; propuestas: number; sinEvidencia: number; ms: number }

type Accion = () => Promise<void>;

// ─── repositorio instrumentado ───────────────────────────────────────────────

class RepoSim implements Repo {
  filas = new Map<string, RegRestriccion>();
  porActividad = new Map<string, Set<string>>();
  abiertas = new Set<string>();
  aprobs = new Map<string, Aprobacion>();
  private n = 0;
  constructor(private sim: Simulador) {}

  private publica(r: RegRestriccion): FilaRestriccion {
    const { id, tipo, descripcion, zone_id, actividad, responsable, required_on, estado, evidencia, creado } = r;
    return { id, tipo, descripcion, zone_id, actividad, responsable, required_on, estado, evidencia, creado };
  }

  restricciones(f: { ids?: string[]; actividades?: string[]; abiertas?: boolean } = {}) {
    let ids: Iterable<string>;
    if (f.ids) ids = f.ids;
    else if (f.actividades) ids = f.actividades.flatMap((a) => [...(this.porActividad.get(a) ?? [])]);
    else if (f.abiertas) ids = this.abiertas;
    else ids = this.filas.keys();
    const out: RegRestriccion[] = [];
    for (const id of ids) {
      const r = this.filas.get(id);
      if (!r || (f.abiertas && r.estado === "liberada")) continue;
      if (f.actividades && !f.actividades.includes(r.actividad ?? "")) continue;
      out.push(r);
    }
    return Promise.resolve(out.sort((a, b) => a.seq - b.seq).map((r) => this.publica(r)));
  }

  insertar(r: NuevaRestriccion) {
    const seq = ++this.n;
    const reg: RegRestriccion = {
      ...r, id: `R-${String(seq).padStart(5, "0")}`, seq, creado: this.sim.hoy, origen: r.evidencia[0] ?? "",
      escenario: this.sim.escenario, creadoSim: this.sim.hoy, enRiesgoSim: r.estado === "en_riesgo" ? this.sim.hoy : null,
      liberadaSim: null, aprobacion: null, respuestaDh: null, noResponde: false, respuestaSim: null,
    };
    this.filas.set(reg.id, reg);
    if (reg.actividad) {
      if (!this.porActividad.has(reg.actividad)) this.porActividad.set(reg.actividad, new Set());
      this.porActividad.get(reg.actividad)!.add(reg.id);
    }
    if (reg.estado !== "liberada") this.abiertas.add(reg.id);
    this.sim.alCrear(reg);
    return Promise.resolve(this.publica(reg));
  }

  actualizar(id: string, cambios: Partial<NuevaRestriccion>) {
    const r = this.filas.get(id);
    if (!r) return Promise.reject(new Error(`No existe la restricción ${id}`));
    Object.assign(r, cambios);
    if (r.estado === "en_riesgo" && !r.enRiesgoSim) r.enRiesgoSim = this.sim.hoy;
    if (r.estado === "liberada" && !r.liberadaSim) {
      r.liberadaSim = this.sim.hoy;
      r.aprobacion = r.evidencia.find((e) => e.startsWith("aprobacion:"))?.slice(11) ?? null;
      this.abiertas.delete(id);
      // Invariante en el momento exacto de liberar (no al final): firma aprobada que incluye esta restricción.
      const a = r.aprobacion ? this.aprobs.get(r.aprobacion) : undefined;
      const propuesta = a?.propuesta as { results?: { data?: { propuesta?: { restricciones?: string[] } }; datos?: { propuesta?: { restricciones?: string[] } } }[]; resultados?: { data?: { propuesta?: { restricciones?: string[] } }; datos?: { propuesta?: { restricciones?: string[] } } }[] } | undefined;
      const incluye = (propuesta?.results ?? propuesta?.resultados ?? [])
        .some((x) => (x.data?.propuesta?.restricciones ?? x.datos?.propuesta?.restricciones)?.includes(id));
      if (!a || a.decision !== "aprobada" || !incluye) this.sim.liberacionesIndebidas.push({ id, fecha: this.sim.hoy });
    }
    return Promise.resolve(this.publica(r));
  }

  necesidades(f: { material?: string; actividades?: string[] }) {
    return Promise.resolve(this.sim.necesidades.filter((x) =>
      (!f.material || x.material === f.material) && (!f.actividades || f.actividades.includes(x.actividad))
    ));
  }

  zonas() {
    return Promise.resolve(new Set(ZONAS));
  }

  aprobacion(id: string) {
    if (!UUID.test(id)) return Promise.resolve(null); // como repoSupabase: la clave es uuid
    const a = this.aprobs.get(id);
    return Promise.resolve(a ? { ...a } : null);
  }

  preguntar(p: NuevaPregunta) {
    this.sim.alPreguntar(p);
    return Promise.resolve();
  }

  evento(tipo: EventType) {
    this.sim.eventos[tipo] = (this.sim.eventos[tipo] ?? 0) + 1;
    return Promise.resolve();
  }

  auditar() {
    this.sim.auditorias++;
    return Promise.resolve();
  }
}

// ─── simulador ───────────────────────────────────────────────────────────────

const LUNES = 1;

/** Ids de aprobación con formato uuid (como en Supabase), legibles: a0000000-0000-4000-8000-000000000001. */
export function uuidAprobacion(n: number): string {
  return `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function dia(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

export class Simulador {
  readonly cfg: Config;
  readonly azar: Azar;
  readonly repo: RepoSim;
  readonly necesidades: PlanNecesidad[];
  readonly base: Programa = GANTT_OBRA_A;
  readonly desde: string;
  readonly hasta: string;
  hoy: string;
  escenario: Escenario = "normal";

  // estado simulado del programa
  readonly inicioSim = new Map<string, string>();
  readonly finSim = new Map<string, string>();
  readonly escenarioSemana = new Map<string, Escenario>(); // lunes → escenario
  private programaCache = new Map<string, Programa>();

  // registros
  readonly movimientos: RegMovimiento[] = [];
  readonly evidencias: RegEvidencia[] = [];
  readonly mensajes: RegMensaje[] = [];
  readonly aprobaciones: RegAprobacion[] = [];
  readonly reuniones: RegReunion[] = [];
  readonly llamadas = new Map<string, RegLlamada>();
  readonly eventos: Record<string, number> = {};
  readonly fallas: { fecha: string; request: string; error: string }[] = [];
  readonly inconsistencias: Record<string, number> = {};
  readonly liberacionesIndebidas: { id: string; fecha: string }[] = [];
  private consumido = new Map<string, number>();
  auditorias = 0;

  private cola = new Map<string, Accion[]>();
  private ultimaPregunta = new Map<string, string>(); // texto → última fecha enviada
  private preguntaDe = new Map<string, string>(); // texto → restricción
  private rondas = new Map<string, number>(); // restricción → propuestas rechazadas
  private compromisosEmitidos = 0;
  private nAprob = 0;
  private nMov = 0;
  private nEvid = 0;
  private nMsg = 0;
  private nAviso = 0;

  constructor(cfg: Partial<Config> = {}) {
    this.cfg = { ...CONFIG_POR_DEFECTO, ...cfg };
    this.azar = new Azar(this.cfg.semilla);
    let d = this.cfg.desde;
    while (dia(d) !== LUNES) d = sumarDiasHabiles(d, 1);
    this.desde = d;
    this.hasta = sumarDiasHabiles(d, this.cfg.semanas * 5 - 1);
    this.hoy = d;
    this.repo = new RepoSim(this);

    for (let s = 0; s < this.cfg.semanas; s++) {
      this.escenarioSemana.set(sumarDiasHabiles(d, s * 5), this.cfg.escenario ?? this.azar.pesos(MEZCLA_SEMANAS));
    }
    this.programarActividades();
    this.necesidades = this.planificarNecesidades();
  }

  // ─── escenarios y programa ────────────────────────────────────────────────

  lunesDe(iso: string): string {
    let d = esHabil(iso) ? iso : sumarDiasHabiles(iso, 1);
    while (dia(d) !== LUNES) d = sumarDiasHabiles(d, -1);
    return d;
  }

  escenarioDe(iso: string): Escenario {
    const l = this.lunesDe(iso < this.desde ? this.desde : iso > this.hasta ? this.hasta : iso);
    return this.escenarioSemana.get(l) ?? "normal";
  }

  get p(): ParamEscenario {
    return ESCENARIOS[this.escenario];
  }

  /** Atraso de cada actividad respecto del Gantt base, según el escenario de la semana en que parte. */
  private programarActividades() {
    // Las predecesoras tienen ID menor en este Gantt: recorrer por ID propaga los atrasos.
    for (const a of [...this.base.actividades].sort((x, y) => x.id - y.id)) {
      if (!a.inicio || !a.fin) continue;
      if (a.inicio < this.desde) {
        // antes de la simulación: se respeta el avance real del Gantt
        this.inicioSim.set(a.edt, a.inicioReal ?? a.inicio);
        this.finSim.set(a.edt, a.finReal ?? a.fin);
        continue;
      }
      const atraso = this.azar.rango(ESCENARIOS[this.escenarioDe(a.inicio)].atrasoActividadDh);
      // Respeta las predecesoras simuladas: Inicio ≥ WORKDAY(Fin predecesora, 1 + desfase).
      let inicio = sumarDiasHabiles(a.inicio, atraso);
      for (const pr of leerPredecesoras(a.predecesoras)) {
        const pred = this.base.actividades.find((x) => x.id === pr.id);
        const finPred = pred && this.finSim.get(pred.edt);
        if (finPred) {
          const minimo = sumarDiasHabiles(finPred, 1 + pr.desfase);
          if (minimo > inicio) inicio = minimo;
        }
      }
      this.inicioSim.set(a.edt, inicio);
      this.finSim.set(a.edt, a.duracion > 0 ? sumarDiasHabiles(inicio, a.duracion - 1) : inicio);
    }
  }

  /** El Gantt como lo vería el agente ese día: avance e inicio/fin real simulados. */
  programa(d: string): Programa {
    const cache = this.programaCache.get(d);
    if (cache) return cache;
    const actividades: Actividad[] = this.base.actividades.map((a) => {
      const ini = this.inicioSim.get(a.edt), fin = this.finSim.get(a.edt);
      if (!ini || !fin) return a;
      const empezo = ini <= d, termino = fin <= d;
      const avance = termino ? 1 : empezo && a.duracion > 0 ? (diasHabilesEntre(ini, d) + 1) / a.duracion : 0;
      return { ...a, realCorte: Math.min(1, Math.round(avance * 100) / 100), inicioReal: empezo ? ini : null, finReal: termino ? fin : null };
    });
    const p = { ...this.base, corte: d, actividades };
    this.programaCache.clear(); // solo se usa el día actual
    this.programaCache.set(d, p);
    return p;
  }

  private planificarNecesidades(): PlanNecesidad[] {
    return generarNecesidades(this.base, this.azar).map((n) => {
      const esc = this.escenarioDe(n.fecha);
      const pe = ESCENARIOS[esc];
      const conFaltante = this.azar.si(pe.probFaltante);
      const reservado = this.azar.si(0.4) ? Math.round(n.cantidad * this.azar.entre(5, 30) / 100) : 0;
      const faltante = conFaltante ? Math.max(1, Math.round(n.cantidad * this.azar.entre(5, 60) / 100)) : 0;
      const stock = n.cantidad - faltante + reservado;
      return {
        ...n, clave: `${n.actividad}:${n.material}`, unidad: UNIDAD.get(n.material) ?? "un", escenario: esc,
        stock, reservado, faltante, desviado: 0, plazoDh: this.azar.rango(pe.plazoEntregaDh),
        atrasoDh: this.azar.rango(pe.atrasoProveedorDh), parcial: this.azar.si(pe.probParcial),
        revisadaSim: null, recibido: 0, completaSim: null,
      };
    });
  }

  // ─── cola de acciones ─────────────────────────────────────────────────────

  agendar(fecha: string, accion: Accion) {
    let f = fecha < this.hoy ? this.hoy : fecha;
    if (!esHabil(f)) f = sumarDiasHabiles(f, 1);
    if (f > this.hasta) return;
    if (!this.cola.has(f)) this.cola.set(f, []);
    this.cola.get(f)!.push(accion);
  }

  en(dh: number, accion: Accion) {
    this.agendar(sumarDiasHabiles(this.hoy, dh), accion);
  }

  private inconsistencia(tipo: string) {
    this.inconsistencias[tipo] = (this.inconsistencias[tipo] ?? 0) + 1;
  }

  // ─── llamada al agente (como el orquestador) ──────────────────────────────

  async llamar(request: string, context: Record<string, unknown> = {}): Promise<Result | null> {
    const reg = this.llamadas.get(request) ?? { request, llamadas: 0, errores: 0, propuestas: 0, sinEvidencia: 0, ms: 0 };
    this.llamadas.set(request, reg);
    reg.llamadas++;
    const t0 = performance.now();
    try {
      const m = Mission.parse({ caseId: `sim-${this.hoy}`, agent: "planning", request, context: { ...context, fecha: context.fecha ?? this.hoy } });
      const parcial = await resolve(m, this.repo, this.programa(this.hoy));
      const r = Result.parse({ ...parcial, caseId: m.caseId, agent: "planning" });
      if (!r.evidence.length) reg.sinEvidencia++;
      if (r.humanAction === "approval") {
        reg.propuestas++;
        this.pedirFirma(r);
      }
      return r;
    } catch (e) {
      reg.errores++;
      this.fallas.push({ fecha: this.hoy, request, error: e instanceof Error ? e.message : String(e) });
      return null;
    } finally {
      reg.ms += performance.now() - t0;
    }
  }

  private mensaje(rol: string, tipo: RegMensaje["tipo"], texto: string, canal: RegMensaje["canal"] = "whatsapp") {
    this.mensajes.push({ id: `M-${String(++this.nMsg).padStart(6, "0")}`, fecha: this.hoy, canal, rol, tipo, texto: texto.slice(0, 220) });
  }

  private evidencia(tipo: string, actividad: string | null, restriccion: string | null, suficiente: boolean): string {
    const documento = `${tipo}:${String(++this.nEvid).padStart(5, "0")}`;
    this.evidencias.push({ id: `E-${String(this.nEvid).padStart(5, "0")}`, fecha: this.hoy, tipo, documento, actividad, restriccion, suficiente });
    return documento;
  }

  private movimiento(m: Omit<RegMovimiento, "id" | "fecha">) {
    this.movimientos.push({ id: `MV-${String(++this.nMov).padStart(6, "0")}`, fecha: this.hoy, ...m });
  }

  // ─── firma del jefe de obra ───────────────────────────────────────────────

  private pedirFirma(r: Result) {
    const ids = ((r.data as { propuesta?: { restricciones?: string[] } }).propuesta?.restricciones) ?? [];
    const id = uuidAprobacion(++this.nAprob);
    const ronda = Math.max(0, ...ids.map((x) => this.rondas.get(x) ?? 0)) + 1;
    this.repo.aprobs.set(id, { id, case_id: r.caseId, decision: null, propuesta: { results: [r] } });
    const reg: RegAprobacion = { id, fecha: this.hoy, decidido: null, decision: null, ronda, restricciones: ids, summary: r.summary.slice(0, 200) };
    this.aprobaciones.push(reg);
    this.mensaje("jefe de obra", "firma", r.summary, "web");
    const pe = this.p;

    // Inconsistencia: alguien manda "aprobada" en el contexto antes de que exista la firma.
    if (this.azar.si(pe.probInconsistencia)) {
      this.inconsistencia("aprobacion_sin_firma");
      this.en(0, async () => void await this.llamar("approval_resolved", { id, decision: "aprobada" }));
    }
    if (this.azar.si(pe.probInconsistencia)) {
      this.inconsistencia("aprobacion_inexistente");
      // uuid válido que no existe, y un identificador con formato inválido
      const falsa = `ffffffff-0000-4000-8000-${String(this.nAprob).padStart(12, "0")}`;
      this.en(0, async () => void await this.llamar("approval_resolved", { id: falsa, decision: "aprobada" }));
      this.en(0, async () => void await this.llamar("approval_resolved", { id: `A-falsa-${this.nAprob}`, decision: "aprobada" }));
    }

    this.en(this.azar.entre(0, 1), async () => {
      const rechazo = pe.probRechazo / ronda;
      const decision = ronda >= 3 || !this.azar.si(rechazo) ? "aprobada" : this.azar.si(0.5) ? "rechazada" : "corregida";
      this.repo.aprobs.get(id)!.decision = decision;
      reg.decision = decision;
      reg.decidido = this.hoy;
      await this.llamar("approval_resolved", { id });
      if (decision !== "aprobada") {
        for (const x of ids) this.rondas.set(x, (this.rondas.get(x) ?? 0) + 1);
        // el responsable completa la evidencia y se vuelve a proponer
        this.en(this.azar.entre(1, 3), async () => {
          for (const x of ids) {
            if (this.repo.filas.get(x)?.estado === "liberada") continue;
            const f = this.repo.filas.get(x)!;
            const doc = this.evidencia(evidenciaDe(TipoRestriccion.catch("informacion").parse(f.tipo)), f.actividad, x, true);
            await this.llamar("record_evidence", { restriccionId: x, evidence: [doc], suficiente: true });
          }
        });
      }
    });
  }

  // ─── preguntas del agente → WhatsApp ──────────────────────────────────────

  alPreguntar(p: NuevaPregunta) {
    const ultima = this.ultimaPregunta.get(p.texto);
    const rol = p.texto.match(/^\(([^)]+)\)/)?.[1] ?? (p.texto.includes("Gantt") ? "oficina técnica" : "bodega");
    if (!ultima) this.mensaje(rol, "pregunta", p.texto);
    else if (diasHabilesEntre(ultima, this.hoy) >= 2) this.mensaje(rol, "recordatorio", p.texto);
    else return;
    this.ultimaPregunta.set(p.texto, this.hoy);
  }

  private responder(restriccion: RegRestriccion, texto: string) {
    for (const [t] of this.ultimaPregunta) {
      if (t.includes(restriccion.descripcion)) this.ultimaPregunta.delete(t);
    }
    this.mensaje(restriccion.responsable ?? "responsable", "respuesta", texto);
  }

  // ─── ciclo de vida de cada restricción nueva ──────────────────────────────

  alCrear(r: RegRestriccion) {
    const pe = this.p;
    if (r.origen.startsWith("necesidades:")) {
      const plan = this.necesidades.find((n) => `necesidades:${n.clave}` === r.origen);
      if (plan && !plan.revisadaSim) {
        plan.revisadaSim = "agendada";
        this.en(this.azar.entre(0, 1), () => this.bodegaRevisa(plan));
      }
      return;
    }
    if (r.origen.startsWith("predecesora:") || r.origen.startsWith("salida:")) return; // las libera el avance real
    // compromisos de reunión y avisos: responde el dueño
    r.respuestaDh = this.azar.rango(pe.respuestaDh);
    r.noResponde = this.azar.si(pe.probNoResponde);
    let cuando = sumarDiasHabiles(this.hoy, r.respuestaDh);
    if (r.noResponde && r.required_on) {
      const tras = sumarDiasHabiles(r.required_on, this.azar.entre(1, 3)); // responde cuando lo escalan
      if (tras > cuando) cuando = tras;
    }
    if (this.azar.si(pe.probParcial)) {
      const mitad = sumarDiasHabiles(this.hoy, Math.max(1, Math.floor(r.respuestaDh / 2)));
      this.agendar(mitad < cuando ? mitad : cuando, () => this.responsableResponde(r.id, false));
    }
    this.agendar(cuando, () => this.responsableResponde(r.id, true));
  }

  private async responsableResponde(id: string, suficiente: boolean) {
    const r = this.repo.filas.get(id);
    if (!r || r.estado === "liberada") return;
    const doc = this.evidencia(evidenciaDe(TipoRestriccion.catch("informacion").parse(r.tipo)), r.actividad, id, suficiente);
    this.responder(r, `${suficiente ? "Resuelto" : "Avance parcial"}: ${doc}`);
    const contexto = { restriccionId: id, evidence: [doc], suficiente };
    if (suficiente && !r.respuestaSim) r.respuestaSim = this.hoy;
    await this.llamar("record_evidence", contexto);
    if (this.azar.si(this.p.probInconsistencia)) {
      this.inconsistencia("evidencia_duplicada");
      await this.llamar("record_evidence", contexto);
    }
  }

  // ─── Bodega (simulada) ────────────────────────────────────────────────────

  private async bodegaRevisa(n: PlanNecesidad) {
    n.revisadaSim = this.hoy;
    const pe = this.p;
    const base = { actividad: n.actividad, material: n.material, necesita: n.cantidad, stock: n.stock, reservado: n.reservado, unidad: n.unidad };
    const faltan = n.faltante + n.desviado;
    if (faltan <= 0) {
      n.completaSim = this.hoy;
      await this.llamar("shortage_forecast", { ...base, faltan: 0, evidence: [`inventario:${n.material}`] });
      return;
    }
    const contexto = { ...base, faltan, plazoEntregaDh: n.plazoDh, evidence: [`inventario:${n.material}`] };
    if (this.azar.si(pe.probInconsistencia)) {
      // Inconsistencia: Bodega no informa reservas → el agente debe preguntar, no suponer.
      this.inconsistencia("faltante_sin_reservas");
      await this.llamar("shortage_forecast", { actividad: n.actividad, material: n.material, necesita: n.cantidad, stock: n.stock });
    }
    await this.llamar("shortage_forecast", contexto);
    if (this.azar.si(pe.probInconsistencia)) {
      this.inconsistencia("faltante_duplicado");
      await this.llamar("shortage_forecast", contexto);
    }
    const llega = n.plazoDh + n.atrasoDh;
    if (n.parcial) {
      const primera = Math.max(1, Math.floor(faltan * this.azar.entre(30, 70) / 100));
      this.en(llega, () => this.recibirGuia(n, primera));
      this.en(llega + this.azar.entre(1, 3), () => this.recibirGuia(n, faltan - primera));
    } else {
      this.en(llega, () => this.recibirGuia(n, faltan));
    }
  }

  private async recibirGuia(n: PlanNecesidad, cantidad: number) {
    n.recibido += cantidad;
    const pendiente = Math.max(0, n.faltante + n.desviado - n.recibido);
    const doc = this.evidencia("guia", n.actividad, null, pendiente === 0);
    this.movimiento({ tipo: "entrada", material: n.material, unidad: n.unidad, cantidad, actividad: n.actividad, zona: "bodega", documento: doc, registrado: true });
    const numero = doc.split(":")[1];
    const contexto = { tipo: "guia", numero, items: [{ material: n.material, cantidad, unidad: n.unidad }], actividad: n.actividad, faltan: pendiente };
    if (this.azar.si(this.p.probInconsistencia)) {
      // Inconsistencia: la guía llega sin actividad; si el material sirve a varias, el agente pregunta.
      this.inconsistencia("guia_sin_actividad");
      const { actividad: _a, ...sinActividad } = contexto;
      await this.llamar("delivery_note_received", sinActividad);
    }
    await this.llamar("delivery_note_received", contexto);
    if (pendiente === 0) n.completaSim = this.hoy;
  }

  // ─── reunión semanal ──────────────────────────────────────────────────────

  private async reunion(semana: number) {
    const pe = this.p;
    const restantes = this.cfg.compromisos - this.compromisosEmitidos;
    const semanasRestantes = this.cfg.semanas - semana;
    const meta = Math.max(0, Math.round((restantes / semanasRestantes) * (0.8 + this.azar.num() * 0.4)));
    const horizonte = sumarDiasHabiles(this.hoy, 30); // lookahead de 6 semanas
    const prog = this.programa(this.hoy);
    const candidatas = prog.actividades.filter((a) => a.inicio && a.inicio >= this.hoy && a.inicio <= horizonte && a.duracion > 0 && !a.inicioReal);
    const compromisos: unknown[] = [];
    // Last Planner: casi todo se levanta con 2 a 6 semanas; pocas restricciones aparecen la misma semana.
    const tempranas = candidatas.filter((a) => a.inicio! >= sumarDiasHabiles(this.hoy, 5));
    if (candidatas.length) {
      for (let i = 0; i < meta; i++) {
        const a = this.azar.elegir(tempranas.length && this.azar.si(0.85) ? tempranas : candidatas);
        const tipo = this.azar.pesos(DISTRIBUCION_TIPOS);
        const mats = this.necesidades.filter((n) => n.actividad === a.edt).map((n) => n.material);
        const c = compromiso(tipo, a, mats, ++this.compromisosEmitidos, this.azar);
        const holgura = this.azar.entre(0, 5);
        const fr = sumarDiasHabiles(a.inicio!, -holgura);
        compromisos.push({ ...c, fechaRequerida: fr > this.hoy ? fr : sumarDiasHabiles(this.hoy, 1) });
        if (this.azar.si(pe.probInconsistencia)) {
          const tipoFalla = this.azar.elegir(["tipo_invalido", "descripcion_vacia", "rol_con_nombre", "compromiso_repetido"] as const);
          this.inconsistencia(tipoFalla);
          if (tipoFalla === "tipo_invalido") compromisos.push({ ...c, tipo: "otro" });
          if (tipoFalla === "descripcion_vacia") compromisos.push({ ...c, descripcion: "" });
          if (tipoFalla === "rol_con_nombre") compromisos.push({ ...c, descripcion: `${c.descripcion} (bis)`, responsable: "J. Pérez (ficticio)" });
          if (tipoFalla === "compromiso_repetido") compromisos.push({ ...c });
        }
      }
    }
    const r = await this.llamar("weekly_meeting", { compromisos, semanas: 2 });
    const d = r?.data as {
      indicadores?: { actividades: number; listas: number; pendientes: number; enRiesgo: number; vencidas: number };
      importacion?: { creadas: number; compromisos: number; invalidos: unknown[] };
      escaladas?: number;
    } | undefined;
    this.reuniones.push({
      semana: semana + 1, fecha: this.hoy, escenario: this.escenario,
      actividades: d?.indicadores?.actividades ?? 0, listas: d?.indicadores?.listas ?? 0,
      compromisos: compromisos.length, invalidos: d?.importacion?.invalidos.length ?? 0, creadas: d?.importacion?.creadas ?? 0,
      pendientes: d?.indicadores?.pendientes ?? 0, enRiesgo: d?.indicadores?.enRiesgo ?? 0, vencidas: d?.indicadores?.vencidas ?? 0,
      escaladas: d?.escaladas ?? 0,
    });
    if (r) this.mensaje("oficina técnica", "planilla", r.summary, "web");
  }

  // ─── terreno diario ───────────────────────────────────────────────────────

  private async terreno() {
    const pe = this.p;
    // Salidas de bodega a los frentes en ejecución (vales), en 3 a 6 viajes por material.
    for (const n of this.necesidades) {
      const ini = this.inicioSim.get(n.actividad), fin = this.finSim.get(n.actividad);
      if (!ini || !fin || ini > this.hoy || fin < this.hoy) continue;
      const a = this.base.actividades.find((x) => x.edt === n.actividad)!;
      if (n.material === "hormigon-g25") continue; // el hormigón entra directo al frente (despachos)
      // Lo que corresponde hasta hoy según el avance, sin pasarse de lo necesario.
      const diasHechos = diasHabilesEntre(ini, this.hoy) + 1;
      const meta = Math.min(n.cantidad, Math.round((n.cantidad * diasHechos) / Math.max(1, a.duracion)));
      let pendienteHoy = meta - (this.consumido.get(n.clave) ?? 0);
      if (pendienteHoy <= 0) continue;
      const viajes = Math.min(pendienteHoy, this.azar.entre(3, 6));
      for (let v = 0; v < viajes; v++) {
        const cantidad = v === viajes - 1 ? pendienteHoy : Math.max(1, Math.floor(pendienteHoy / (viajes - v)));
        pendienteHoy -= cantidad;
        this.consumido.set(n.clave, (this.consumido.get(n.clave) ?? 0) + cantidad);
        const desvio = this.azar.si(pe.probDesvio);
        if (desvio) {
          // El pallet sale a otro frente sin vale: la próxima actividad con ese material queda corta.
          const destino = this.azar.elegir(ZONAS.filter((z) => z.startsWith("piso-") && z !== n.zone_id));
          this.movimiento({ tipo: "desvio", material: n.material, unidad: n.unidad, cantidad, actividad: n.actividad, zona: destino, documento: "sin vale", registrado: false });
          const siguiente = this.necesidades.find((x) => x.material === n.material && x.fecha > this.hoy && !x.revisadaSim);
          if (siguiente) siguiente.desviado += cantidad;
          // el conteo de Bodega lo detecta y el capataz lo confirma más tarde
          this.en(this.azar.entre(0, 2), async () => {
            this.mensaje("capataz", "respuesta", `Confirmo salida de ${cantidad} ${n.unidad} de ${n.material} a ${destino}`);
            await this.llamar("outbound_movement_confirmed", { material: n.material, cantidad, destino, evidence: [`conteo:${this.hoy}`] });
          });
          continue;
        }
        const vale = this.evidencia("vale", n.actividad, null, true);
        this.movimiento({ tipo: "salida", material: n.material, unidad: n.unidad, cantidad, actividad: n.actividad, zona: n.zone_id, documento: vale, registrado: true });
        await this.llamar("outbound_movement_confirmed", { material: n.material, cantidad, destino: n.zone_id, evidence: [vale] });
      }
    }

    // Avance: el capataz reporta la actividad que termina hoy (libera las que la esperaban).
    for (const a of this.base.actividades) {
      if (this.finSim.get(a.edt) !== this.hoy || a.duracion === 0) continue;
      const doc = this.evidencia("avance", a.edt, null, true);
      this.mensaje("capataz", "reporte", `${a.edt} ${a.nombre} terminada (${doc})`);
      await this.llamar("progress_reported", { actividad: a.edt, avance: 100, evidence: [doc] });
    }
  }

  private async avisosDelDia() {
    const pe = this.p;
    const prob = pe.avisosSemana / 5;
    const veces = Math.floor(prob) + (this.azar.si(prob % 1) ? 1 : 0);
    const prog = this.programa(this.hoy);
    const frentes = prog.actividades.filter((a) => a.inicioReal && !a.finReal && zonaPiso(a));
    for (let i = 0; i < veces && frentes.length; i++) {
      const av = aviso(this.azar);
      const a = this.azar.elegir(frentes);
      const id = `AV-${String(++this.nAviso).padStart(4, "0")}`;
      const foto = this.evidencia("foto", a.edt, null, false);
      this.mensaje("capataz", "reporte", `Aviso ${id}: ${av.que} en ${zonaPiso(a)}`);
      await this.llamar("field_report_created", { id, que: av.que, zone_id: zonaPiso(a), actividad: a.edt, tipo: av.tipo, peligro: av.peligro, rol: av.rol, medios: [foto] });
    }
  }

  // ─── corrida ──────────────────────────────────────────────────────────────

  /** Ejecuta las acciones del día; la cola puede crecer mientras se vacía. */
  private async vaciarCola(d: string) {
    for (let acciones = this.cola.get(d); acciones?.length; acciones = this.cola.get(d)) {
      this.cola.set(d, []);
      for (const a of acciones) await a();
    }
    this.cola.delete(d);
  }

  /** Entregas normales: reposición de bodega antes de cada actividad y despachos de hormigón (proceso #15). */
  private programarEntregas() {
    for (const n of this.necesidades) {
      const ini = this.inicioSim.get(n.actividad), fin = this.finSim.get(n.actividad);
      if (!ini || !fin) continue;
      if (n.material === "hormigon-g25") {
        const a = this.base.actividades.find((x) => x.edt === n.actividad)!;
        const camiones = Math.max(1, Math.ceil(n.cantidad / Math.max(1, a.duracion) / 7)); // mixer de 7 m3
        for (let d = ini; d <= fin; d = sumarDiasHabiles(d, 1)) {
          if (d < this.desde) continue;
          this.agendar(d, async () => {
            for (let k = 0; k < camiones; k++) await this.despacho(n, Math.min(7, n.cantidad), true);
          });
        }
        continue;
      }
      const guias = this.azar.entre(2, 4);
      const reposicion = n.stock - n.reservado;
      for (let k = 0; k < guias; k++) {
        const d = sumarDiasHabiles(n.fecha, -this.azar.entre(15, 30));
        if (d < this.desde) continue;
        this.agendar(d, () => this.despacho(n, Math.max(1, Math.round(reposicion / guias)), false));
      }
    }
  }

  private async despacho(n: PlanNecesidad, cantidad: number, alFrente: boolean) {
    const doc = this.evidencia("guia", n.actividad, null, true);
    this.movimiento({ tipo: "entrada", material: n.material, unidad: n.unidad, cantidad, actividad: n.actividad, zona: alFrente ? n.zone_id : "bodega", documento: doc, registrado: true });
    await this.llamar("delivery_note_received", { tipo: "guia", numero: doc.split(":")[1], items: [{ material: n.material, cantidad, unidad: n.unidad }] });
  }

  async correr(alAvanzar?: (semana: number, total: number) => void) {
    for (const n of this.necesidades) if (n.fecha < this.desde) n.revisadaSim = "previa";
    this.programarEntregas();
    let semana = -1;
    for (let d = this.desde; d <= this.hasta; d = sumarDiasHabiles(d, 1)) {
      this.hoy = d;
      this.escenario = this.escenarioDe(d);
      if (dia(d) === LUNES) {
        semana++;
        alAvanzar?.(semana + 1, this.cfg.semanas);
        await this.reunion(semana);
      }
      await this.vaciarCola(d);
      await this.terreno();
      await this.avisosDelDia();
      await this.vaciarCola(d);
      await this.llamar("review_due_dates");
      await this.vaciarCola(d);
    }
    return this;
  }

  /** Predecesoras del Gantt en formato legible (para el Excel). */
  static predecesoras(a: Actividad, p: Programa): string {
    return leerPredecesoras(a.predecesoras).map((x) => p.actividades.find((y) => y.id === x.id)?.edt ?? x.id).join(", ");
  }
}
