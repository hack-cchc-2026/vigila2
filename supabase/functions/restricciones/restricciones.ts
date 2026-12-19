// Restricciones · lógica del agente. index.ts la sirve con el repositorio de Supabase;
// restricciones_test.ts la prueba con el repositorio en memoria.
//
// Pedidos (Mision.pedido):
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
import type { Mision, Resultado } from "../_shared/contrato.ts";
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
import { GANTT_OBRA_A } from "./gantt_obra_a.ts";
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
} from "./reglas.ts";
import type { FilaRestriccion, Necesidad, Repo } from "./repositorio.ts";

export type Salida = Omit<Resultado, "casoId" | "agente">;

interface Ctx {
  m: Mision;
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

export function evidenciaExterna(evidencia: string[]): string[] {
  return evidencia.filter((e) => !ORIGENES.some((o) => e.startsWith(o)));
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
  zona_id: string | null;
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
    if (r.fijarFecha && r.fecha !== previa.fecha_requerida) {
      cambios.fecha_requerida = r.fecha;
      cambios.estado = evaluarEstado({ actual: previa.estado, fecha: r.fecha, hoy: c.hoy, problema: r.problema });
      aRiesgo = cambios.estado === "en_riesgo" && previa.estado !== "en_riesgo";
    }
    if (!Object.keys(cambios).length) return { fila: previa, nueva: false, aRiesgo: false };
    const fila = await c.repo.actualizar(previa.id, cambios);
    if (aRiesgo) {
      await c.repo.evento("restriccion_en_riesgo", { restriccionId: fila.id, actividad: fila.actividad, tipo: fila.tipo, estado: fila.estado, fecha_requerida: fila.fecha_requerida }, c.m.casoId);
    }
    return { fila, nueva: false, aRiesgo };
  }

  const estado = evaluarEstado({ actual: previa?.estado, fecha: r.fecha, hoy: c.hoy, problema: r.problema });
  const datos = {
    tipo: r.tipo,
    descripcion: r.descripcion,
    zona_id: r.zona_id,
    actividad: r.actividad,
    responsable: rolValido(r.responsable) ?? RESPONSABLE[r.tipo],
    fecha_requerida: r.fecha,
    estado,
    evidencia,
  };
  const fila = previa ? await c.repo.actualizar(previa.id, datos) : await c.repo.insertar(datos);
  const aRiesgo = estado === "en_riesgo" && previa?.estado !== "en_riesgo";
  const evento = { restriccionId: fila.id, actividad: fila.actividad, tipo: fila.tipo, estado, fecha_requerida: fila.fecha_requerida };
  if (!previa) await c.repo.evento("restriccion_creada", evento, c.m.casoId);
  if (aRiesgo) await c.repo.evento("restriccion_en_riesgo", evento, c.m.casoId);
  await c.repo.auditar(c.m.casoId, previa ? "actualizar_restriccion" : "crear_restriccion", evento, r.descripcion);
  return { fila, nueva: !previa, aRiesgo };
}

// ─── proponer liberación (liberar_restriccion, firma una persona) ───────────

function propuestaPendiente(f: FilaRestriccion, hoy: string): boolean {
  return f.evidencia.some((e) => e.startsWith(PROPUESTA) && diasHabilesEntre(e.slice(PROPUESTA.length), hoy) < DIAS_PROPUESTA);
}

async function proponerLiberacion(c: Ctx, todas: FilaRestriccion[], motivo: string, evidencia: string[]): Promise<Salida> {
  // Idempotente: no se pide otra firma para lo que ya espera una.
  const yaPropuestas = todas.filter((f) => propuestaPendiente(f, c.hoy));
  const filas = todas.filter((f) => !propuestaPendiente(f, c.hoy));
  if (!filas.length) {
    return {
      resumen: `Ya hay una propuesta de liberación esperando la firma: ${yaPropuestas.map((f) => f.descripcion).join(" · ")}.`,
      datos: { pendientes: yaPropuestas.map((f) => f.id) },
      evidencia: yaPropuestas.map((f) => `restricciones:${f.id}`),
      requierePersona: false,
    };
  }
  // La propuesta lleva la evidencia documental de cada restricción, no solo referencias internas.
  const respaldo = unir(evidenciaExterna(evidencia), ...filas.map((f) => evidenciaExterna(f.evidencia)));
  if (!respaldo.length) {
    for (const f of filas) await pedirEvidencia(c, f);
    return {
      resumen: `No propongo liberar sin evidencia documental: pedí evidencia para ${filas.map((f) => f.descripcion).join(" · ")}.`,
      datos: { sinEvidencia: filas.map((f) => f.id) },
      evidencia: filas.map((f) => `restricciones:${f.id}`),
      requierePersona: false,
    };
  }
  const ids = filas.map((f) => f.id);
  for (const f of filas) {
    const sinMarca = f.evidencia.filter((e) => !e.startsWith(PROPUESTA));
    Object.assign(f, await c.repo.actualizar(f.id, { evidencia: [...sinMarca, `${PROPUESTA}${c.hoy}`] }));
  }
  evidencia = unir(respaldo, evidencia);
  await c.repo.auditar(c.m.casoId, "proponer_liberacion", { restricciones: ids }, motivo);
  return {
    resumen: `Propongo liberar ${filas.length === 1 ? "la restricción" : `${filas.length} restricciones`}: ${
      filas.map((f) => f.descripcion).join(" · ")
    }. ${motivo} Necesita la firma del jefe de obra. ${NO_AUTORIZA_FAENA}`,
    datos: {
      propuesta: { accion: "liberar_restriccion", restricciones: ids, nota: NO_AUTORIZA_FAENA },
      restricciones: filas,
    },
    evidencia: unir(evidencia, ids.map((id) => `restricciones:${id}`)),
    requierePersona: true,
  };
}

// ─── faltante_previsto ───────────────────────────────────────────────────────

function elegirNecesidad(necs: Necesidad[], hoy: string): Necesidad | undefined {
  const futuras = necs.filter((n) => n.fecha >= hoy);
  return futuras[0] ?? necs[necs.length - 1];
}

async function faltante(c: Ctx): Promise<Salida> {
  const ctx = c.m.contexto;
  const material = str(ctx.material);
  let edt = str(ctx.actividad);
  if (!material && !edt) {
    return { resumen: "Faltante sin material ni actividad: no puedo registrar la restricción.", datos: {}, evidencia: [], requierePersona: false };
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
      zona_id: null,
      texto: `¿Para qué actividad del Gantt es el faltante de ${material}?`,
      opciones,
      caso_id: c.m.casoId,
    });
    return {
      resumen: `No sé a qué actividad corresponde el faltante de ${material}: pregunté a la oficina técnica.`,
      datos: { material, pregunta: true },
      evidencia: [],
      requierePersona: false,
    };
  }

  const stock = num(ctx.stock), reservado = num(ctx.reservado), necesita = num(ctx.necesita);
  const faltan = num(ctx.faltan) ??
    (stock !== null && necesita !== null && reservado !== null ? necesita - (stock - reservado) : null);
  const mat = material ?? nec?.material ?? "material";
  const zona = act ? zonaDeActividad(act, c.zonas) : (nec?.zona_id ?? null);

  if (faltan === null) {
    await c.repo.preguntar({
      zona_id: zona,
      texto: `¿Cuántas unidades de ${mat} faltan para ${etiqueta(act, edt)}?`,
      opciones: ["Ninguna, está cubierto", "Menos de la mitad", "La mitad o más", "No sé"],
      caso_id: c.m.casoId,
    });
    return {
      resumen: `Bodega no indicó cuánto falta de ${mat} para ${edt}: pregunté antes de registrar.`,
      datos: { material: mat, actividad: edt, pregunta: true },
      evidencia: [`gantt:${edt}`],
      requierePersona: false,
    };
  }

  const origen = `necesidades:${edt}:${mat}`;
  if (faltan <= 0) {
    const abiertas = await c.repo.restricciones({ abiertas: true, actividades: [edt] });
    const filas = abiertas.filter((f) => f.tipo === "material" && f.evidencia.includes(origen));
    if (!filas.length) {
      return {
        resumen: `${etiqueta(act, edt)}: ${mat} cubierto según Bodega; no hay restricción abierta.`,
        datos: { material: mat, actividad: edt, faltan },
        evidencia: [`gantt:${edt}`, `necesidades:${edt}`],
        requierePersona: false,
      };
    }
    const evidencia = unir([`bodega:${mat}:faltan-0`], lista(ctx.evidencia));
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
    zona_id: zona,
    evidencia: unir([`gantt:${edt}`], lista(ctx.evidencia)),
    problema: true,
  });

  if (plazo === null) {
    await c.repo.preguntar({
      zona_id: zona,
      texto: `¿En cuántos días hábiles puede llegar ${mat} (faltan ${faltan}) para ${etiqueta(act, edt)}?`,
      opciones: ["1 día hábil", "2 a 3 días hábiles", "1 semana o más", "No sé"],
      caso_id: c.m.casoId,
    });
  }

  const alternativas = [`Pedido en borrador de ${faltan}${unidad ? ` ${unidad}` : ""} de ${mat}: lo prepara Bodega y lo firma el jefe de obra.`];
  if (act && !act.critica && act.holgura > 0) {
    alternativas.push(`Reprogramar ${act.edt} dentro de su holgura (${act.holgura} dh) sin mover el término de la obra.`);
  }
  if (act?.critica) alternativas.push(`${act.edt} no tiene holgura: priorizar la entrega o mover material de una actividad con holgura.`);

  const estadoTxt = fila.estado === "en_riesgo" ? "Restricción en riesgo" : "Restricción abierta";
  return {
    resumen: `${estadoTxt} · ${descripcion}, requerido el ${fmt(fr.fecha)}.${imp ? ` ${imp.texto}` : ""}${
      plazo === null ? " Pregunté el plazo de entrega." : ""
    }`,
    datos: {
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
    evidencia: unir([`gantt:${edt}`, `necesidades:${edt}`, `restricciones:${fila.id}`], lista(ctx.evidencia)),
    requierePersona: false,
  };
}

// ─── salida_confirmada ───────────────────────────────────────────────────────

async function salida(c: Ctx): Promise<Salida> {
  const ctx = c.m.contexto;
  const material = str(ctx.material);
  if (!material) return { resumen: "Salida confirmada sin material: nada que revisar en restricciones.", datos: {}, evidencia: [], requierePersona: false };
  const hasta = finVentana(c.hoy, 2);
  const necs = (await c.repo.necesidades({ material })).filter((n) => n.fecha >= c.hoy && n.fecha <= hasta);
  const cantidad = num(ctx.cantidad);
  const destino = str(ctx.destino) ?? str(ctx.zona_id);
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
      zona_id: n.zona_id,
      evidencia: unir([`gantt:${n.actividad}`, nota], lista(ctx.evidencia)),
      problema: false,
    }, "anotar");
    filas.push(fila);
  }
  return {
    resumen: filas.length
      ? `Salida de ${cantidad ?? "?"} ${material}${destino ? ` hacia ${destino}` : ""}: la anoté en ${filas.length} restricción(es) de material (${
        filas.map((f) => f.actividad).join(", ")
      }). Espero el saldo recalculado de Bodega.`
      : `Salida de ${material}: ninguna actividad de las próximas 2 semanas lo necesita.`,
    datos: { material, cantidad, destino, restricciones: filas },
    evidencia: unir(filas.map((f) => `restricciones:${f.id}`), [nota]),
    requierePersona: false,
  };
}

// ─── aviso_creado ────────────────────────────────────────────────────────────

async function aviso(c: Ctx): Promise<Salida> {
  const ctx = c.m.contexto;
  const que = str(ctx.que) ?? str(ctx.descripcion) ?? str(ctx.texto);
  if (!que) return { resumen: "Aviso sin descripción: no lo convierto en restricción.", datos: {}, evidencia: [], requierePersona: false };
  const zona = str(ctx.zona_id);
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
    zona_id: zona && c.zonas.has(zona) ? zona : null,
    responsable: str(ctx.rol),
    evidencia: unir(act ? [`gantt:${act.edt}`] : [], lista(ctx.medios), lista(ctx.evidencia)),
    problema: true,
  });
  return {
    resumen: `${nueva ? "Nueva restricción" : "Restricción actualizada"} (${tipo}) desde un aviso${act ? ` para ${etiqueta(act, null)}` : ""}: ${que}. Responsable: ${fila.responsable}.`,
    datos: { restriccion: fila },
    evidencia: unir([origen, `restricciones:${fila.id}`], fila.evidencia),
    requierePersona: false,
  };
}

// ─── evidencia (pedir_evidencia / recepción / avance) ────────────────────────

const Item = z.object({ material: z.string() }).passthrough();

async function evidencia(c: Ctx): Promise<Salida> {
  const ctx = c.m.contexto;
  const abiertas = await c.repo.restricciones({ abiertas: true });
  const doc = str(ctx.numero) ? `${str(ctx.tipo) ?? "documento"}:${str(ctx.numero)}` : null;
  const nueva = unir(lista(ctx.evidencia), doc ? [doc] : []);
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
  } else if (c.m.pedido === "avance_reportado" && edt && avance !== null) {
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
        zona_id: null,
        texto: `¿A qué actividad corresponde el saldo de ${materiales.join(", ")} (faltan ${faltan ?? 0})?`,
        opciones: [...actividades.slice(0, 3), "Varias"],
        caso_id: c.m.casoId,
      });
      return {
        resumen: `El saldo de ${materiales.join(", ")} sirve a ${actividades.join(", ")}: pregunté a cuál corresponde antes de actualizar.`,
        datos: { actividades, faltan, evidencia: nueva },
        evidencia: unir(nueva, objetivo.map((f) => `restricciones:${f.id}`)),
        requierePersona: false,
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
    return { resumen: "No encontré restricciones abiertas para esta evidencia.", datos: { evidencia: nueva }, evidencia: nueva, requierePersona: false };
  }
  for (const f of objetivo) {
    const evid = unir(f.evidencia, nueva);
    if (evid.length !== f.evidencia.length) Object.assign(f, await c.repo.actualizar(f.id, { evidencia: evid }));
  }
  await c.repo.auditar(c.m.casoId, "registrar_evidencia", { restricciones: objetivo.map((f) => f.id), evidencia: nueva }, motivo || "Evidencia parcial");
  if (suficiente) return proponerLiberacion(c, objetivo, motivo, nueva);

  return {
    resumen: `Evidencia anotada en ${objetivo.length} restricción(es): ${objetivo.map((f) => f.descripcion).join(" · ")}. Todavía no basta para liberar${
      materiales.length ? ": espero que Bodega confirme el saldo" : ""
    }.`,
    datos: { restricciones: objetivo, evidencia: nueva },
    evidencia: unir(nueva, objetivo.map((f) => `restricciones:${f.id}`)),
    requierePersona: false,
  };
}

// ─── liberar_restriccion / aprobacion_resuelta ──────────────────────────────

/** Restricciones que propuso liberar el orquestador: { resultados: [{ datos: { propuesta: { restricciones } } }] }. */
function idsDePropuesta(propuesta: unknown): string[] {
  const resultados = (propuesta as { resultados?: unknown[] } | null)?.resultados ?? [];
  return unir(...resultados.map((r) => lista((r as { datos?: { propuesta?: { restricciones?: unknown } } })?.datos?.propuesta?.restricciones)));
}

async function liberar(c: Ctx): Promise<Salida> {
  const ctx = c.m.contexto;
  const aprobacionId = str(ctx.aprobacionId) ?? str(ctx.id);

  if (aprobacionId) {
    // La firma se lee de la tabla `aprobaciones`; nunca se confía en la decisión que viene en el contexto.
    const apr = await c.repo.aprobacion(aprobacionId);
    if (!apr) {
      return { resumen: `No encontré la aprobación ${aprobacionId}: no libero nada.`, datos: { aprobacionId }, evidencia: [], requierePersona: false };
    }
    const ids = idsDePropuesta(apr.propuesta);
    const filas = ids.length ? (await c.repo.restricciones({ ids })).filter((f) => f.estado !== "liberada") : [];
    const evid = [`aprobacion:${apr.id}`];
    if (!filas.length) {
      return { resumen: "La aprobación no tiene restricciones abiertas que liberar.", datos: { ids }, evidencia: evid, requierePersona: false };
    }
    if (apr.decision === "aprobada") {
      const liberadas: FilaRestriccion[] = [];
      for (const f of filas) {
        const fila = await c.repo.actualizar(f.id, { estado: "liberada", evidencia: unir(f.evidencia, evid) });
        await c.repo.evento("restriccion_liberada", { restriccionId: f.id, actividad: f.actividad, tipo: f.tipo, aprobacion: apr.id }, c.m.casoId);
        await c.repo.auditar(c.m.casoId, "liberar_restriccion", { restriccionId: f.id, aprobacion: apr.id }, f.descripcion);
        liberadas.push(fila);
      }
      return {
        resumen: `Liberada${liberadas.length > 1 ? "s" : ""} con firma: ${liberadas.map((f) => f.descripcion).join(" · ")}. ${NO_AUTORIZA_FAENA}`,
        datos: { liberadas },
        evidencia: [...evid, ...liberadas.map((f) => `restricciones:${f.id}`)],
        requierePersona: false,
      };
    }
    if (apr.decision === "rechazada" || apr.decision === "corregida") {
      // Se quita la marca de propuesta: el responsable puede volver a proponer con más evidencia.
      for (const f of filas) {
        await c.repo.actualizar(f.id, { evidencia: f.evidencia.filter((e) => !e.startsWith(PROPUESTA)) });
      }
      await c.repo.auditar(c.m.casoId, "liberacion_no_aprobada", { ids, decision: apr.decision }, `Decisión: ${apr.decision}`);
      return {
        resumen: `La liberación fue ${apr.decision}: ${filas.length} restricción(es) siguen abiertas.`,
        datos: { restricciones: filas, decision: apr.decision },
        evidencia: evid,
        requierePersona: false,
      };
    }
    return { resumen: "La aprobación aún no tiene decisión: las restricciones siguen abiertas.", datos: { ids }, evidencia: evid, requierePersona: false };
  }

  const ids = unir(str(ctx.restriccionId) ? [str(ctx.restriccionId)!] : [], lista(ctx.restricciones));
  const filas = ids.length ? (await c.repo.restricciones({ ids })).filter((f) => f.estado !== "liberada") : [];
  if (!filas.length) return { resumen: "No hay restricciones abiertas que liberar.", datos: { ids }, evidencia: [], requierePersona: false };

  // Sin firma: se propone, pero solo si hay evidencia más allá del origen.
  const sinEvidencia = filas.filter((f) => !evidenciaExterna(f.evidencia).length);
  if (sinEvidencia.length) {
    for (const f of sinEvidencia) await pedirEvidencia(c, f);
    return {
      resumen: `No puedo proponer liberar sin evidencia: pedí evidencia para ${sinEvidencia.map((f) => f.descripcion).join(" · ")}.`,
      datos: { sinEvidencia },
      evidencia: sinEvidencia.map((f) => `restricciones:${f.id}`),
      requierePersona: false,
    };
  }
  return proponerLiberacion(c, filas, "Tiene evidencia registrada.", []);
}

async function pedirEvidencia(c: Ctx, f: FilaRestriccion) {
  await c.repo.preguntar({
    zona_id: f.zona_id,
    texto: `(${f.responsable ?? "responsable"}) ${f.descripcion}: ¿está resuelta? Envía la foto, guía o respuesta.`,
    opciones: ["Sí, envío la evidencia", "Todavía no", "Necesito ayuda del jefe de obra"],
    caso_id: c.m.casoId,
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
      zona_id: n.zona_id ?? zonaDeActividad(act, c.zonas),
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
        zona_id: zonaDeActividad(a, c.zonas),
        evidencia: [`gantt:${a.edt}`, `gantt:${pred.edt}`],
        problema: true,
        fijarFecha: true,
      }, "anotar"));
    }
  }

  // 3. Compromisos de la reunión (Excel o audio ya transcrito, en forma estructurada).
  const leidos = z.array(z.unknown()).safeParse(c.m.contexto.compromisos).data ?? [];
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
      zona_id: act ? zonaDeActividad(act, c.zonas) : null,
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
    const esVencida = vencida(f.fecha_requerida, f.estado, c.hoy);
    const estado = evaluarEstado({ actual: f.estado, fecha: f.fecha_requerida, hoy: c.hoy, problema: conProblema(f) });
    if (estado === "en_riesgo" && f.estado !== "en_riesgo") {
      await c.repo.actualizar(f.id, { estado });
      await c.repo.evento("restriccion_en_riesgo", { restriccionId: f.id, actividad: f.actividad, tipo: f.tipo, vencida: esVencida }, c.m.casoId);
    }
    if (esVencida) {
      escaladas++;
      await pedirEvidencia(c, f);
      await c.repo.auditar(c.m.casoId, "escalar_vencida", { restriccionId: f.id, fecha_requerida: f.fecha_requerida }, f.descripcion);
    }
  }
  return escaladas;
}

async function planilla(c: Ctx): Promise<Salida> {
  const pedido = c.m.pedido;
  const semanas = entero(c.m.contexto.semanas, 1, 8) ?? 2;
  const hasta = finVentana(c.hoy, semanas);
  const acts = ventana(c.p, c.hoy, semanas);
  const importa = pedido === "reunion_semanal" || pedido === "importar_lookahead";
  const escribe = pedido !== "listar_en_riesgo";

  const imp = importa ? await importar(c, acts) : null;
  const escaladas = escribe ? await revisarRiesgo(c) : 0;

  const todas = await c.repo.restricciones();
  const enVentana = new Set(acts.map((a) => a.edt));
  const pendientes = todas
    .filter((f) =>
      f.estado !== "liberada" &&
      (!f.fecha_requerida || f.fecha_requerida <= hasta || (f.actividad !== null && enVentana.has(f.actividad)))
    )
    .map((f) => {
      const a = f.actividad ? buscarActividad(c.p, f.actividad) : undefined;
      const estado: Estado = vencida(f.fecha_requerida, f.estado, c.hoy) ? "en_riesgo" : f.estado;
      return {
        id: f.id,
        actividad: f.actividad,
        nombre: a?.nombre ?? null,
        tipo: f.tipo,
        descripcion: f.descripcion,
        responsable: f.responsable,
        fecha_requerida: f.fecha_requerida,
        estado,
        vencida: vencida(f.fecha_requerida, f.estado, c.hoy),
        critica: a?.critica ?? false,
        holgura: a?.holgura ?? null,
        orden: prioridad({ estado, fecha_requerida: f.fecha_requerida }, a, c.hoy),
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
    resumen: `Lookahead ${fmt(c.hoy)} al ${fmt(hasta)}: ${acts.length} actividades, ${pendientes.length} restricciones pendientes (${indicadores.enRiesgo} en riesgo, ${indicadores.vencidas} vencidas).${
      primera ? ` Primero: ${primera.descripcion} (${primera.responsable}, ${fmt(primera.fecha_requerida)}).` : ""
    }`,
    datos: {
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
    evidencia: [`gantt:corte:${c.p.corte}`, ...acts.map((a) => `gantt:${a.edt}`)],
    requierePersona: false,
  };
}

// ─── entrada ─────────────────────────────────────────────────────────────────

export async function resolver(m: Mision, repo: Repo, p: Programa = GANTT_OBRA_A): Promise<Salida> {
  const hoy = fechaValida(m.contexto.fecha) ?? p.corte ?? new Date().toISOString().slice(0, 10);
  const c: Ctx = { m, repo, p, hoy, zonas: await repo.zonas() };
  switch (m.pedido) {
    case "faltante_previsto":
      return faltante(c);
    case "salida_confirmada":
      return salida(c);
    case "aviso_creado":
    case "aviso_recibido":
      return aviso(c);
    case "registrar_evidencia":
    case "guia_recibida":
    case "vale_registrado":
    case "documento_escaneado":
    case "avance_reportado":
      return evidencia(c);
    case "liberar_restriccion":
    case "aprobacion_resuelta":
      return liberar(c);
    default: // reunion_semanal, importar_lookahead, listar_en_riesgo, revisar_vencimientos, leer_gantt
      return planilla(c);
  }
}
