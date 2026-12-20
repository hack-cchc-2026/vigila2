import { asignar } from "../../../../../supabase/functions/_shared/modules/inventory/domain/reservations";
import { STEPS, CEMENT_ORDER } from "../../demo/scenarios/libera";

export const pasoConteo = STEPS.findIndex((p) => p.chip === "Conteo");

// La historia muestra el conteo observado en 3D. Solo una persona valida la salida.
export function estadoBodega(paso: number, firmados: Record<number, boolean>) {
  const p = STEPS[paso];
  const pendiente = firmados[pasoConteo] ? 0 : p.observedExit ?? 0;
  const confirmado = p.stock + pendiente;
  const cubierto = p.consumed ? CEMENT_ORDER : p.stock;
  const { faltan } = asignar(cubierto, CEMENT_ORDER);
  const porcentaje = Math.min(100, Math.round(cubierto * 100 / CEMENT_ORDER));
  const estado: "revisar" | "riesgo" | "cubierto" = pendiente ? "revisar" : faltan ? "riesgo" : "cubierto";
  const mensaje = p.consumed ? `Losa terminada · quedan ${p.stock} sacos`
    : pendiente ? `Salida por confirmar · ${pendiente} sacos`
    : faltan ? `Faltan ${faltan} sacos` : "Material suficiente";
  const resumen = p.consumed ? `Losa P4 terminada. Se usaron ${CEMENT_ORDER} sacos y quedan ${p.stock}.`
    : pendiente ? `Hay ${confirmado} sacos confirmados. Si se confirma la salida de ${pendiente}, quedarían ${p.stock} y faltarían ${faltan} para la losa P4.`
    : `Cemento para la losa P4: ${confirmado} de ${CEMENT_ORDER} sacos. ${mensaje}.`;
  return { pendiente, confirmado, proyectado: p.stock, porcentaje, faltan, estado, mensaje, resumen };
}

export type EstadoBodega = ReturnType<typeof estadoBodega>;
