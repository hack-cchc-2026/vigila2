// Simulación · validación del agente y comparación «seguimiento manual» vs «Vigila2».
// La comparación es un MODELO con los supuestos de parametros.ts, no una medición de obra.
import { diasHabilesEntre, sumarDiasHabiles } from "../gantt.ts";
import { ROLES } from "../rules.ts";
import { evidenciaExterna } from "../constraints.ts";
import { Azar } from "./random.ts";
import { CONFIG_POR_DEFECTO, DISTRIBUCION_TIPOS, ESCENARIOS, MANUAL, MEZCLA_SEMANAS } from "./parameters.ts";
import type { RegRestriccion, Simulador } from "./simulator.ts";

function idsPropuesta(propuesta: unknown): string[] {
  const body = propuesta as { results?: { data?: { propuesta?: { restricciones?: string[] } }; datos?: { propuesta?: { restricciones?: string[] } } }[]; resultados?: { data?: { propuesta?: { restricciones?: string[] } }; datos?: { propuesta?: { restricciones?: string[] } } }[] } | null;
  const r = body?.results ?? body?.resultados ?? [];
  return r.flatMap((x) => x.data?.propuesta?.restricciones ?? x.datos?.propuesta?.restricciones ?? []);
}

function claseOrigen(origen: string): string {
  return origen.split(":")[0] || "otro";
}

// ─── invariantes ─────────────────────────────────────────────────────────────

export function validar(sim: Simulador) {
  const filas = [...sim.repo.filas.values()];
  // Firma: se verifica en cada transición a «liberada» (RepoSim.actualizar) y otra vez al final.
  const alFinal = filas.filter((r) => {
    if (r.estado !== "liberada") return false;
    const a = r.aprobacion ? sim.repo.aprobs.get(r.aprobacion) : undefined;
    return !a || a.decision !== "aprobada" || !idsPropuesta(a.propuesta).includes(r.id);
  }).map((r) => r.id);
  const liberadasSinFirma = [...new Set([...sim.liberacionesIndebidas.map((x) => x.id), ...alFinal])];

  const grupos = new Map<string, number>();
  for (const r of filas) {
    if (r.estado === "liberada") continue;
    const k = `${r.tipo}|${r.actividad}|${r.origen}`;
    grupos.set(k, (grupos.get(k) ?? 0) + 1);
  }
  const duplicadasAbiertas = [...grupos.values()].filter((n) => n > 1).length;

  // Propuestas duplicadas: una restricción con dos firmas pendientes a la vez.
  const porRestr = new Map<string, { fecha: string; decidido: string | null }[]>();
  for (const a of sim.aprobaciones) {
    for (const id of a.restricciones) {
      if (!porRestr.has(id)) porRestr.set(id, []);
      porRestr.get(id)!.push({ fecha: a.fecha, decidido: a.decidido });
    }
  }
  let propuestasDuplicadas = 0;
  for (const xs of porRestr.values()) {
    xs.sort((x, y) => x.fecha.localeCompare(y.fecha));
    for (let i = 1; i < xs.length; i++) if (!xs[i - 1].decidido || xs[i].fecha < xs[i - 1].decidido!) propuestasDuplicadas++;
  }

  const rolesFueraDeCatalogo = filas.filter((r) => !r.responsable || !ROLES.has(r.responsable)).length;
  const estadosInvalidos = filas.filter((r) => !["abierta", "en_riesgo", "liberada"].includes(r.estado)).length;
  const propuestasSinEvidencia = [...sim.repo.aprobs.values()].filter((a) =>
    (((a.propuesta as { results?: { evidence?: string[] }[]; resultados?: { evidence?: string[] }[] }).results
      ?? (a.propuesta as { resultados?: { evidence?: string[] }[] }).resultados ?? [])
      .some((r) => !evidenciaExterna(r.evidence ?? []).length))
  ).length;
  const llamadas = [...sim.llamadas.values()];
  const checks = [
    { regla: "Ninguna restricción se libera sin una aprobación firmada que la incluya (revisado al liberar)", valor: liberadasSinFirma.length, esperado: 0 },
    { regla: "No hay restricciones abiertas duplicadas (tipo + actividad + origen)", valor: duplicadasAbiertas, esperado: 0 },
    { regla: "No se piden dos firmas a la vez para la misma restricción", valor: propuestasDuplicadas, esperado: 0 },
    { regla: "Responsables solo por rol del catálogo (sin nombres)", valor: rolesFueraDeCatalogo, esperado: 0 },
    { regla: "Estados válidos (abierta, en_riesgo, liberada)", valor: estadosInvalidos, esperado: 0 },
    { regla: "Toda propuesta de liberación trae evidencia documental (no solo referencias internas)", valor: propuestasSinEvidencia, esperado: 0 },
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
// Reglas para que la comparación sea justa:
// - mismas restricciones, mismo trabajo del responsable y mismo tiempo de firma (el observado en Vigila2);
// - el mismo corte al final de la simulación para los dos modelos;
// - material: se evalúa contra el día en que se necesita (inicio de la actividad), en ambos modelos.

export interface Comparada {
  id: string;
  semana: string; // lunes de la fecha evaluada
  modelo: "material" | "responsable" | "igual";
  fecha: string; // fecha contra la que se evalúa
  liberaAuto: string | null;
  liberaManual: string | null;
  vencidaAuto: boolean;
  vencidaManual: boolean;
  atrasoAuto: number; // días hábiles después de la fecha evaluada (por restricción)
  atrasoManual: number;
  anticipacionAuto: number;
  anticipacionManual: number;
}

export function comparar(sim: Simulador) {
  const azar = new Azar(sim.cfg.semilla + 1);
  const finSim = sumarDiasHabiles(sim.hasta, 1);
  const corte = (x: string | null) => (x && x <= sim.hasta ? x : null);
  const firmaDh = (desde: string | null, hasta: string | null) =>
    desde && hasta ? Math.max(0, diasHabilesEntre(desde, hasta)) : 1;
  const semanasSinSeguimiento = (r: RegRestriccion) => {
    let n = 0;
    while (!azar.si(MANUAL.probSeguimientoSemanal) && n < 12) n++;
    return n + (r.noResponde ? 1 : 0);
  };
  const porId = new Map<string, Comparada>();
  const cierreAuto: number[] = [], cierreManual: number[] = [];

  for (const r of sim.repo.filas.values()) {
    const clase = claseOrigen(r.origen);
    const la = r.liberadaSim;

    // Avisos: imprevistos de frentes en curso; se miden por tiempo de cierre, no entran al PCR.
    if (clase === "aviso") {
      const lm = sumarDiasHabiles(r.creadoSim, semanasSinSeguimiento(r) * 5 + (r.respuestaDh ?? 0) + firmaDh(r.respuestaSim, la));
      cierreAuto.push(diasHabilesEntre(r.creadoSim, la ?? finSim));
      cierreManual.push(diasHabilesEntre(r.creadoSim, lm < finSim ? lm : finSim));
      continue;
    }

    let f = r.required_on;
    let lm: string | null = la;
    let modelo: Comparada["modelo"] = "igual";
    let anticipacionManual = f ? Math.max(0, diasHabilesEntre(r.creadoSim, f)) : 0;

    if (clase === "necesidades") {
      modelo = "material";
      const plan = sim.necesidades.find((n) => `necesidades:${n.clave}` === r.origen);
      if (plan) {
        f = plan.fecha; // día en que se necesita
        const faltan = plan.faltante + plan.desviado;
        anticipacionManual = 0; // sin seguimiento, el faltante se ve el día en que se necesita (proceso #4)
        lm = faltan > 0
          ? sumarDiasHabiles(f, plan.plazoDh + plan.atrasoDh + (plan.parcial ? 2 : 0) + firmaDh(plan.completaSim, la))
          : f; // cubierto: está disponible el día en que se necesita
      }
    } else if (clase === "reunion") {
      modelo = "responsable";
      lm = sumarDiasHabiles(r.creadoSim, semanasSinSeguimiento(r) * 5 + (r.respuestaDh ?? 0) + firmaDh(r.respuestaSim, la));
    }
    if (!f || f < sim.desde || f > sim.hasta) continue;

    const efA = la ?? finSim;
    const efM = corte(lm) ?? finSim;
    porId.set(r.id, {
      id: r.id,
      semana: sim.lunesDe(f),
      modelo,
      fecha: f,
      liberaAuto: la,
      liberaManual: corte(lm),
      vencidaAuto: efA > f,
      vencidaManual: efM > f,
      atrasoAuto: Math.max(0, diasHabilesEntre(f, efA)),
      atrasoManual: Math.max(0, diasHabilesEntre(f, efM)),
      anticipacionAuto: Math.max(0, diasHabilesEntre(r.creadoSim, f)),
      anticipacionManual,
    });
  }

  // Por actividad que parte en el periodo: PPC (lista al partir) y días de detención (espera real, sin sumar
  // restricciones simultáneas). Cuentan las restricciones del lookahead exigibles al inicio (fecha ≤ inicio).
  const restrPorAct = new Map<string, Comparada[]>();
  for (const c of porId.values()) {
    const act = sim.repo.filas.get(c.id)?.actividad;
    if (!act) continue;
    if (!restrPorAct.has(act)) restrPorAct.set(act, []);
    restrPorAct.get(act)!.push(c);
  }
  const porSemana = new Map<string, { total: number; auto: number; manual: number; detA: number; detM: number }>();
  for (const a of sim.base.actividades) {
    const ini = sim.inicioSim.get(a.edt);
    if (!ini || a.duracion === 0 || ini < sim.desde || ini > sim.hasta) continue;
    const cs = (restrPorAct.get(a.edt) ?? []).filter((c) => c.fecha <= ini);
    const espera = (k: "liberaAuto" | "liberaManual") =>
      Math.max(0, ...cs.map((c) => diasHabilesEntre(ini, c[k] ?? finSim)));
    const s = sim.lunesDe(ini);
    const w = porSemana.get(s) ?? { total: 0, auto: 0, manual: 0, detA: 0, detM: 0 };
    const eA = espera("liberaAuto"), eM = espera("liberaManual");
    w.total++;
    if (eA === 0) w.auto++;
    if (eM === 0) w.manual++;
    w.detA += eA;
    w.detM += eM;
    porSemana.set(s, w);
  }

  const r1 = (x: number) => Math.round(x * 10) / 10;
  const semanas = [...sim.escenarioSemana.keys()].sort().map((lunes, i) => {
    const cs = [...porId.values()].filter((c) => c.semana === lunes);
    const n = cs.length;
    const pct = (x: number) => (n ? r1((x / n) * 100) : null);
    const p = porSemana.get(lunes);
    return {
      semana: i + 1,
      lunes,
      escenario: sim.escenarioSemana.get(lunes)!,
      requeridas: n,
      pcrAuto: pct(cs.filter((c) => !c.vencidaAuto).length),
      pcrManual: pct(cs.filter((c) => !c.vencidaManual).length),
      vencidasAuto: cs.filter((c) => c.vencidaAuto).length,
      vencidasManual: cs.filter((c) => c.vencidaManual).length,
      detencionAuto: p?.detA ?? 0,
      detencionManual: p?.detM ?? 0,
      actividades: p?.total ?? 0,
      ppcAuto: p?.total ? r1((p.auto / p.total) * 100) : null,
      ppcManual: p?.total ? r1((p.manual / p.total) * 100) : null,
    };
  });

  const todas = [...porId.values()];
  const media = (xs: number[]) => (xs.length ? r1(xs.reduce((s, x) => s + x, 0) / xs.length) : 0);
  const tot = (k: "vencidaAuto" | "vencidaManual") => todas.filter((c) => c[k]).length;
  const acts = [...porSemana.values()].reduce(
    (s, p) => ({ total: s.total + p.total, auto: s.auto + p.auto, manual: s.manual + p.manual, detA: s.detA + p.detA, detM: s.detM + p.detM }),
    { total: 0, auto: 0, manual: 0, detA: 0, detM: 0 },
  );
  return {
    porId,
    semanas,
    total: {
      requeridas: todas.length,
      pcrAuto: todas.length ? r1(((todas.length - tot("vencidaAuto")) / todas.length) * 100) : null,
      pcrManual: todas.length ? r1(((todas.length - tot("vencidaManual")) / todas.length) * 100) : null,
      vencidasAuto: tot("vencidaAuto"),
      vencidasManual: tot("vencidaManual"),
      atrasoAuto: todas.reduce((s, c) => s + c.atrasoAuto, 0),
      atrasoManual: todas.reduce((s, c) => s + c.atrasoManual, 0),
      actividades: acts.total,
      detencionAuto: acts.detA,
      detencionManual: acts.detM,
      anticipacionAuto: media(todas.map((c) => c.anticipacionAuto)),
      anticipacionManual: media(todas.map((c) => c.anticipacionManual)),
      ppcAuto: acts.total ? r1((acts.auto / acts.total) * 100) : null,
      ppcManual: acts.total ? r1((acts.manual / acts.total) * 100) : null,
      avisos: cierreAuto.length,
      cierreAvisoAuto: media(cierreAuto),
      cierreAvisoManual: media(cierreManual),
    },
  };
}

// ─── exportación (para excel.ts y resumen.md) ────────────────────────────────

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
      origen: claseOrigen(r.origen), descripcion: r.descripcion, responsable: r.responsable, zona: r.zone_id,
      escenario: r.escenario, creado: r.creadoSim, required_on: r.required_on, en_riesgo_desde: r.enRiesgoSim,
      liberada: r.liberadaSim, aprobacion: r.aprobacion, estado: r.estado, evidencias: r.evidencia.length,
      vencida_auto: c ? c.vencidaAuto : null, libera_manual: c?.liberaManual ?? null, vencida_manual: c ? c.vencidaManual : null,
      atraso_auto: c?.atrasoAuto ?? null, atraso_manual: c?.atrasoManual ?? null,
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
    llamadasAgent: llamadas.reduce((s, l) => s + l.llamadas, 0),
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
    "Generado con `simulacion/simular.ts`; el Excel sale de `simulation/excel.ts`.",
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
    "| Regla | Valor | Result |",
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
    fila("Días-restricción de atraso (suma por restricción)", t.atrasoManual, t.atrasoAuto),
    fila(`Días hábiles de detención (espera de ${t.actividades} actividades al partir)`, t.detencionManual, t.detencionAuto),
    fila("Anticipación media del aviso (dh)", t.anticipacionManual, t.anticipacionAuto),
    fila("PPC simulado (% actividades listas al partir)", t.ppcManual, t.ppcAuto),
    fila(`Cierre medio de avisos de terreno (dh, ${t.avisos} avisos)`, t.cierreAvisoManual, t.cierreAvisoAuto),
    "",
    "PCR, PPC y detención cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.",
    "Material se evalúa contra el día en que se necesita. Mismo tiempo de firma y mismo corte final en los dos modelos.",
    "",
  ].join("\n");
}
