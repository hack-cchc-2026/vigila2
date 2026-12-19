// Simulación · validación del agente y comparación «seguimiento manual» vs «Vigila2».
// La comparación es un MODELO con los supuestos de parametros.ts, no una medición de obra.
import { diasHabilesEntre, sumarDiasHabiles } from "../gantt.ts";
import { ROLES } from "../reglas.ts";
import { Azar } from "./azar.ts";
import { CONFIG_POR_DEFECTO, DISTRIBUCION_TIPOS, ESCENARIOS, MANUAL, MEZCLA_SEMANAS } from "./parametros.ts";
import type { RegRestriccion, Simulador } from "./simulador.ts";

function idsPropuesta(propuesta: unknown): string[] {
  const r = (propuesta as { resultados?: { datos?: { propuesta?: { restricciones?: string[] } } }[] })?.resultados ?? [];
  return r.flatMap((x) => x.datos?.propuesta?.restricciones ?? []);
}

function claseOrigen(origen: string): string {
  return origen.split(":")[0] || "otro";
}

// ─── invariantes ─────────────────────────────────────────────────────────────

export function validar(sim: Simulador) {
  const filas = [...sim.repo.filas.values()];
  const liberadasSinFirma = filas.filter((r) => {
    if (r.estado !== "liberada") return false;
    const a = r.aprobacion ? sim.repo.aprobs.get(r.aprobacion) : undefined;
    return !a || a.decision !== "aprobada" || !idsPropuesta(a.propuesta).includes(r.id);
  }).map((r) => r.id);

  const grupos = new Map<string, number>();
  for (const r of filas) {
    if (r.estado === "liberada") continue;
    const k = `${r.tipo}|${r.actividad}|${r.origen}`;
    grupos.set(k, (grupos.get(k) ?? 0) + 1);
  }
  const duplicadasAbiertas = [...grupos.values()].filter((n) => n > 1).length;
  const rolesFueraDeCatalogo = filas.filter((r) => !r.responsable || !ROLES.has(r.responsable)).length;
  const estadosInvalidos = filas.filter((r) => !["abierta", "en_riesgo", "liberada"].includes(r.estado)).length;
  const propuestasSinEvidencia = [...sim.repo.aprobs.values()].filter((a) =>
    ((a.propuesta as { resultados?: { evidencia?: string[] }[] }).resultados ?? []).some((r) => !r.evidencia?.length)
  ).length;
  const llamadas = [...sim.llamadas.values()];
  const checks = [
    { regla: "Ninguna restricción se libera sin una aprobación firmada que la incluya", valor: liberadasSinFirma.length, esperado: 0 },
    { regla: "No hay restricciones abiertas duplicadas (tipo + actividad + origen)", valor: duplicadasAbiertas, esperado: 0 },
    { regla: "Responsables solo por rol del catálogo (sin nombres)", valor: rolesFueraDeCatalogo, esperado: 0 },
    { regla: "Estados válidos (abierta, en_riesgo, liberada)", valor: estadosInvalidos, esperado: 0 },
    { regla: "Toda propuesta de liberación lleva evidencia", valor: propuestasSinEvidencia, esperado: 0 },
    { regla: "El agente no lanza errores", valor: sim.fallas.length, esperado: 0 },
  ].map((c) => ({ ...c, ok: c.valor === c.esperado }));
  return {
    ok: checks.every((c) => c.ok),
    checks,
    liberadasSinFirma,
    fallas: sim.fallas.slice(0, 50),
    inconsistenciasInyectadas: sim.inconsistencias,
    resultadosSinEvidencia: llamadas.reduce((s, l) => s + l.sinEvidencia, 0),
  };
}

// ─── manual vs Vigila2 ───────────────────────────────────────────────────────

export interface Comparada {
  id: string;
  semana: string; // lunes de la fecha requerida
  modelo: "material" | "responsable" | "igual";
  liberaAuto: string | null;
  liberaManual: string | null;
  vencidaAuto: boolean;
  vencidaManual: boolean;
  detencionAuto: number;
  detencionManual: number;
  anticipacionAuto: number;
  anticipacionManual: number;
}

export function comparar(sim: Simulador) {
  const azar = new Azar(sim.cfg.semilla + 1);
  const finSim = sumarDiasHabiles(sim.hasta, 1);
  const porId = new Map<string, Comparada>();

  for (const r of sim.repo.filas.values()) {
    const f = r.fecha_requerida;
    if (!f || f < sim.desde || f > sim.hasta) continue;
    const clase = claseOrigen(r.origen);
    // Los avisos son imprevistos de frentes en curso (fecha = hoy): no entran al PCR; se miden por tiempo de cierre.
    if (clase === "aviso") continue;
    const la = r.liberadaSim;
    let lm: string | null = la;
    let modelo: Comparada["modelo"] = "igual";
    let anticipacionManual = Math.max(0, diasHabilesEntre(r.creadoSim, f));

    if (clase === "necesidades") {
      modelo = "material";
      const plan = sim.necesidades.find((n) => `necesidades:${n.clave}` === r.origen);
      const faltan = plan ? plan.faltante + plan.desviado : 0;
      // Sin seguimiento, el faltante se detecta el día en que se necesita (proceso manual #4).
      anticipacionManual = 0;
      lm = faltan > 0 && plan ? sumarDiasHabiles(f, plan.plazoDh + plan.atrasoDh + (plan.parcial ? 2 : 0) + 1) : f;
    } else if (clase === "reunion") {
      modelo = "responsable";
      // Sin seguimiento entre reuniones: cada semana alguien la retoma con probabilidad p.
      let semanas = 0;
      while (!azar.si(MANUAL.probSeguimientoSemanal) && semanas < 12) semanas++;
      if (r.noResponde) semanas++;
      lm = sumarDiasHabiles(r.creadoSim, semanas * 5 + (r.respuestaDh ?? 0) + 1);
    }

    const efA = la ?? finSim, efM = lm ?? finSim;
    porId.set(r.id, {
      id: r.id,
      semana: sim.lunesDe(f),
      modelo,
      liberaAuto: la,
      liberaManual: lm,
      vencidaAuto: efA > f,
      vencidaManual: efM > f,
      detencionAuto: Math.max(0, diasHabilesEntre(f, efA)),
      detencionManual: Math.max(0, diasHabilesEntre(f, efM)),
      anticipacionAuto: Math.max(0, diasHabilesEntre(r.creadoSim, f)),
      anticipacionManual,
    });
  }

  // PPC simulado: una actividad que parte en la semana está «lista» si todas sus restricciones
  // con fecha hasta su inicio estaban liberadas ese día.
  const restrPorAct = new Map<string, RegRestriccion[]>();
  for (const r of sim.repo.filas.values()) {
    if (!r.actividad) continue;
    if (!restrPorAct.has(r.actividad)) restrPorAct.set(r.actividad, []);
    restrPorAct.get(r.actividad)!.push(r);
  }
  const ppc = new Map<string, { total: number; auto: number; manual: number }>();
  for (const a of sim.base.actividades) {
    const ini = sim.inicioSim.get(a.edt);
    if (!ini || a.duracion === 0 || ini < sim.desde || ini > sim.hasta) continue;
    const s = sim.lunesDe(ini);
    const fila = ppc.get(s) ?? { total: 0, auto: 0, manual: 0 };
    const rs = (restrPorAct.get(a.edt) ?? []).filter((r) => r.creadoSim <= ini);
    fila.total++;
    if (rs.every((r) => (porId.get(r.id)?.liberaAuto ?? r.liberadaSim ?? "9999") <= ini)) fila.auto++;
    if (rs.every((r) => (porId.get(r.id)?.liberaManual ?? r.liberadaSim ?? "9999") <= ini)) fila.manual++;
    ppc.set(s, fila);
  }

  const semanas = [...new Set([...sim.escenarioSemana.keys()])].sort().map((lunes, i) => {
    const cs = [...porId.values()].filter((c) => c.semana === lunes);
    const n = cs.length;
    const pct = (x: number) => (n ? Math.round((x / n) * 1000) / 10 : null);
    const p = ppc.get(lunes);
    return {
      semana: i + 1,
      lunes,
      escenario: sim.escenarioSemana.get(lunes)!,
      requeridas: n,
      pcrAuto: pct(cs.filter((c) => !c.vencidaAuto).length),
      pcrManual: pct(cs.filter((c) => !c.vencidaManual).length),
      vencidasAuto: cs.filter((c) => c.vencidaAuto).length,
      vencidasManual: cs.filter((c) => c.vencidaManual).length,
      detencionAuto: cs.reduce((s, c) => s + c.detencionAuto, 0),
      detencionManual: cs.reduce((s, c) => s + c.detencionManual, 0),
      actividades: p?.total ?? 0,
      ppcAuto: p?.total ? Math.round((p.auto / p.total) * 1000) / 10 : null,
      ppcManual: p?.total ? Math.round((p.manual / p.total) * 1000) / 10 : null,
    };
  });

  // Avisos: días hábiles desde el aviso hasta liberar, con el mismo modelo de seguimiento.
  const cierreAuto: number[] = [], cierreManual: number[] = [];
  for (const r of sim.repo.filas.values()) {
    if (claseOrigen(r.origen) !== "aviso") continue;
    let semanas = 0;
    while (!azar.si(MANUAL.probSeguimientoSemanal) && semanas < 12) semanas++;
    if (r.noResponde) semanas++;
    cierreManual.push(semanas * 5 + (r.respuestaDh ?? 0) + 1);
    cierreAuto.push(diasHabilesEntre(r.creadoSim, r.liberadaSim ?? finSim));
  }

  const todas = [...porId.values()];
  const media = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : 0);
  const tot = (k: "vencidaAuto" | "vencidaManual") => todas.filter((c) => c[k]).length;
  const ppcTot = [...ppc.values()].reduce((s, p) => ({ total: s.total + p.total, auto: s.auto + p.auto, manual: s.manual + p.manual }), { total: 0, auto: 0, manual: 0 });
  return {
    porId,
    semanas,
    total: {
      requeridas: todas.length,
      pcrAuto: todas.length ? Math.round(((todas.length - tot("vencidaAuto")) / todas.length) * 1000) / 10 : null,
      pcrManual: todas.length ? Math.round(((todas.length - tot("vencidaManual")) / todas.length) * 1000) / 10 : null,
      vencidasAuto: tot("vencidaAuto"),
      vencidasManual: tot("vencidaManual"),
      detencionAuto: todas.reduce((s, c) => s + c.detencionAuto, 0),
      detencionManual: todas.reduce((s, c) => s + c.detencionManual, 0),
      anticipacionAuto: media(todas.map((c) => c.anticipacionAuto)),
      anticipacionManual: media(todas.map((c) => c.anticipacionManual)),
      ppcAuto: ppcTot.total ? Math.round((ppcTot.auto / ppcTot.total) * 1000) / 10 : null,
      ppcManual: ppcTot.total ? Math.round((ppcTot.manual / ppcTot.total) * 1000) / 10 : null,
      avisos: cierreAuto.length,
      cierreAvisoAuto: media(cierreAuto),
      cierreAvisoManual: media(cierreManual),
    },
  };
}

// ─── exportación (para excel.py y resumen.md) ────────────────────────────────

export function exportar(sim: Simulador, msTotal: number) {
  const validacion = validar(sim);
  const comp = comparar(sim);
  const nombre = new Map(sim.base.actividades.map((a) => [a.edt, a.nombre]));
  const filas = [...sim.repo.filas.values()].sort((a, b) => a.seq - b.seq);
  const llamadas = [...sim.llamadas.values()].map((l) => ({ ...l, ms: Math.round(l.ms) }));

  const restricciones = filas.map((r) => {
    const c = comp.porId.get(r.id);
    return {
      id: r.id, actividad: r.actividad, nombre: r.actividad ? nombre.get(r.actividad) ?? "" : "", tipo: r.tipo,
      origen: claseOrigen(r.origen), descripcion: r.descripcion, responsable: r.responsable, zona: r.zona_id,
      escenario: r.escenario, creado: r.creadoSim, fecha_requerida: r.fecha_requerida, en_riesgo_desde: r.enRiesgoSim,
      liberada: r.liberadaSim, aprobacion: r.aprobacion, estado: r.estado, evidencias: r.evidencia.length,
      vencida_auto: c ? c.vencidaAuto : null, libera_manual: c?.liberaManual ?? null, vencida_manual: c ? c.vencidaManual : null,
      detencion_auto: c?.detencionAuto ?? null, detencion_manual: c?.detencionManual ?? null,
    };
  });

  const gantt = sim.base.actividades.map((a) => ({
    id: a.id, edt: a.edt, nombre: a.nombre, duracion: a.duracion, predecesoras: a.predecesoras, inicio: a.inicio, fin: a.fin,
    holgura: a.holgura, critica: a.critica, inicio_sim: sim.inicioSim.get(a.edt) ?? null, fin_sim: sim.finSim.get(a.edt) ?? null,
    atraso_dh: a.inicio && sim.inicioSim.get(a.edt) ? diasHabilesEntre(a.inicio, sim.inicioSim.get(a.edt)!) : null,
  }));

  const inventario = sim.necesidades.map((n) => ({
    actividad: n.actividad, nombre: n.descripcion, material: n.material, unidad: n.unidad, necesita: n.cantidad, stock: n.stock,
    reservado: n.reservado, faltante_inicial: n.faltante, desviado: n.desviado, plazo_dh: n.plazoDh, atraso_proveedor_dh: n.atrasoDh,
    parcial: n.parcial, revisada: n.revisadaSim, recibido: n.recibido, completa: n.completaSim, fecha: n.fecha, escenario: n.escenario,
  }));

  const volumen = {
    actividades: gantt.length,
    reuniones: sim.reuniones.length,
    restricciones: restricciones.length,
    compromisos: sim.reuniones.reduce((s, r) => s + r.compromisos, 0),
    movimientos: sim.movimientos.length,
    evidencias: sim.evidencias.length,
    mensajes: sim.mensajes.length,
    aprobaciones: sim.aprobaciones.length,
    necesidades: inventario.length,
    llamadasAgente: llamadas.reduce((s, l) => s + l.llamadas, 0),
  };

  return {
    generado: "Simulación ficticia · Obra A Edificio Mirador Los Aromos · uso exclusivo Hack CChC 2026",
    parametros: {
      config: { ...CONFIG_POR_DEFECTO, ...sim.cfg, desde: sim.desde, hasta: sim.hasta },
      escenarios: ESCENARIOS,
      mezclaSemanas: MEZCLA_SEMANAS,
      distribucionTipos: DISTRIBUCION_TIPOS,
      manual: MANUAL,
    },
    volumen,
    rendimiento: { msTotal: Math.round(msTotal), llamadas },
    eventos: sim.eventos,
    validacion,
    comparacion: { total: comp.total, semanas: comp.semanas },
    gantt,
    restricciones,
    reuniones: sim.reuniones,
    inventario,
    movimientos: sim.movimientos,
    evidencias: sim.evidencias,
    mensajes: sim.mensajes,
    aprobaciones: sim.aprobaciones,
  };
}

export type Exportacion = ReturnType<typeof exportar>;

export function resumenMd(x: Exportacion): string {
  const t = x.comparacion.total;
  const v = x.volumen;
  const c = x.parametros.config;
  const fila = (a: string, b: unknown, d: unknown) => `| ${a} | ${b ?? "—"} | ${d ?? "—"} |`;
  return [
    "# Simulación masiva · agente Restricciones",
    "",
    `Datos ficticios de la Obra A. Semilla ${c.semilla}, ${c.semanas} semanas (${c.desde} a ${c.hasta})${c.escenario ? `, escenario ${c.escenario}` : ", escenarios sorteados por semana"}.`,
    "Generado con `simulacion/simular.ts`; el Excel sale de `simulacion/excel.py`.",
    "",
    "## Volumen",
    "",
    "| Entidad | Cantidad |",
    "|---|---:|",
    ...Object.entries(v).map(([k, n]) => `| ${k} | ${n.toLocaleString("es-CL")} |`),
    "",
    `Tiempo total: ${(x.rendimiento.msTotal / 1000).toFixed(1)} s.`,
    "",
    "## Validación del agente",
    "",
    "| Regla | Valor | Resultado |",
    "|---|---:|---|",
    ...x.validacion.checks.map((k) => `| ${k.regla} | ${k.valor} | ${k.ok ? "✅" : "❌"} |`),
    "",
    `Inconsistencias inyectadas: ${Object.entries(x.validacion.inconsistenciasInyectadas).map(([k, n]) => `${k} ${n}`).join(", ") || "ninguna"}.`,
    "",
    "## Seguimiento manual vs Vigila2 (modelo experimental)",
    "",
    "Mismas restricciones y mismos tiempos de respuesta. En el modelo manual el faltante se detecta el día en que se necesita",
    `y una restricción pendiente se retoma cada semana con probabilidad ${x.parametros.manual.probSeguimientoSemanal}. **No es una medición de obra.**`,
    "",
    "| Indicador | Manual | Vigila2 |",
    "|---|---:|---:|",
    fila("Restricciones con fecha en el periodo", t.requeridas, t.requeridas),
    fila("PCR (% liberadas a tiempo)", t.pcrManual, t.pcrAuto),
    fila("Restricciones vencidas", t.vencidasManual, t.vencidasAuto),
    fila("Días hábiles de detención", t.detencionManual, t.detencionAuto),
    fila("Anticipación media del aviso (dh)", t.anticipacionManual, t.anticipacionAuto),
    fila("PPC simulado (% actividades listas al partir)", t.ppcManual, t.ppcAuto),
    fila(`Cierre medio de avisos de terreno (dh, ${t.avisos} avisos)`, t.cierreAvisoManual, t.cierreAvisoAuto),
    "",
    "PCR y PPC cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.",
    "",
  ].join("\n");
}
