import { z } from "npm:zod@3";
import { db } from "../../../infrastructure/supabase.ts";
import type { DatosBodega } from "../domain/shortages.ts";

const fila = z.object({
  id: z.string().min(1),
  material: z.string().trim().min(1),
  zone_id: z.string().nullable(),
});
const instante = z.string().datetime({ offset: true });
const cantidad = z.number().finite();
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
  evidence: z.array(z.string()),
  created_at: instante,
});

const originToDomain: Record<string, string> = {
  delivery_note: "guia",
  voucher: "vale",
  camera: "camara",
};

async function readAll<T>(client: ReturnType<typeof db>, table: string, schema: z.ZodType<T>) {
  const rows: T[] = [];
  const cutoff = new Date().toISOString();
  let total: number | undefined;
  while (true) {
    const query = client.from(table).select("*", { count: "exact" }).order("id");
    if (table === "stock_movements") query.eq("confirmed", true).lte("created_at", cutoff);
    const { data, error, count } = await query.range(rows.length, rows.length + 499);
    if (error || !data || count === null) throw new Error(`No se pudo leer ${table}`);
    total ??= count;
    if (total !== count) throw new Error(`Cambió ${table} durante la consulta`);
    rows.push(...schema.array().parse(data));
    if (rows.length === count) return rows;
    if (!data.length || rows.length > count) throw new Error(`Lectura inconsistente de ${table}`);
  }
}

export async function readInventory(): Promise<DatosBodega> {
  const client = db();
  const [stock, requirements, movements] = await Promise.all([
    readAll(client, "inventory", inventoryRow),
    readAll(client, "requirements", requirementRow),
    readAll(client, "stock_movements", movementRow),
  ]);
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
      evidence: row.evidence,
      creado: row.created_at,
    })),
  };
}
