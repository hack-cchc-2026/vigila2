import { asignar } from "../../../../../supabase/functions/_shared/modules/inventory/domain/reservations";
import { PASOS, PEDIDO_CEMENTO } from "../../demo/scenarios/libera";

export const pasoConteo = PASOS.findIndex((p) => p.chip === "Conteo");

// La historia muestra el conteo observado en 3D. Solo una persona valida la salida.
export function estadoBodega(paso: number, firmados: Record<number, boolean>) {
  const p = PASOS[paso];
  const pendiente = firmados[pasoConteo] ? 0 : p.salidaObservada ?? 0;
  const confirmado = p.stock + pendiente;
  const cubierto = p.consumido ? PEDIDO_CEMENTO : p.stock;
  const { faltan } = asignar(cubierto, PEDIDO_CEMENTO);
  const porcentaje = Math.min(100, Math.round(cubierto * 100 / PEDIDO_CEMENTO));
  const estado: "revisar" | "riesgo" | "cubierto" = pendiente ? "revisar" : faltan ? "riesgo" : "cubierto";
  const mensaje = p.consumido ? `Losa terminada · quedan ${p.stock} sacos`
    : pendiente ? `Salida por confirmar · ${pendiente} sacos`
    : faltan ? `Faltan ${faltan} sacos` : "Material suficiente";
  const resumen = p.consumido ? `Losa P4 terminada. Se usaron ${PEDIDO_CEMENTO} sacos y quedan ${p.stock}.`
    : pendiente ? `Hay ${confirmado} sacos confirmados. Si se confirma la salida de ${pendiente}, quedarían ${p.stock} y faltarían ${faltan} para la losa P4.`
    : `Cemento para la losa P4: ${confirmado} de ${PEDIDO_CEMENTO} sacos. ${mensaje}.`;
  return { pendiente, confirmado, proyectado: p.stock, porcentaje, faltan, estado, mensaje, resumen };
}

export type EstadoBodega = ReturnType<typeof estadoBodega>;
