// Node CLI for the simulation JSON. The agent and simulator do not import this module.
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import {
  addReportChart, letter, makeFormula, percent, reportWorkbook, setCell, setColumnWidths,
  setComment, sheetNames, workbookToBytes, type Worksheet,
} from "../../../../../../scripts/workbook.ts";
import type { Exportacion as Simulation } from "./results.ts";

const notice = "DOCUMENTO FICTICIO · simulación para el Hack CChC 2026 · no son datos de una obra real";
const fraction = (value: number | null) => value == null ? null : percent(value);
type Report = ReturnType<typeof reportWorkbook>;
type Total = Simulation["comparacion"]["total"];

function dataSheets({ table }: Report, data: Simulation) {
  table("Gantt", "Carta Gantt de la Obra A con avance simulado", notice, data.gantt, [
    ["id", "ID", 6], ["edt", "EDT", 8], ["nombre", "Actividad", 52], ["duracion", "Dur. (dh)", 9],
    ["predecesoras", "Predecesoras", 16], ["inicio", "Inicio base", 12, "date"], ["fin", "Fin base", 12, "date"],
    ["holgura", "Holgura (dh)", 11], ["critica", "Crítica", 8], ["inicio_sim", "Inicio simulado", 14, "date"],
    ["fin_sim", "Fin simulado", 13, "date"], ["atraso_dh", "Atraso (dh)", 10],
  ]);
  const constraints = table("Restricciones", "Registro de restricciones (creadas por el agente)", notice, data.restricciones, [
    ["id", "ID", 9], ["actividad", "EDT", 8], ["nombre", "Actividad", 38], ["tipo", "Tipo", 15],
    ["origen", "Origen", 12], ["descripcion", "Descripción", 70], ["responsable", "Responsable (rol)", 16],
    ["zona", "Zona", 9], ["escenario", "Escenario", 13], ["creado", "Creada", 11, "date"],
    ["required_on", "Fecha requerida", 14, "date"], ["en_riesgo_desde", "En riesgo desde", 14, "date"],
    ["liberada", "Liberada", 11, "date"], ["aprobacion", "Aprobación", 10], ["estado", "Estado final", 11],
    ["evidencias", "N° evidencias", 11], ["vencida_auto", "Vencida (Vigila2)", 14],
    ["libera_manual", "Liberaría (manual)", 15, "date"], ["vencida_manual", "Vencida (manual)", 14],
    ["atraso_auto", "Atraso Vigila2 (dh)", 12], ["atraso_manual", "Atraso manual (dh)", 12],
  ]);
  table("Reuniones", "Reuniones semanales (lookahead de 2 semanas)", notice, data.reuniones, [
    ["semana", "Semana", 8], ["fecha", "Fecha", 11, "date"], ["escenario", "Escenario", 13],
    ["actividades", "Actividades en ventana", 12], ["listas", "Actividades listas", 11],
    ["compromisos", "Compromisos", 12], ["invalidos", "Inválidos", 10], ["creadas", "Restricciones creadas", 12],
    ["pendientes", "Pendientes", 11], ["enRiesgo", "En riesgo", 10], ["vencidas", "Vencidas", 10], ["escaladas", "Escaladas", 10],
  ]);
  table("Inventario", "Necesidades de material, stock y faltantes por actividad", notice, data.inventario, [
    ["actividad", "EDT", 8], ["nombre", "Actividad", 40], ["material", "Material", 24], ["unidad", "Unidad", 7],
    ["necesita", "Necesita", 10], ["stock", "Stock", 9], ["reservado", "Reservado", 10],
    ["faltante_inicial", "Faltante inicial", 10], ["desviado", "Desviado sin vale", 10], ["plazo_dh", "Plazo (dh)", 9],
    ["atraso_proveedor_dh", "Atraso proveedor (dh)", 11], ["parcial", "Entrega parcial", 9],
    ["revisada", "Revisada", 11, "date"], ["recibido", "Recibido (faltante)", 10], ["completa", "Completa", 11, "date"],
    ["fecha", "Fecha necesidad", 12, "date"], ["escenario", "Escenario", 13],
  ]);
  table("Movimientos", "Entradas (guías), salidas (vales) y desvíos sin vale", notice, data.movimientos, [
    ["id", "ID", 11], ["fecha", "Fecha", 11, "date"], ["tipo", "Tipo", 9], ["material", "Material", 24],
    ["cantidad", "Cantidad", 9], ["unidad", "Unidad", 7], ["actividad", "EDT", 8], ["zona", "Zona", 9],
    ["documento", "Documento", 13], ["registrado", "Registrado", 10],
  ]);
  table("Evidencias", "Evidencia documental simulada (guías, vales, RDI, permisos, fotos)", notice, data.evidencias, [
    ["id", "ID", 9], ["fecha", "Fecha", 11, "date"], ["tipo", "Tipo", 12], ["documento", "Documento", 16],
    ["actividad", "EDT", 8], ["restriccion", "Restricción", 11], ["suficiente", "Suficiente", 10],
  ]);
  table("Comunicaciones", "Preguntas, recordatorios, respuestas y firmas (WhatsApp y web, simulados)", notice, data.mensajes, [
    ["id", "ID", 10], ["fecha", "Fecha", 11, "date"], ["canal", "Canal", 10], ["rol", "Rol", 16],
    ["tipo", "Tipo", 12], ["texto", "Texto", 110],
  ]);
  table("Aprobaciones", "Propuestas de liberación firmadas por el jefe de obra (simulado)", notice, data.aprobaciones, [
    ["id", "ID", 9], ["fecha", "Pedida", 11, "date"], ["decidido", "Decidida", 11, "date"], ["decision", "Decisión", 11],
    ["ronda", "Ronda", 7], ["restricciones", "Restricciones", 30], ["summary", "Propuesta", 100],
  ]);
  const comparison = table("Comparación", "Seguimiento manual vs Vigila2 por semana (modelo experimental)", notice, data.comparacion.semanas, [
    ["semana", "Semana", 8], ["lunes", "Lunes", 11, "date"], ["escenario", "Escenario", 13],
    ["requeridas", "Restricciones con fecha", 12], ["pcrAuto", "PCR Vigila2", 11, "percent"],
    ["pcrManual", "PCR manual", 11, "percent"], ["vencidasAuto", "Vencidas Vigila2", 11],
    ["vencidasManual", "Vencidas manual", 11], ["detencionAuto", "Detención Vigila2 (dh, por actividad)", 13],
    ["detencionManual", "Detención manual (dh, por actividad)", 13], ["actividades", "Actividades que parten", 12],
    ["ppcAuto", "PPC Vigila2", 11, "percent"], ["ppcManual", "PPC manual", 11, "percent"],
  ]);
  return { constraints, comparison };
}

function totals({ styles }: Report, ws: Worksheet, weeks: number) {
  const end = weeks + 4;
  const total = end + 2;
  setCell(ws, total, 1, "Total", styles.bold);
  for (const index of [4, 7, 8, 9, 10, 11]) {
    const col = letter(index);
    setCell(ws, total, index, makeFormula(`SUM(${col}5:${col}${end})`), styles.bold);
  }
  setCell(ws, total, 5, makeFormula(`IFERROR(1-G${total}/D${total},"")`), styles.percent);
  setCell(ws, total, 6, makeFormula(`IFERROR(1-H${total}/D${total},"")`), styles.percent);
  setCell(ws, total + 2, 1, "Modelo experimental: mismas restricciones y tiempos de respuesta; en el manual el faltante se detecta el día en que se necesita y lo pendiente se retoma cada semana con la probabilidad de Parámetros. No es una medición.", styles.note);
}

function dashboard(
  { row, styles }: Report, ws: Worksheet, data: Simulation,
  { constraints, comparison }: ReturnType<typeof dataSheets>, hasProfiles: boolean,
) {
  const config = data.parametros.config;
  setColumnWidths(ws, [36, 14, 12, 16, 16, 8, 62, 14, 12]);
  setCell(ws, 3, 1, `Semilla ${config.semilla} · ${config.semanas} semanas (${config.desde} a ${config.hasta}) · ver hoja Parámetros`, styles.note);
  setCell(ws, 5, 1, "Indicadores del agente (fórmulas sobre la hoja Restricciones)", styles.bold);
  const range = constraints.range;
  const status = range("estado");
  const auto = range("vencida_auto");
  const manual = range("vencida_manual");
  const kpis: [string, string, number][] = [
    ["Restricciones registradas", `COUNTA(${range("id")})`, styles.kpi],
    ["Liberadas con firma", `COUNTIF(${status},"liberada")`, styles.kpi],
    ["Abiertas al cierre", `COUNTIF(${status},"abierta")+COUNTIF(${status},"en_riesgo")`, styles.kpi],
    ["Pasaron por «en riesgo»", `COUNT(${range("en_riesgo_desde")})`, styles.kpi],
    ["PCR Vigila2 (liberadas a tiempo)", `IFERROR(COUNTIF(${auto},"No")/COUNTA(${auto}),"")`, styles.kpiPercent],
    ["PCR manual (modelo)", `IFERROR(COUNTIF(${manual},"No")/COUNTA(${manual}),"")`, styles.kpiPercent],
    ["Días-restricción de atraso Vigila2", `SUM(${range("atraso_auto")})`, styles.kpiCount],
    ["Días-restricción de atraso manual", `SUM(${range("atraso_manual")})`, styles.kpiCount],
  ];
  kpis.forEach(([name, formula, style], i) => {
    setCell(ws, i + 6, 1, name, styles.normal);
    setCell(ws, i + 6, 2, makeFormula(formula), style);
  });
  setCell(ws, 17, 1, "Restricciones por tipo", styles.bold);
  row(ws, 18, ["Tipo", "Total", "Liberadas", "Vencidas (Vigila2)", "Vencidas (manual)"], styles.header);
  const types = Object.keys(data.parametros.distribucionTipos);
  types.forEach((name, i) => {
    const match = `${range("tipo")},A${i + 19}`;
    row(ws, i + 19, [
      name, makeFormula(`COUNTIF(${match})`), makeFormula(`COUNTIFS(${match},${status},"liberada")`),
      makeFormula(`COUNTIFS(${match},${auto},"Sí")`), makeFormula(`COUNTIFS(${match},${manual},"Sí")`),
    ]);
  });
  const end = 18 + types.length;
  row(ws, end + 1, ["Total", ...["B", "C", "D", "E"].map(col => makeFormula(`SUM(${col}19:${col}${end})`))], styles.bold);
  setCell(ws, 5, 7, "Volumen simulado", styles.bold);
  Object.entries(data.volumen).forEach(([name, value], i) => {
    setCell(ws, i + 6, 7, name, styles.normal);
    setCell(ws, i + 6, 8, value, styles.count);
  });
  setCell(ws, 18, 7, "Validación del agente", styles.bold);
  data.validacion.checks.forEach((check, i) => {
    setCell(ws, i + 19, 7, check.regla, styles.normal);
    setCell(ws, i + 19, 8, check.ok ? "OK" : `FALLA (${check.valor})`, styles.bold);
  });
  setCell(ws, 27, 7, "Manual vs Vigila2 (modelo experimental, no medición)", styles.bold);
  row(ws, 28, ["Indicador", "Manual", "Vigila2"], styles.header, 7);
  const t = data.comparacion.total;
  const metrics: [string, number | null, number | null, number][] = [
    ["PPC simulado", fraction(t.ppcManual), fraction(t.ppcAuto), styles.percent],
    ["Días de detención (por actividad)", t.detencionManual, t.detencionAuto, styles.count],
    ["Anticipación media del aviso (dh)", t.anticipacionManual, t.anticipacionAuto, styles.decimal],
    ["Restricciones vencidas", t.vencidasManual, t.vencidasAuto, styles.count],
    ["Cierre medio de avisos (dh)", t.cierreAvisoManual, t.cierreAvisoAuto, styles.decimal],
  ];
  metrics.forEach(([name, manualValue, autoValue, style], i) => {
    setCell(ws, i + 29, 7, name, styles.normal);
    row(ws, i + 29, [manualValue, autoValue], style, 8);
  });
  setComment(ws, { ref: "G29", author: "Vigila2", text: "Calculado por el simulador (results.ts). Supuestos en la hoja Parámetros." });
  if (hasProfiles) setCell(ws, 36, 7, "Perfiles de volumen (ver hoja Perfiles)", styles.bold);
  addReportChart(ws, "A38", "line", "PCR semanal: Vigila2 vs manual (modelo)", comparison.range("semana"), [
    { title: "'Comparación'!$E$4", range: comparison.range("pcrAuto") },
    { title: "'Comparación'!$F$4", range: comparison.range("pcrManual") },
  ]);
  addReportChart(ws, "G38", "bar", "Restricciones por tipo", `Dashboard!$A$19:$A$${end}`, [
    { title: "Dashboard!$B$18", range: `Dashboard!$B$19:$B$${end}` },
  ]);
}

function parameters({ sheet, row, styles }: Report, params: Simulation["parametros"]) {
  const ws = sheet("Parámetros", "Parámetros de la simulación (hipótesis, no mediciones)",
    "Se validan en terreno con las preguntas 1, 2 y 4 de ideas/vigila2-example/4-Propuesta/VALIDACION-Y-VACIOS.md");
  setCell(ws, 3, 1, "Texto azul = valor de entrada. Para cambiarlos, edita simulation/parameters.ts y vuelve a simular.", styles.note);
  let index = 5;
  function entries(label: string, values: Record<string, string | number>, style = styles.input) {
    setCell(ws, index, 1, label, styles.bold);
    for (const [name, value] of Object.entries(values)) {
      setCell(ws, ++index, 1, name, styles.normal);
      setCell(ws, index, 2, value, style);
    }
    index += 2;
  }
  entries("Configuración", params.config);
  setCell(ws, index, 1, "Escenarios", styles.bold);
  const scenarios = params.escenarios;
  const keys = Object.keys(scenarios.normal).filter(key => key !== "descripcion") as (keyof typeof scenarios.normal)[];
  row(ws, ++index, ["Escenario", "Peso semanal", "Descripción", ...keys], styles.header);
  for (const name of Object.keys(scenarios) as (keyof typeof scenarios)[]) {
    const scenario = scenarios[name];
    setCell(ws, ++index, 1, name, styles.normal);
    setCell(ws, index, 2, params.mezclaSemanas[name], styles.weight);
    setCell(ws, index, 3, scenario.descripcion, styles.normal);
    row(ws, index, keys.map(key => {
      const value = scenario[key];
      return Array.isArray(value) ? value.join("–") : value;
    }), styles.input, 4);
  }
  index += 2;
  entries("Distribución de tipos (compromisos de reunión)", params.distribucionTipos, styles.weight);
  entries("Modelo manual (línea base)", params.manual);
  setColumnWidths(ws, [40, 14, 60, ...keys.map(() => 14)]);
}

function validation({ sheet, row, styles }: Report, data: Simulation) {
  const ws = sheet("Validación", "Validación del agente Restricciones",
    "Invariantes revisadas sobre toda la simulación (límites no negociables de AGENTS.md)");
  setColumnWidths(ws, [70, 14, 14, 14, 14, 14]);
  let index = 4;
  row(ws, index, ["Regla", "Valor", "Esperado", "Result"], styles.header);
  for (const check of data.validacion.checks) {
    row(ws, ++index, [check.regla, check.valor, check.esperado, check.ok ? "OK" : "FALLA"]);
  }
  setCell(ws, index += 2, 1, "Inconsistencias inyectadas (el agente debe resistirlas)", styles.bold);
  for (const entry of Object.entries(data.validacion.inconsistenciasInyectadas)) row(ws, ++index, entry);
  setCell(ws, index += 2, 1, "Llamadas al agente", styles.bold);
  row(ws, ++index, ["Pedido", "Llamadas", "Errores", "Propuestas de liberación", "Sin evidencia", "ms"], styles.header);
  for (const call of data.rendimiento.llamadas) {
    row(ws, ++index, [call.request, call.llamadas, call.errores, call.propuestas, call.sinEvidencia, call.ms]);
  }
  setCell(ws, index += 2, 1, "Eventos emitidos", styles.bold);
  for (const entry of Object.entries(data.eventos)) row(ws, ++index, entry);
}

function profiles({ sheet, row, styles }: Report, bulk: Simulation, realistic: Simulation) {
  const ws = sheet("Perfiles", "Perfiles de volumen: masivo (estrés) vs realista",
    "El Gantt tiene 113 actividades: con 3.000 compromisos cada una carga ~30 restricciones y el PPC queda bajo por construcción. El perfil realista deja ~6 por actividad.");
  setColumnWidths(ws, [36, 14, 14]);
  let index = 4;
  row(ws, index, ["Indicador", "Masivo", "Realista"], styles.header);
  for (const key of Object.keys(bulk.volumen) as (keyof Simulation["volumen"])[]) {
    setCell(ws, ++index, 1, `Volumen · ${key}`, styles.normal);
    row(ws, index, [bulk.volumen[key], realistic.volumen[key]], styles.count, 2);
  }
  const metrics: [keyof Total, number][] = [
    ["pcrManual", styles.percent], ["pcrAuto", styles.percent],
    ["vencidasManual", styles.count], ["vencidasAuto", styles.count],
    ["atrasoManual", styles.count], ["atrasoAuto", styles.count],
    ["detencionManual", styles.count], ["detencionAuto", styles.count],
    ["ppcManual", styles.percent], ["ppcAuto", styles.percent],
    ["cierreAvisoManual", styles.decimal], ["cierreAvisoAuto", styles.decimal],
  ];
  for (const [key, style] of metrics) {
    setCell(ws, ++index, 1, key, styles.normal);
    row(ws, index, [bulk, realistic].map(profile => {
      const value = profile.comparacion.total[key];
      return style === styles.percent ? fraction(value) : value;
    }), style, 2);
  }
}

async function load(path: string): Promise<Simulation> {
  return JSON.parse(await readFile(path, "utf8"));
}

const { positionals, values } = parseArgs({ allowPositionals: true, options: { realista: { type: "string" } } });
if (positionals.length !== 2) throw new Error("Uso: node excel.ts simulacion.json salida.xlsx [--realista simulacion.json]");
const [source, target] = positionals;
const data = await load(source);
const report = reportWorkbook();
const first = report.sheet("Dashboard", "Vigila2 · Agent Restricciones · simulación masiva de la Obra A", notice);
const tables = dataSheets(report, data);
totals(report, tables.comparison.ws, data.comparacion.semanas.length);
parameters(report, data.parametros);
validation(report, data);
if (values.realista) profiles(report, data, await load(values.realista));
dashboard(report, first, data, tables, !!values.realista);
await writeFile(target, await workbookToBytes(report.book));
console.log(`${target} · ${sheetNames(report.book).length} hojas`);
