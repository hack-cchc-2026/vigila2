import type { DatosBodega } from "../dominio/faltantes.ts";

// Mismo caso ficticio que supabase/seed.sql, solo para la ejecución local sin base.
const material = "plancha-yeso-carton-15mm";
export const demo: DatosBodega = {
  inventario: [{
    id: "acopio-a",
    material,
    unidad: "un",
    zona_id: "acopio-a",
    stock: 130,
    reservado: 30,
    actualizado: "2027-12-15T08:00:00-03:00",
  }],
  necesidades: [{
    id: "4.3.1",
    actividad: "4.3.1",
    descripcion: "Tabiquería y shafts piso 3",
    material,
    cantidad: 120,
    fecha: "2027-12-15",
    zona_id: "piso-3",
  }],
  movimientos: [],
};
