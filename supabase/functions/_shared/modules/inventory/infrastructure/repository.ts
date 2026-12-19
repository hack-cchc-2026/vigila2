import { z } from "npm:zod@3";
import { db } from "../../../infrastructure/supabase.ts";
import type { DatosBodega } from "../domain/shortages.ts";

const fila = z.object({
  id: z.string().min(1),
  material: z.string().trim().min(1),
  zone_id: z.string().nullable(),
});
const instante = z.string().datetime({ offset: true });
const cantidad = z.number().finite().safe();
const inventoryRow = fila.extend({
  unit: z.string().trim().min(1),
  stock: cantidad.nonnegative(),
  reserved: cantidad.nonnegative(),
  updated_at: instante,
});
const requirementRow = fila.extend({
  activity: z.string().min(1),
  description: z.string(),
  date: z.string().date(),
  quantity: cantidad.nullable(),
});
const movementRow = fila.extend({
  quantity: cantidad,
  origin: z.enum(["delivery_note", "voucher", "camera", "qr", "manual", "guia", "vale", "camara"]),
  confirmed: z.boolean(),
  confirmed_at: instante.nullable(),
  evidence: z.array(z.string()),
  created_at: instante,
});
const snapshot = z.object({
  snapshot_at: instante,
  inventory: inventoryRow.array(),
  requirements: requirementRow.array(),
  stock_movements: movementRow.array(),
});

const originToDomain: Record<string, string> = {
  delivery_note: "guia",
  voucher: "vale",
  camera: "camara",
};

export async function readInventory(): Promise<DatosBodega> {
  const client = db();
  const { data, error } = await client.rpc("read_inventory_snapshot");
  if (error || !data) throw new Error("No se pudo leer inventory");
  const { inventory: stock, requirements, stock_movements: movements } = snapshot.parse(data);
  return {
    inventario: stock.map((row) => ({
      id: row.id,
      material: row.material,
      unidad: row.unit,
      zone_id: row.zone_id,
      stock: row.stock,
      reservado: row.reserved,
      actualizado: row.updated_at,
    })),
    necesidades: requirements.map((row) => ({
      id: row.id,
      actividad: row.activity,
      descripcion: row.description,
      material: row.material,
      cantidad: row.quantity,
      fecha: row.date,
      zone_id: row.zone_id,
    })),
    movimientos: movements.map((row) => ({
      id: row.id,
      material: row.material,
      zone_id: row.zone_id,
      cantidad: row.quantity,
      origen: originToDomain[row.origin] ?? row.origin,
      confirmado: row.confirmed,
      confirmadoEn: row.confirmed_at,
      evidence: row.evidence,
      creado: row.created_at,
    })),
  };
}
