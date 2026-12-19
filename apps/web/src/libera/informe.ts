// Respuestas del agente a "¿cómo vamos?", por voz o por WhatsApp (modo demo, desde la historia de Libera).
// En vivo, la misma pregunta la responde supabase/functions/informe con los datos de la base.
import { PASOS, PEDIDO_CEMENTO, SEMANA, ZONAS, parosHasta, type ZonaId } from "./datos";

const hh = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} HH`;

export function informeDelDia(paso: number): string {
  const p = PASOS[paso];
  const r = SEMANA.restricciones[paso];
  const paros = parosHasta(paso);
  const abiertos = paros.filter((x) => x.abierto);
  const hhTotal = paros.reduce((s, x) => s + x.horas * x.personas, 0);
  const criticos = p.pines.filter((x) => x[3] === "c" || x[3] === "r");
  return [
    `📋 Informe · ${p.chip}`,
    `• ${p.titulo}.`,
    `• Restricciones: ${r.total} en total, ${r.liberadas} liberadas, ${r.enRiesgo} en riesgo, ${r.vencidas} vencidas.`,
    `• Cemento losa P4: ${p.stock} de ${PEDIDO_CEMENTO} sacos${p.stock >= PEDIDO_CEMENTO ? " ✅" : ` (faltan ${PEDIDO_CEMENTO - p.stock})`}.`,
    `• Paros de la semana: ${paros.length} (${abiertos.length} abiertos), ${hh(hhTotal)} detenidas.`,
    criticos.length ? `• Ojo: ${criticos.map((x) => x[2]).join("; ")}.` : "• Sin riesgos críticos.",
    p.aprobacion ? `• Pendiente de tu firma: ${p.aprobacion}.` : "• Nada pendiente de firma.",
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

  if (/informe|reporte|resumen del d[ií]a|parte/.test(t)) return informeDelDia(paso);

  if (/firm|pendiente|aprob/.test(t)) {
    const pend = PASOS.slice(0, paso + 1).map((q, i) => ({ q, i })).filter(({ q, i }) => q.aprobacion && !firmados[i]);
    return pend.length ? `✍️ Tienes ${pend.length} por firmar: ${pend.map(({ q }) => q.aprobacion).join("; ")}.` : "✅ No tienes nada pendiente de firma.";
  }

  if (/falta|jueves|stock|alcanza|material/.test(t)) {
    const falta = PEDIDO_CEMENTO - p.stock;
    return falta > 0
      ? `🧱 Para el hormigonado del jueves faltan ${falta} sacos de cemento (hay ${p.stock} de ${PEDIDO_CEMENTO}). ${p.aprobacion?.includes("OC") ? "La OC de 40 sacos espera tu firma." : ""}`.trim()
      : `✅ El cemento alcanza: hay ${p.stock} sacos y se necesitan ${PEDIDO_CEMENTO}.`;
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
    return `${rojos.length ? "🟡" : "🟢"} ${p.titulo}. ${r.liberadas}/${r.total} restricciones liberadas. Cemento ${p.stock}/${PEDIDO_CEMENTO}.${rojos.length ? ` Atención: ${rojos.join(", ")}.` : ""}${p.aprobacion && !firmados[paso] ? ` Falta tu firma: ${p.aprobacion}.` : ""}`;
  }

  return "Puedo responder: «¿cómo vamos?», «informe del día», «¿qué falta para el jueves?», «¿qué tengo por firmar?», «¿hay paros?» o preguntar por una zona («¿cómo está la losa?»).";
}

/** En vivo: pregunta a la función `informe` (datos de la base). Devuelve null si no hay Supabase configurado o falla. */
export async function preguntarEnVivo(pregunta: string): Promise<string | null> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anon) return null;
  try {
    const r = await fetch(`${url}/functions/v1/informe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}` },
      body: JSON.stringify({ pregunta }),
    });
    if (!r.ok) return null;
    return ((await r.json()) as { texto?: string }).texto ?? null;
  } catch {
    return null;
  }
}
export const hayVivo = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
