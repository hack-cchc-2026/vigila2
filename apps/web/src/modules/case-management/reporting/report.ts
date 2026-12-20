// Respuestas del agente a "¿cómo vamos?", por voz o por WhatsApp (modo demo, desde la historia de Libera).
// En vivo, la misma pregunta la responde supabase/functions/reporting con los datos de la base.
import { PASOS, SEMANA, ZONAS, approvalsThrough, parosHasta, type ZonaId } from "../../../demo/scenarios/libera";
import { estadoBodega } from "../../inventory";

const hh = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} HH`;

export function informeDelDia(paso: number, firmados: Record<number, boolean> = {}): string {
  const p = PASOS[paso];
  const r = SEMANA.restricciones[paso];
  const paros = parosHasta(paso);
  const abiertos = paros.filter((x) => x.abierto);
  const hhTotal = paros.reduce((s, x) => s + x.horas * x.personas, 0);
  const criticos = p.pines.filter((x) => x[3] === "c" || x[3] === "r");
  const pending = approvalsThrough(paso, firmados).filter((item) => !item.signed);
  return [
    `📋 Informe · ${p.chip}`,
    `• ${p.titulo}.`,
    `• Restricciones: ${r.total} en total, ${r.liberadas} liberadas, ${r.enRiesgo} en riesgo, ${r.vencidas} vencidas.`,
    `• ${estadoBodega(paso, firmados).resumen}`,
    `• Paros de la semana: ${paros.length} (${abiertos.length} abiertos), ${hh(hhTotal)} detenidas.`,
    criticos.length ? `• Ojo: ${criticos.map((x) => x[2]).join("; ")}.` : "• Sin riesgos críticos.",
    pending.length ? `• Pendiente de tu firma: ${pending.map((item) => item.action).join("; ")}.` : "• Nada pendiente de firma.",
  ].join("\n");
}

function zonaDe(texto: string): ZonaId | null {
  const t = texto.toLowerCase();
  if (/losa|p4|piso 4|cuarto/.test(t)) return "p4";
  if (/p3|piso 3|ducto|tercer/.test(t)) return "p3";
  if (/p2|piso 2|tabiquer|segundo/.test(t)) return "p2";
  if (/andamio|fachada/.test(t)) return "fach";
  if (/acopio|cemento|saco/.test(t)) return "acA";
  if (/fierro/.test(t)) return "acB";
  if (/bodega/.test(t)) return "bod";
  if (/bomba|hormig/.test(t)) return "bomba";
  return null;
}

/** Responde una pregunta en lenguaje natural con reglas simples (demo sin LLM). */
export function responder(pregunta: string, paso: number, firmados: Record<number, boolean> = {}): string {
  const t = pregunta.toLowerCase();
  const p = PASOS[paso];

  if (/informe|reporte|resumen del d[ií]a|parte/.test(t)) return informeDelDia(paso, firmados);

  if (/firm|pendiente|aprob/.test(t)) {
    const pend = approvalsThrough(paso, firmados).filter((item) => !item.signed);
    return pend.length ? `✍️ Tienes ${pend.length} por firmar: ${pend.map((item) => item.action).join("; ")}.` : "✅ No tienes nada pendiente de firma.";
  }

  if (/falta|jueves|stock|alcanza|material|cemento|sacos|bodega/.test(t)) {
    return estadoBodega(paso, firmados).resumen +
      (p.aprobacion?.includes("OC") && !firmados[paso] ? ` Pendiente: ${p.aprobacion}.` : "");
  }

  if (/paro|detenid|parad/.test(t)) {
    const paros = parosHasta(paso);
    if (!paros.length) return "✅ Sin paros esta semana.";
    return "⏸ Paros de la semana:\n" + paros.map((x) => `• ${ZONAS.find((z) => z.id === x.zona)!.nombre}: ${x.horas} h × ${x.personas} personas · ${x.causa}${x.abierto ? " (abierto)" : " (resuelto)"}`).join("\n");
  }

  const z = zonaDe(t);
  if (z) {
    const zona = ZONAS.find((q) => q.id === z)!;
    const pines = p.pines.filter((x) => x[0] === z);
    const paros = parosHasta(paso).filter((x) => x.zona === z && x.abierto);
    const estado = pines.some((x) => x[3] === "c" || x[3] === "r") ? "🔴" : pines.length ? "🟡" : "🟢";
    return [
      `${estado} ${zona.nombre}`,
      ...pines.map((x) => `• ${x[2]}`),
      ...paros.map((x) => `• Paro abierto: ${x.causa}`),
      !pines.length && !paros.length ? "• Sin restricciones ni paros." : "",
    ].filter(Boolean).join("\n");
  }

  if (/c[oó]mo vamos|c[oó]mo va|estado|qu[eé] tal|resumen/.test(t)) {
    const r = SEMANA.restricciones[paso];
    const rojos = p.pines.filter((x) => x[3] === "c" || x[3] === "r").map((x) => x[1]);
    return `${rojos.length ? "🟡" : "🟢"} ${p.titulo}. ${r.liberadas}/${r.total} restricciones liberadas. ${estadoBodega(paso, firmados).resumen}${rojos.length ? ` Atención: ${rojos.join(", ")}.` : ""}${p.aprobacion && !firmados[paso] ? ` Falta tu firma: ${p.aprobacion}.` : ""}`;
  }

  return "Puedo responder: «¿cómo vamos?», «informe del día», «¿qué falta para el jueves?», «¿qué tengo por firmar?», «¿hay paros?» o preguntar por una zona («¿cómo está la losa?»).";
}

/** En vivo: pregunta a la función `reporting` (datos de la base). Devuelve null si no hay Supabase configurado o falla. */
export async function preguntarEnVivo(pregunta: string): Promise<string | null> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anon) return null;
  try {
    const r = await fetch(`${url}/functions/v1/reporting`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}` },
      body: JSON.stringify({ question: pregunta }),
    });
    if (!r.ok) return null;
    const body = await r.json() as { text?: string; texto?: string };
    return body.text ?? body.texto ?? null;
  } catch {
    return null;
  }
}
export const hayVivo = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
