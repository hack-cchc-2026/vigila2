import { z } from "npm:zod@3";
import type { Mission, Result } from "../../../contracts/mission.ts";
import { type DatosBodega, proyectar } from "../domain/shortages.ts";
import { respaldado } from "../domain/movements.ts";
import { consultar } from "../ai/tools.ts";
import { presentar } from "./proposals.ts";

const id = z.string().trim().min(1);
const Context = z.object({
  material: id.optional(),
  actividad: id.optional(),
  fecha: z.string().date().optional(),
  acopioId: id.optional(),
  movimientoId: id.optional(),
  prepararPedido: z.boolean().optional(),
  pregunta: id.max(1000).optional(),
});
const requests = new Set([
  "query_stock",
  "net_available",
  "forecast_shortages",
  "shortage_forecast",
  "weekly_meeting",
  "constraint_created",
  "prepare_order",
  "query",
]);
const events = new Set(["outbound_movement_confirmed", "delivery_note_received", "document_scanned", "voucher_recorded"]);
type Reply = Omit<Result, "caseId" | "agent">;

export async function resolve(mission: Mission, read: () => Promise<DatosBodega>): Promise<Reply> {
  const { caseId, request } = mission;
  const reference = `mission:${caseId}`;
  function pending(summary: string, status = "por_confirmar"): Reply {
    return {
      summary,
      data: { estado: status, preguntas: [summary] },
      evidence: [reference],
      humanAction: "none",
    };
  }
  if (!requests.has(request) && !events.has(request)) {
    return pending("Indica una operación válida de Bodega.");
  }
  const parsed = Context.safeParse(mission.context);
  if (!parsed.success) return pending("Revisa los identificadores y la fecha (AAAA-MM-DD).");
  const filter = parsed.data;
  if (events.has(request) && !filter.movimientoId) {
    return pending("Bodega: confirma la cantidad y vincula el movimiento con evidencia (movimientoId).");
  }
  let data: DatosBodega;
  try {
    data = await read();
  } catch {
    return pending("No pude verificar los datos de Bodega. Reintenta la consulta.", "sin_datos");
  }

  if (request === "query") {
    if (!filter.pregunta) return pending("¿Qué material o actividad quieres consultar?");
    const result = await consultar(filter.pregunta, data).catch(() => undefined);
    if (!result) return pending("No pude interpretar la consulta. Usa query_stock o forecast_shortages.");
    if (!result.evidence.length) result.evidence.push(reference);
    return presentar(result, false);
  }

  if (events.has(request)) {
    const movement = data.movimientos.find((m) => m.id === filter.movimientoId);
    const outbound = request === "outbound_movement_confirmed" || request === "voucher_recorded";
    if (
      !movement || !respaldado(movement) || (request !== "document_scanned" && outbound !== (movement.cantidad < 0)) ||
      (filter.material && movement.material !== filter.material) ||
      (filter.acopioId && movement.zone_id !== filter.acopioId)
    ) {
      return pending("Bodega: verifica el movimiento, su cantidad y la evidencia antes de recalcular.");
    }
    filter.material = movement.material;
    filter.fecha = undefined;
  }
  const stockOnly = request === "query_stock" || request === "net_available";
  const result = proyectar(data, filter, stockOnly);
  if (!result.evidence.length) result.evidence.push(reference);
  const askSignature = request === "prepare_order" ||
    (filter.prepararPedido === true && (events.has(request) || request === "weekly_meeting"));
  return presentar(result, askSignature);
}
