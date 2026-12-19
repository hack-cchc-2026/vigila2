import { z } from "npm:zod@3";
import type { Mision, Resultado } from "../../_shared/contrato.ts";
import { type DatosBodega, proyectar } from "../dominio/faltantes.ts";
import { respaldado } from "../dominio/movimientos.ts";
import { consultar } from "../ia/herramientas.ts";
import { presentar } from "./propuestas.ts";

const id = z.string().trim().min(1);
const Contexto = z.object({
  material: id.optional(),
  actividad: id.optional(),
  fecha: z.string().date().optional(),
  acopioId: id.optional(),
  movimientoId: id.optional(),
  prepararPedido: z.boolean().optional(),
  pregunta: id.max(1000).optional(),
});
const pedidos = new Set([
  "consultar_stock",
  "disponible_neto",
  "proyectar_faltantes",
  "faltante_previsto",
  "reunion_semanal",
  "restriccion_creada",
  "preparar_pedido",
  "consulta",
]);
const eventos = new Set(["salida_confirmada", "guia_recibida", "documento_escaneado", "vale_registrado"]);
type Respuesta = Omit<Resultado, "casoId" | "agente">;

export async function resolver(mision: Mision, leer: () => Promise<DatosBodega>): Promise<Respuesta> {
  const { casoId, pedido } = mision;
  const referencia = `mision:${casoId}`;
  function pendiente(resumen: string, estado = "por_confirmar"): Respuesta {
    return {
      resumen,
      datos: { estado, preguntas: [resumen] },
      evidencia: [referencia],
      requierePersona: false,
    };
  }
  if (!pedidos.has(pedido) && !eventos.has(pedido)) {
    return pendiente("Indica una operación válida de Bodega.");
  }
  const contexto = Contexto.safeParse(mision.contexto);
  if (!contexto.success) return pendiente("Revisa los identificadores y la fecha (AAAA-MM-DD).");
  const filtro = contexto.data;
  if (eventos.has(pedido) && !filtro.movimientoId) {
    return pendiente("Bodega: confirma la cantidad y vincula el movimiento con evidencia (movimientoId).");
  }
  let datos: DatosBodega;
  try {
    datos = await leer();
  } catch {
    return pendiente("No pude verificar los datos de Bodega. Reintenta la consulta.", "sin_datos");
  }

  if (pedido === "consulta") {
    if (!filtro.pregunta) return pendiente("¿Qué material o actividad quieres consultar?");
    const r = await consultar(filtro.pregunta, datos).catch(() => undefined);
    if (!r) return pendiente("No pude interpretar la consulta. Usa consultar_stock o proyectar_faltantes.");
    if (!r.evidencia.length) r.evidencia.push(referencia);
    return presentar(r, false);
  }

  if (eventos.has(pedido)) {
    // Un escaneo no equivale a una recepción. La cantidad procede de la base.
    const m = datos.movimientos.find((m) => m.id === filtro.movimientoId);
    const salida = pedido === "salida_confirmada" || pedido === "vale_registrado";
    if (
      !m || !respaldado(m) || (pedido !== "documento_escaneado" && salida !== (m.cantidad < 0)) ||
      (filtro.material && m.material !== filtro.material) ||
      (filtro.acopioId && m.zona_id !== filtro.acopioId)
    ) {
      return pendiente("Bodega: verifica el movimiento, su cantidad y la evidencia antes de recalcular.");
    }
    filtro.material = m.material;
    // La fecha del documento no limita las actividades futuras.
    filtro.fecha = undefined;
  }
  const soloStock = pedido === "consultar_stock" || pedido === "disponible_neto";
  const r = proyectar(datos, filtro, soloStock);
  if (!r.evidencia.length) r.evidencia.push(referencia);
  const solicitarFirma = pedido === "preparar_pedido" ||
    (filtro.prepararPedido === true && (eventos.has(pedido) || pedido === "reunion_semanal"));
  return presentar(r, solicitarFirma);
}
