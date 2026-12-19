/** Caso de la demo Obra A, tabiquería piso 3, actividad 4.3.1. */
export const SITE_A_SHORTAGE = {
  material: "plancha-yeso-carton-15mm",
  activity: "4.3.1",
  needed: 120,
  stock: 130,
  reserved: 30,
  available: 100,
  missing: 20,
} as const;

/** Recepción parcial de la misma guía, sin otras salidas. */
export const SITE_A_PARTIAL_RECEIPT = {
  received: 12,
  missingAfter: 8,
} as const;
