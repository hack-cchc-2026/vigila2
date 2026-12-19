// Restricciones · lógica del agente. index.ts la sirve con el repositorio de Supabase;
// restricciones_test.ts la prueba con el repositorio en memoria.
//
// Pedidos (Mission.pedido):
//   reunion_semanal | importar_lookahead → lee el Gantt (2 semanas), crea restricciones, escala vencidas, arma la planilla
//   listar_en_riesgo                     → solo lee: planilla de la próxima reunión
//   revisar_vencimientos                 → escala las vencidas (para un cron diario)
//   faltante_previsto                    → restricción de material con fecha requerida e impacto en el programa
//   salida_confirmada                    → anota la salida en las restricciones de ese material
//   aviso_creado                         → convierte un aviso de terreno en restricción
//   registrar_evidencia | guia_recibida | vale_registrado | documento_escaneado | avance_reportado
//                                        → agrega evidencia; si basta, propone liberar (firma una persona)
//   liberar_restriccion | aprobacion_resuelta → libera solo con una aprobación firmada
//
// Límite: registra, recuerda e insiste. Liberar una restricción no autoriza iniciar la faena.
import { z } from "npm:zod@3";
import type { Mission, Result } from "../../contracts/mission.ts";
import {
  type Actividad,
  buscarActividad,
  diasHabilesEntre,
  esHabil,
  finVentana,
  predecesorasPendientes,
  type Programa,
  sumarDiasHabiles,
  ventana,
  zonaDeActividad,
} from "./gantt.ts";
import { GANTT_OBRA_A } from "./site-a-schedule.ts";
import {
  compararPrioridad,
  rolValido,
  type Estado,
  evaluarEstado,
  fechaRequerida,
  impacto,
  prioridad,
  RESPONSABLE,
  slug,
  TipoRestriccion,
  vencida,
} from "./rules.ts";
import type { FilaRestriccion, Necesidad, Repo } from "./repository.ts";

export type Salida = Omit<Result, "caseId" | "agent">;

interface Ctx {
  m: Mission;
  repo: Repo;
  p: Programa;
  hoy: string;
  zonas: Set<string>;
}

/** Prefijos que indican de dónde nace la restricción; no cuentan como evidencia para liberarla. */
const ORIGENES = ["gantt:", "necesidades:", "predecesora:", "aviso:", "reunion:", "salida:", "restricciones:", "propuesta:"];

/** Marca de propuesta pendiente de firma; vence a los DIAS_PROPUESTA días hábiles por si nadie creó la aprobación. */
const PROPUESTA = "propuesta:";
const DIAS_PROPUESTA = 3;

export function evidenciaExterna(evidence: string[]): string[] {
  return evidence.filter((e) => !ORIGENES.some((o) => e.startsWith(o)));
}

const NO_AUTORIZA_FAENA = "Liberar la restricción no autoriza iniciar la faena: siguen las aprobaciones habituales de la obra.";

// ─── utilidades ──────────────────────────────────────────────────────────────

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function fmt(iso: string | null): string {
  if (!iso) return "sin fecha";
  const [a, m, d] = iso.split("-");
  return `${Number(d)}-${MESES[Number(m) - 1]}-${a}`;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** Entero acotado; fuera de rango se descarta (null). */
function entero(v: unknown, min: number, max: number): number | null {
  const n = num(v);
  return n !== null && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Fecha ISO real (AAAA-MM-DD) o null. */
export function fechaValida(v: unknown): string | null {
  const s = str(v);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s) ? s : null;
}

function lista(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : [];
}

function evidenceOf(ctx: Record<string, unknown>): string[] {
  return unir(lista(ctx.evidence), lista(ctx.evidencia));
}

function unir(...listas: string[][]): string[] {
  return [...new Set(listas.flat())];
}

function etiqueta(a: Actividad | undefined, edt: string | null): string {
  return a ? `${a.edt} ${a.nombre}` : edt ?? "sin actividad";
}

// ─── registrar (crear_restriccion) ───────────────────────────────────────────

interface Propuesta {
  tipo: TipoRestriccion;
  actividad: string | null;
  origen: string; // clave para no duplicar: va primero en `evidencia`
  descripcion: string;
  fecha: string | null;
  zone_id: string | null;
  responsable?: string | null;
  evidencia?: string[];
  problema: boolean; // hay un impedimento conocido (faltante, predecesora sin terminar, peligro)
  fijarFecha?: boolean; // en modo "anotar", también corrige la fecha requerida (sale del Gantt, no de una persona)
}

/**
 * Crea la restricción o actualiza la que ya existe (misma actividad, tipo y origen).
 * modo "anotar": si ya existe, solo suma evidencia y no toca estado ni descripción.
 */
async function registrar(c: Ctx, r: Propuesta, modo: "actualizar" | "anotar" = "actualizar") {
  const iguales = (await c.repo.restricciones(r.actividad ? { actividades: [r.actividad] } : {}))
    .filter((x) => x.tipo === r.tipo && x.actividad === r.actividad && x.evidencia.includes(r.origen));
  const abierta = iguales.find((x) => x.estado !== "liberada");
  // "anotar" (lookahead, salidas) no reabre lo que una persona ya liberó; "actualizar" (faltante nuevo) sí crea otra.
  const previa = modo === "anotar" ? abierta ?? iguales[iguales.length - 1] : abierta;
  const evidencia = unir(previa?.evidencia ?? [r.origen], [r.origen], r.evidencia ?? []);

  if (previa && modo === "anotar") {
    if (previa.estado === "liberada") return { fila: previa, nueva: false, aRiesgo: false };
    const cambios: Partial<FilaRestriccion> = {};
    if (evidencia.length !== previa.evidencia.length) cambios.evidencia = evidencia;
    let aRiesgo = false;
    if (r.fijarFecha && r.fecha !== previa.required_on) {
      cambios.required_on = r.fecha;
      cambios.estado = evaluarEstado({ actual: previa.estado, fecha: r.fecha, hoy: c.hoy, problema: r.problema });
      aRiesgo = cambios.estado === "en_riesgo" && previa.estado !== "en_riesgo";
    }
    if (!Object.keys(cambios).length) return { fila: previa, nueva: false, aRiesgo: false };
    const fila = await c.repo.actualizar(previa.id, cambios);
    if (aRiesgo) {
      await c.repo.evento("constraint_at_risk", { restriccionId: fila.id, actividad: fila.actividad, tipo: fila.tipo, estado: fila.estado, required_on: fila.required_on }, c.m.caseId);
    }
    return { fila, nueva: false, aRiesgo };
  }

  const estado = evaluarEstado({ actual: previa?.estado, fecha: r.fecha, hoy: c.hoy, problema: r.problema });
  const datos = {
    tipo: r.tipo,
    descripcion: r.descripcion,
    zone_id: r.zone_id,
    actividad: r.actividad,
    responsable: rolValido(r.responsable) ?? RESPONSABLE[r.tipo],
    required_on: r.fecha,
    estado,
    evidencia,
  };
  const fila = previa ? await c.repo.actualizar(previa.id, datos) : await c.repo.insertar(datos);
  const aRiesgo = estado === "en_riesgo" && previa?.estado !== "en_riesgo";
  const evento = { restriccionId: fila.id, actividad: fila.actividad, tipo: fila.tipo, estado, required_on: fila.required_on };
  if (!previa) await c.repo.evento("constraint_created", evento, c.m.caseId);
  if (aRiesgo) await c.repo.evento("constraint_at_risk", evento, c.m.caseId);
  await c.repo.auditar(c.m.caseId, previa ? "actualizar_restriccion" : "crear_restriccion", evento, r.descripcion);
  return { fila, nueva: !previa, aRiesgo };
}

// ─── proponer liberación (liberar_restriccion, firma una persona) ───────────

function propuestaPendiente(f: FilaRestriccion, hoy: string): boolean {
  return f.evidencia.some((e) => e.startsWith(PROPUESTA) && diasHabilesEntre(e.slice(PROPUESTA.length), hoy) < DIAS_PROPUESTA);
}

async function proponerLiberacion(c: Ctx, todas: FilaRestriccion[], motivo: string, evidence: string[]): Promise<Salida> {
  // Idempotente: no se pide otra firma para lo que ya espera una.
  const yaPropuestas = todas.filter((f) => propuestaPendiente(f, c.hoy));
  const filas = todas.filter((f) => !propuestaPendiente(f, c.hoy));
  if (!filas.length) {
    return {
      summary: `Ya hay una propuesta de liberación esperando la firma: ${yaPropuestas.map((f) => f.descripcion).join(" · ")}.`,
      data: { pendientes: yaPropuestas.map((f) => f.id) },
      evidence: yaPropuestas.map((f) => `restricciones:${f.id}`),
      humanAction: "none",
    };
  }
  // La propuesta lleva la evidencia documental de cada restricción, no solo referencias internas.
  const respaldo = unir(evidenciaExterna(evidence), ...filas.map((f) => evidenciaExterna(f.evidencia)));
  if (!respaldo.length) {
    for (const f of filas) await pedirEvidencia(c, f);
    return {
      summary: `No propongo liberar sin evidencia documental: pedí evidencia para ${filas.map((f) => f.descripcion).join(" · ")}.`,
      data: { sinEvidencia: filas.map((f) => f.id) },
      evidence: filas.map((f) => `restricciones:${f.id}`),
      humanAction: "none",
    };
  }
  const ids = filas.map((f) => f.id);
  for (const f of filas) {
    const sinMarca = f.evidencia.filter((e) => !e.startsWith(PROPUESTA));
    Object.assign(f, await c.repo.actualizar(f.id, { evidencia: [...sinMarca, `${PROPUESTA}${c.hoy}`] }));
  }
  const evid = unir(respaldo, evidence);
  await c.repo.auditar(c.m.caseId, "proponer_liberacion", { restricciones: ids }, motivo);
  return {
    summary: `Propongo liberar ${filas.length === 1 ? "la restricción" : `${filas.length} restricciones`}: ${
      filas.map((f) => f.descripcion).join(" · ")
    }. ${motivo} Necesita la firma del jefe de obra. ${NO_AUTORIZA_FAENA}`,
    data: {
      propuesta: { accion: "release_constraint", restricciones: ids, nota: NO_AUTORIZA_FAENA },
      restricciones: filas,
    },
    evidence: unir(evid, ids.map((id) => `restricciones:${id}`)),
    humanAction: "approval",
  };
}

// ─── faltante_previsto ───────────────────────────────────────────────────────

function elegirNecesidad(necs: Necesidad[], hoy: string): Necesidad | undefined {
  const futuras = necs.filter((n) => n.fecha >= hoy);
  return futuras[0] ?? necs[necs.length - 1];
}

async function faltante(c: Ctx): Promise<Salida> {
  const ctx = c.m.context;
  const material = str(ctx.material);
  let edt = str(ctx.actividad);
  if (!material && !edt) {
    return { summary: "Faltante sin material ni actividad: no puedo registrar la restricción.", data: {}, evidence: [], humanAction: "none" };
  }

  const necs = (await c.repo.necesidades(edt ? { actividades: [edt] } : { material: material! }))
    .filter((n) => !material || n.material === material);
  const nec = elegirNecesidad(necs, c.hoy);
  edt ??= nec?.actividad ?? null;
  const act = edt ? buscarActividad(c.p, edt) : undefined;
  const inicio = act?.inicio ?? nec?.fecha ?? null;

  if (!edt || !inicio) {
    const opciones = ventana(c.p, c.hoy).slice(0, 3).map((a) => `${a.edt} ${a.nombre}`).concat("Otra");
    await c.repo.preguntar({
      zone_id: null,
      texto: `¿Para qué actividad del Gantt es el faltante de ${material}?`,
      opciones,
      case_id: c.m.caseId,
    });
    return {
      summary: `No sé a qué actividad corresponde el faltante de ${material}: pregunté a la oficina técnica.`,
      data: { material, pregunta: true },
      evidence: [],
      humanAction: "none",
    };
  }

  const stock = num(ctx.stock), reservado = num(ctx.reservado), necesita = num(ctx.necesita);
  const faltan = num(ctx.faltan) ??
    (stock !== null && necesita !== null && reservado !== null ? necesita - (stock - reservado) : null);
  const mat = material ?? nec?.material ?? "material";
  const zona = act ? zonaDeActividad(act, c.zonas) : (nec?.zone_id ?? null);

  if (faltan === null) {
    await c.repo.preguntar({
      zone_id: zona,
      texto: `¿Cuántas unidades de ${mat} faltan para ${etiqueta(act, edt)}?`,
      opciones: ["Ninguna, está cubierto", "Menos de la mitad", "La mitad o más", "No sé"],
      case_id: c.m.caseId,
    });
    return {
      summary: `Bodega no indicó cuánto falta de ${mat} para ${edt}: pregunté antes de registrar.`,
      data: { material: mat, actividad: edt, pregunta: true },
      evidence: [`gantt:${edt}`],
      humanAction: "none",
    };
  }

  const origen = `necesidades:${edt}:${mat}`;
  if (faltan <= 0) {
    const abiertas = await c.repo.restricciones({ abiertas: true, actividades: [edt] });
    const filas = abiertas.filter((f) => f.tipo === "material" && f.evidencia.includes(origen));
    if (!filas.length) {
      return {
        summary: `${etiqueta(act, edt)}: ${mat} cubierto según Bodega; no hay restricción abierta.`,
        data: { material: mat, actividad: edt, faltan },
        evidence: [`gantt:${edt}`, `necesidades:${edt}`],
        humanAction: "none",
      };
    }
    const evidencia = unir([`bodega:${mat}:faltan-0`], evidenceOf(ctx));
    for (const f of filas) await c.repo.actualizar(f.id, { evidencia: unir(f.evidencia, evidencia) });
    return proponerLiberacion(c, filas, `Bodega confirma que ${mat} está cubierto.`, [`gantt:${edt}`, ...evidencia]);
  }

  const plazo = entero(ctx.plazoEntregaDh ?? ctx.plazoEntregaDias ?? ctx.plazo_entrega_dh, 0, 120);
  const fr = fechaRequerida(inicio, plazo);
  const habilHoy = esHabil(c.hoy) ? c.hoy : sumarDiasHabiles(c.hoy, 1);
  const llegada = plazo !== null ? sumarDiasHabiles(habilHoy, plazo) : null;
  const atraso = llegada ? Math.max(0, diasHabilesEntre(inicio, llegada)) : null;
  const imp = act ? impacto(act, atraso) : null;
  const unidad = str(ctx.unidad);
  const descripcion = `Faltan ${faltan}${unidad ? ` ${unidad}` : ""} de ${mat} para ${etiqueta(act, edt)}`;

  const { fila } = await registrar(c, {
    tipo: "material",
    actividad: edt,
    origen,
    descripcion,
    fecha: fr.fecha,
    zone_id: zona,
    evidencia: unir([`gantt:${edt}`], evidenceOf(ctx)),
    problema: true,
  });

  if (plazo === null) {
    await c.repo.preguntar({
      zone_id: zona,
      texto: `¿En cuántos días hábiles puede llegar ${mat} (faltan ${faltan}) para ${etiqueta(act, edt)}?`,
      opciones: ["1 día hábil", "2 a 3 días hábiles", "1 semana o más", "No sé"],
      case_id: c.m.caseId,
    });
  }

  const alternativas = [`Pedido en borrador de ${faltan}${unidad ? ` ${unidad}` : ""} de ${mat}: lo prepara Bodega y lo firma el jefe de obra.`];
  if (act && !act.critica && act.holgura > 0) {
    alternativas.push(`Reprogramar ${act.edt} dentro de su holgura (${act.holgura} dh) sin mover el término de la obra.`);
  }
  if (act?.critica) alternativas.push(`${act.edt} no tiene holgura: priorizar la entrega o mover material de una actividad con holgura.`);

  const estadoTxt = fila.estado === "en_riesgo" ? "Restricción en riesgo" : "Restricción abierta";
  return {
    summary: `${estadoTxt} · ${descripcion}, requerido el ${fmt(fr.fecha)}.${imp ? ` ${imp.texto}` : ""}${
      plazo === null ? " Pregunté el plazo de entrega." : ""
    }`,
    data: {
      restriccion: fila,
      actividad: act ? { edt: act.edt, nombre: act.nombre, inicio: act.inicio, fin: act.fin, holgura: act.holgura, critica: act.critica } : { edt, inicio },
      material: mat,
      faltan,
      plazoEntregaDh: plazo,
      fechaRequerida: fr.fecha,
      supuesto: fr.supuesto,
      llegadaEstimada: llegada,
      impacto: imp,
      alternativas,
    },
    evidence: unir([`gantt:${edt}`, `necesidades:${edt}`, `restricciones:${fila.id}`], evidenceOf(ctx)),
    humanAction: "none",
  };
}

// ─── salida_confirmada ───────────────────────────────────────────────────────

async function salida(c: Ctx): Promise<Salida> {
  const ctx = c.m.context;
  const material = str(ctx.material);
  if (!material) return { summary: "Salida confirmada sin material: nada que revisar en restricciones.", data: {}, evidence: [], humanAction: "none" };
  const hasta = finVentana(c.hoy, 2);
  const necs = (await c.repo.necesidades({ material })).filter((n) => n.fecha >= c.hoy && n.fecha <= hasta);
  const cantidad = num(ctx.cantidad);
  const destino = str(ctx.destino) ?? str(ctx.zone_id);
  const nota = `salida:${material}:${cantidad ?? "sin-cantidad"}${destino ? `:${destino}` : ""}`;
  const filas: FilaRestriccion[] = [];
  for (const n of necs) {
    const act = buscarActividad(c.p, n.actividad);
    const { fila } = await registrar(c, {
      tipo: "material",
      actividad: n.actividad,
      origen: `necesidades:${n.actividad}:${material}`,
      descripcion: `Confirmar con Bodega que hay ${n.cantidad} de ${material} para ${etiqueta(act, n.actividad)}`,
      fecha: act?.inicio ?? n.fecha,
      zone_id: n.zone_id,
      evidencia: unir([`gantt:${n.actividad}`, nota], evidenceOf(ctx)),
      problema: false,
    }, "anotar");
    filas.push(fila);
  }
  return {
    summary: filas.length
      ? `Salida de ${cantidad ?? "?"} ${material}${destino ? ` hacia ${destino}` : ""}: la anoté en ${filas.length} restricción(es) de material (${
        filas.map((f) => f.actividad).join(", ")
      }). Espero el saldo recalculado de Bodega.`
      : `Salida de ${material}: ninguna actividad de las próximas 2 semanas lo necesita.`,
    data: { material, cantidad, destino, restricciones: filas },
    evidence: unir(filas.map((f) => `restricciones:${f.id}`), [nota]),
    humanAction: "none",
  };
}

// ─── aviso_creado ────────────────────────────────────────────────────────────

async function aviso(c: Ctx): Promise<Salida> {
  const ctx = c.m.context;
  const que = str(ctx.que) ?? str(ctx.descripcion) ?? str(ctx.texto);
  if (!que) return { summary: "Aviso sin descripción: no lo convierto en restricción.", data: {}, evidence: [], humanAction: "none" };
  const zona = str(ctx.zone_id);
  const peligro = ctx.peligro === true;
  const tipoLeido = TipoRestriccion.safeParse(ctx.tipo);
  const tipo: TipoRestriccion = tipoLeido.success ? tipoLeido.data : peligro ? "seguridad" : "informacion";
  const edt = str(ctx.actividad);
  const act = edt ? buscarActividad(c.p, edt) : ventana(c.p, c.hoy).find((a) => zona && zonaDeActividad(a, c.zonas) === zona);
  const origen = `aviso:${str(ctx.id) ?? str(ctx.avisoId) ?? slug(que)}`;
  const { fila, nueva } = await registrar(c, {
    tipo,
    actividad: act?.edt ?? edt,
    origen,
    descripcion: `Aviso de terreno: ${que}`,
    fecha: act?.inicio && act.inicio > c.hoy ? act.inicio : c.hoy,
    zone_id: zona && c.zonas.has(zona) ? zona : null,
    responsable: str(ctx.rol),
    evidencia: unir(act ? [`gantt:${act.edt}`] : [], lista(ctx.medios), evidenceOf(ctx)),
    problema: true,
  });
  return {
    summary: `${nueva ? "Nueva restricción" : "Restricción actualizada"} (${tipo}) desde un aviso${act ? ` para ${etiqueta(act, null)}` : ""}: ${que}. Responsable: ${fila.responsable}.`,
    data: { restriccion: fila },
    evidence: unir([origen, `restricciones:${fila.id}`], fila.evidencia),
    humanAction: "none",
  };
}

// ─── evidencia (pedir_evidencia / recepción / avance) ────────────────────────

const Item = z.object({ material: z.string() }).passthrough();

async function recordEvidence(c: Ctx): Promise<Salida> {
  const ctx = c.m.context;
  const abiertas = await c.repo.restricciones({ abiertas: true });
  const doc = str(ctx.numero) ? `${str(ctx.tipo) ?? "documento"}:${str(ctx.numero)}` : null;
  const nueva = unir(evidenceOf(ctx), doc ? [doc] : []);
  let objetivo: FilaRestriccion[] = [];
  let suficiente = false;
  let motivo = "";

  const id = str(ctx.restriccionId);
  const edt = str(ctx.actividad);
  const avance = num(ctx.avance);
  const materiales = unir(
    str(ctx.material) ? [str(ctx.material)!] : [],
    z.array(Item).safeParse(ctx.items).data?.map((i) => i.material) ?? [],
  );

  if (id) {
    objetivo = abiertas.filter((f) => f.id === id);
    suficiente = ctx.suficiente === true && nueva.length > 0;
    motivo = "La persona responsable entregó evidencia.";
  } else if (c.m.request === "progress_reported" && edt && avance !== null) {
    const pct = avance > 1 ? avance / 100 : avance;
    objetivo = abiertas.filter((f) => f.tipo === "actividad_previa" && f.evidencia.includes(`predecesora:${edt}`));
    suficiente = pct >= 1;
    nueva.push(`avance:${edt}:${Math.round(pct * 100)}%`);
    motivo = `${edt} reporta ${Math.round(pct * 100)} % de avance.`;
  } else if (materiales.length) {
    objetivo = abiertas.filter((f) =>
      f.tipo === "material" && (!edt || f.actividad === edt) &&
      f.evidencia.some((e) => e.startsWith("necesidades:") && materiales.some((m) => e.endsWith(`:${m}`)))
    );
    const faltan = num(ctx.faltan);
    suficiente = (faltan !== null && faltan <= 0) || ctx.cubierto === true;
    const actividades = unir(objetivo.map((f) => f.actividad ?? ""));
    if (actividades.length > 1 && (suficiente || faltan !== null)) {
      // El saldo de Bodega es por actividad: con varias candidatas no se adivina a cuál corresponde.
      await c.repo.preguntar({
        zone_id: null,
        texto: `¿A qué actividad corresponde el saldo de ${materiales.join(", ")} (faltan ${faltan ?? 0})?`,
        opciones: [...actividades.slice(0, 3), "Varias"],
        case_id: c.m.caseId,
      });
      return {
        summary: `El saldo de ${materiales.join(", ")} sirve a ${actividades.join(", ")}: pregunté a cuál corresponde antes de actualizar.`,
        data: { actividades, faltan, evidence: nueva },
        evidence: unir(nueva, objetivo.map((f) => `restricciones:${f.id}`)),
        humanAction: "none",
      };
    }
    motivo = suficiente ? "Bodega confirma el saldo con la recepción." : "";
    if (faltan !== null && faltan > 0) {
      for (const f of objetivo) {
        const descripcion = f.descripcion.replace(/^Faltan [\d.,]+/, `Faltan ${faltan}`);
        Object.assign(f, await c.repo.actualizar(f.id, { descripcion }));
      }
    }
  } else if (edt) {
    const tipo = TipoRestriccion.safeParse(ctx.tipoRestriccion).data;
    objetivo = abiertas.filter((f) => f.actividad === edt && (!tipo || f.tipo === tipo));
    suficiente = ctx.suficiente === true && nueva.length > 0;
    motivo = "La persona responsable entregó evidencia.";
  }

  if (!objetivo.length) {
    return { summary: "No encontré restricciones abiertas para esta evidencia.", data: { evidence: nueva }, evidence: nueva, humanAction: "none" };
  }
  for (const f of objetivo) {
    const evid = unir(f.evidencia, nueva);
    if (evid.length !== f.evidencia.length) Object.assign(f, await c.repo.actualizar(f.id, { evidencia: evid }));
  }
  await c.repo.auditar(c.m.caseId, "record_evidence", { restricciones: objetivo.map((f) => f.id), evidence: nueva }, motivo || "Evidencia parcial");
  if (suficiente) return proponerLiberacion(c, objetivo, motivo, nueva);

  return {
    summary: `Evidencia anotada en ${objetivo.length} restricción(es): ${objetivo.map((f) => f.descripcion).join(" · ")}. Todavía no basta para liberar${
      materiales.length ? ": espero que Bodega confirme el saldo" : ""
    }.`,
    data: { restricciones: objetivo, evidence: nueva },
    evidence: unir(nueva, objetivo.map((f) => `restricciones:${f.id}`)),
    humanAction: "none",
  };
}

// ─── liberar_restriccion / aprobacion_resuelta ──────────────────────────────

/** Restricciones que propuso liberar case-management: { results: [{ data: { propuesta: { restricciones } } }] }. */
function idsDePropuesta(propuesta: unknown): string[] {
  const body = propuesta as { results?: unknown[]; resultados?: unknown[] } | null;
  const resultados = body?.results ?? body?.resultados ?? [];
  return unir(...resultados.map((r) => {
    const row = r as { data?: { propuesta?: { restricciones?: unknown } }; datos?: { propuesta?: { restricciones?: unknown } } };
    return lista(row.data?.propuesta?.restricciones ?? row.datos?.propuesta?.restricciones);
  }));
}

async function liberar(c: Ctx): Promise<Salida> {
  const ctx = c.m.context;
  const aprobacionId = str(ctx.aprobacionId) ?? str(ctx.id);

  if (aprobacionId) {
    // La firma se lee de la tabla `aprobaciones`; nunca se confía en la decisión que viene en el contexto.
    const apr = await c.repo.aprobacion(aprobacionId);
    if (!apr) {
      return { summary: `No encontré la aprobación ${aprobacionId}: no libero nada.`, data: { aprobacionId }, evidence: [], humanAction: "none" };
    }
    const ids = idsDePropuesta(apr.propuesta);
    const filas = ids.length ? (await c.repo.restricciones({ ids })).filter((f) => f.estado !== "liberada") : [];
    const evid = [`aprobacion:${apr.id}`];
    if (!filas.length) {
      return { summary: "La aprobación no tiene restricciones abiertas que liberar.", data: { ids }, evidence: evid, humanAction: "none" };
    }
    if (apr.decision === "aprobada") {
      const liberadas: FilaRestriccion[] = [];
      for (const f of filas) {
        const fila = await c.repo.actualizar(f.id, { estado: "liberada", evidencia: unir(f.evidencia, evid) });
        await c.repo.evento("constraint_released", { restriccionId: f.id, actividad: f.actividad, tipo: f.tipo, aprobacion: apr.id }, c.m.caseId);
        await c.repo.auditar(c.m.caseId, "release_constraint", { restriccionId: f.id, aprobacion: apr.id }, f.descripcion);
        liberadas.push(fila);
      }
      return {
        summary: `Liberada${liberadas.length > 1 ? "s" : ""} con firma: ${liberadas.map((f) => f.descripcion).join(" · ")}. ${NO_AUTORIZA_FAENA}`,
        data: { liberadas },
        evidence: [...evid, ...liberadas.map((f) => `restricciones:${f.id}`)],
        humanAction: "none",
      };
    }
    if (apr.decision === "rechazada" || apr.decision === "corregida") {
      // Se quita la marca de propuesta: el responsable puede volver a proponer con más evidencia.
      for (const f of filas) {
        await c.repo.actualizar(f.id, { evidencia: f.evidencia.filter((e) => !e.startsWith(PROPUESTA)) });
      }
      await c.repo.auditar(c.m.caseId, "liberacion_no_aprobada", { ids, decision: apr.decision }, `Decisión: ${apr.decision}`);
      return {
        summary: `La liberación fue ${apr.decision}: ${filas.length} restricción(es) siguen abiertas.`,
        data: { restricciones: filas, decision: apr.decision },
        evidence: evid,
        humanAction: "none",
      };
    }
    return { summary: "La aprobación aún no tiene decisión: las restricciones siguen abiertas.", data: { ids }, evidence: evid, humanAction: "none" };
  }

  const ids = unir(str(ctx.restriccionId) ? [str(ctx.restriccionId)!] : [], lista(ctx.restricciones));
  const filas = ids.length ? (await c.repo.restricciones({ ids })).filter((f) => f.estado !== "liberada") : [];
  if (!filas.length) return { summary: "No hay restricciones abiertas que liberar.", data: { ids }, evidence: [], humanAction: "none" };

  // Sin firma: se propone, pero solo si hay evidencia más allá del origen.
  const sinEvidencia = filas.filter((f) => !evidenciaExterna(f.evidencia).length);
  if (sinEvidencia.length) {
    for (const f of sinEvidencia) await pedirEvidencia(c, f);
    return {
      summary: `No puedo proponer liberar sin evidence: pedí evidencia para ${sinEvidencia.map((f) => f.descripcion).join(" · ")}.`,
      data: { sinEvidencia },
      evidence: sinEvidencia.map((f) => `restricciones:${f.id}`),
      humanAction: "none",
    };
  }
  return proponerLiberacion(c, filas, "Tiene evidencia registrada.", []);
}

async function pedirEvidencia(c: Ctx, f: FilaRestriccion) {
  await c.repo.preguntar({
    zone_id: f.zone_id,
    texto: `(${f.responsable ?? "responsable"}) ${f.descripcion}: ¿está resuelta? Envía la foto, guía o respuesta.`,
    opciones: ["Sí, envío la evidencia", "Todavía no", "Necesito ayuda del jefe de obra"],
    case_id: c.m.caseId,
  });
}

// ─── reunion_semanal / importar_lookahead / listar_en_riesgo / revisar_vencimientos ─

const Compromiso = z.object({
  actividad: z.string(),
  tipo: TipoRestriccion,
  descripcion: z.string().min(3),
  responsable: z.string().optional(),
  fechaRequerida: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

async function importar(c: Ctx, acts: Actividad[]) {
  let creadas = 0;
  const contar = (r: { nueva: boolean }) => r.nueva && creadas++;

  // 1. Material: cada necesidad de la ventana queda abierta hasta que Bodega la confirme.
  const necs = await c.repo.necesidades({ actividades: acts.map((a) => a.edt) });
  for (const n of necs) {
    const act = buscarActividad(c.p, n.actividad)!;
    contar(await registrar(c, {
      tipo: "material",
      actividad: n.actividad,
      origen: `necesidades:${n.actividad}:${n.material}`,
      descripcion: `Confirmar con Bodega que hay ${n.cantidad} de ${n.material} para ${etiqueta(act, n.actividad)}`,
      fecha: act.inicio ?? n.fecha,
      zone_id: n.zone_id ?? zonaDeActividad(act, c.zonas),
      evidencia: [`gantt:${n.actividad}`],
      problema: false,
    }, "anotar"));
  }

  // 2. Actividad previa: predecesoras sin terminar de las actividades que aún no parten.
  for (const a of acts.filter((x) => !x.inicioReal)) {
    for (const { actividad: pred, desfase } of predecesorasPendientes(c.p, a)) {
      const avance = Math.round((pred.realCorte ?? 0) * 100);
      contar(await registrar(c, {
        tipo: "actividad_previa",
        actividad: a.edt,
        origen: `predecesora:${pred.edt}`,
        descripcion: `${a.edt} ${a.nombre} espera a ${pred.edt} ${pred.nombre} (${avance} % al corte${desfase ? `, desfase ${desfase} dh` : ""})`,
        // Inicio = WORKDAY(Fin predecesora, 1 + desfase) ⇒ la predecesora debe terminar en WORKDAY(Inicio, −(1 + desfase)).
        // Con traslapo (desfase < 0) eso cae después del inicio de la actividad.
        fecha: a.inicio ? sumarDiasHabiles(a.inicio, -(1 + desfase)) : null,
        zone_id: zonaDeActividad(a, c.zonas),
        evidencia: [`gantt:${a.edt}`, `gantt:${pred.edt}`],
        problema: true,
        fijarFecha: true,
      }, "anotar"));
    }
  }

  // 3. Compromisos de la reunión (Excel o audio ya transcrito, en forma estructurada).
  const leidos = z.array(z.unknown()).safeParse(c.m.context.compromisos).data ?? [];
  const invalidos: unknown[] = [];
  for (const crudo of leidos) {
    const cp = Compromiso.safeParse(crudo);
    if (!cp.success) {
      invalidos.push(crudo);
      continue;
    }
    const act = buscarActividad(c.p, cp.data.actividad);
    contar(await registrar(c, {
      tipo: cp.data.tipo,
      actividad: cp.data.actividad,
      origen: `reunion:${slug(cp.data.descripcion)}`,
      descripcion: cp.data.descripcion,
      fecha: cp.data.fechaRequerida ?? act?.inicio ?? null,
      zone_id: act ? zonaDeActividad(act, c.zonas) : null,
      responsable: cp.data.responsable,
      evidencia: act ? [`gantt:${act.edt}`] : [],
      problema: false,
    }));
  }
  return { creadas, compromisos: leidos.length - invalidos.length, invalidos };
}

/** Restricción con un impedimento conocido (no solo «confirmar»). */
function conProblema(f: FilaRestriccion): boolean {
  return f.tipo === "actividad_previa" || /^Faltan /.test(f.descripcion) ||
    f.evidencia.some((e) => e.startsWith("aviso:"));
}

/** Recalcula el riesgo al día y escala las vencidas. */
async function revisarRiesgo(c: Ctx) {
  let escaladas = 0;
  for (const f of await c.repo.restricciones({ abiertas: true })) {
    const esVencida = vencida(f.required_on, f.estado, c.hoy);
    const estado = evaluarEstado({ actual: f.estado, fecha: f.required_on, hoy: c.hoy, problema: conProblema(f) });
    if (estado === "en_riesgo" && f.estado !== "en_riesgo") {
      await c.repo.actualizar(f.id, { estado });
      await c.repo.evento("constraint_at_risk", { restriccionId: f.id, actividad: f.actividad, tipo: f.tipo, vencida: esVencida }, c.m.caseId);
    }
    if (esVencida) {
      escaladas++;
      await pedirEvidencia(c, f);
      await c.repo.auditar(c.m.caseId, "escalar_vencida", { restriccionId: f.id, required_on: f.required_on }, f.descripcion);
    }
  }
  return escaladas;
}

async function planilla(c: Ctx): Promise<Salida> {
  const pedido = c.m.request;
  const semanas = entero(c.m.context.semanas, 1, 8) ?? 2;
  const hasta = finVentana(c.hoy, semanas);
  const acts = ventana(c.p, c.hoy, semanas);
  const importa = pedido === "weekly_meeting" || pedido === "import_lookahead";
  const escribe = pedido !== "list_at_risk";

  const imp = importa ? await importar(c, acts) : null;
  const escaladas = escribe ? await revisarRiesgo(c) : 0;

  const todas = await c.repo.restricciones();
  const enVentana = new Set(acts.map((a) => a.edt));
  const pendientes = todas
    .filter((f) =>
      f.estado !== "liberada" &&
      (!f.required_on || f.required_on <= hasta || (f.actividad !== null && enVentana.has(f.actividad)))
    )
    .map((f) => {
      const a = f.actividad ? buscarActividad(c.p, f.actividad) : undefined;
      const estado: Estado = vencida(f.required_on, f.estado, c.hoy) ? "en_riesgo" : f.estado;
      return {
        id: f.id,
        actividad: f.actividad,
        nombre: a?.nombre ?? null,
        tipo: f.tipo,
        descripcion: f.descripcion,
        responsable: f.responsable,
        required_on: f.required_on,
        estado,
        vencida: vencida(f.required_on, f.estado, c.hoy),
        critica: a?.critica ?? false,
        holgura: a?.holgura ?? null,
        orden: prioridad({ estado, required_on: f.required_on }, a, c.hoy),
      };
    })
    .sort((a, b) => compararPrioridad(a.orden, b.orden))
    .map(({ orden: _orden, ...fila }) => fila);

  const conPendientes = new Set(pendientes.map((r) => r.actividad));
  const deVentana = todas.filter((f) => f.actividad && enVentana.has(f.actividad));
  const liberadas = deVentana.filter((f) => f.estado === "liberada").length;
  const indicadores = {
    actividades: acts.length,
    listas: acts.filter((a) => !conPendientes.has(a.edt)).length,
    pendientes: pendientes.length,
    enRiesgo: pendientes.filter((r) => r.estado === "en_riesgo").length,
    vencidas: pendientes.filter((r) => r.vencida).length,
    liberadas,
    porcentajeLiberadas: deVentana.length ? Math.round((liberadas / deVentana.length) * 100) : null,
  };

  const primera = pendientes[0];
  return {
    summary: `Lookahead ${fmt(c.hoy)} al ${fmt(hasta)}: ${acts.length} actividades, ${pendientes.length} restricciones pendientes (${indicadores.enRiesgo} en riesgo, ${indicadores.vencidas} vencidas).${
      primera ? ` Primero: ${primera.descripcion} (${primera.responsable}, ${fmt(primera.required_on)}).` : ""
    }`,
    data: {
      desde: c.hoy,
      hasta,
      actividades: acts.map((a) => ({
        edt: a.edt,
        nombre: a.nombre,
        inicio: a.inicio,
        fin: a.fin,
        holgura: a.holgura,
        critica: a.critica,
        lista: !conPendientes.has(a.edt),
      })),
      planilla: pendientes,
      indicadores,
      importacion: imp,
      escaladas,
    },
    evidence: [`gantt:corte:${c.p.corte}`, ...acts.map((a) => `gantt:${a.edt}`)],
    humanAction: "none",
  };
}

// ─── entrada ─────────────────────────────────────────────────────────────────

export async function resolve(m: Mission, repo: Repo, p: Programa = GANTT_OBRA_A): Promise<Salida> {
  const hoy = fechaValida(m.context.fecha) ?? p.corte ?? new Date().toISOString().slice(0, 10);
  const c: Ctx = { m, repo, p, hoy, zonas: await repo.zonas() };
  switch (m.request) {
    case "shortage_forecast":
      return faltante(c);
    case "outbound_movement_confirmed":
      return salida(c);
    case "field_report_created":
    case "field_report_received":
      return aviso(c);
    case "record_evidence":
    case "delivery_note_received":
    case "voucher_recorded":
    case "document_scanned":
    case "progress_reported":
      return recordEvidence(c);
    case "release_constraint":
    case "approval_resolved":
      return liberar(c);
    default: // reunion_semanal, importar_lookahead, listar_en_riesgo, revisar_vencimientos, leer_gantt
      return planilla(c);
  }
}
