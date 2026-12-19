import { z } from "npm:zod@3";
import { db } from "../../_shared/supabase.ts";
import type { DatosBodega } from "../dominio/faltantes.ts";

const fila = z.object({
  id: z.string().min(1),
  material: z.string().trim().min(1),
  zona_id: z.string().nullable(),
});
const instante = z.string().datetime({ offset: true });
const cantidad = z.number().finite();
const inventario = fila.extend({
  unidad: z.string().trim().min(1),
  stock: cantidad.nonnegative(),
  reservado: cantidad.nonnegative(),
  actualizado: instante,
});
const necesidad = fila.extend({
  actividad: z.string().min(1),
  descripcion: z.string(),
  fecha: z.string().date(),
  cantidad: cantidad.nullable(),
});
const movimiento = fila.extend({
  cantidad,
  origen: z.enum(["guia", "vale", "camara", "qr", "manual"]),
  confirmado: z.boolean(),
  evidencia: z.array(z.string()),
  creado: instante,
});

// Nunca proyectar con una página incompleta de PostgREST.
async function leer<T>(cliente: ReturnType<typeof db>, tabla: string, esquema: z.ZodType<T>) {
  const filas: T[] = [];
  const corte = new Date().toISOString();
  let total: number | undefined;
  while (true) {
    const consulta = cliente.from(tabla).select("*", { count: "exact" }).order("id");
    if (tabla === "movimientos") consulta.eq("confirmado", true).lte("creado", corte);
    const { data, error, count } = await consulta.range(filas.length, filas.length + 499);
    if (error || !data || count === null) throw new Error(`No se pudo leer ${tabla}`);
    total ??= count;
    if (total !== count) throw new Error(`Cambió ${tabla} durante la consulta`);
    filas.push(...esquema.array().parse(data));
    if (filas.length === count) return filas;
    if (!data.length || filas.length > count) throw new Error(`Lectura inconsistente de ${tabla}`);
  }
}

export async function leerBodega(): Promise<DatosBodega> {
  const cliente = db();
  const [existencias, necesidades, movimientos] = await Promise.all([
    leer(cliente, "inventario", inventario),
    leer(cliente, "necesidades", necesidad),
    leer(cliente, "movimientos", movimiento),
  ]);
  return { inventario: existencias, necesidades, movimientos };
}
