export type Movimiento = {
  id: string;
  material: string;
  zona_id: string | null;
  cantidad: number;
  origen: string;
  confirmado: boolean;
  evidencia: string[];
  creado: string;
};

export function respaldado(m: Movimiento) {
  return m.confirmado && m.evidencia.some((e) => e.trim()) &&
    (m.cantidad < 0 || (m.cantidad > 0 && m.origen === "guia"));
}

// Convención de corte: el saldo oficial ya incluye todo hasta «actualizado».
// Dos filas para una misma guía y material exigen conciliar, no sumar a ciegas.
export function movimientosPosteriores(filas: Movimiento[], actualizado: string) {
  const unicos = new Map<string, Movimiento>();
  const documentos = new Map<string, boolean>();
  const corte = Date.parse(actualizado);
  for (const m of filas) {
    if (!respaldado(m) || unicos.has(m.id)) continue;
    const nuevo = Date.parse(m.creado) > corte;
    if (nuevo) unicos.set(m.id, m);
    for (const referencia of new Set(m.evidencia.map((e) => e.trim()).filter(Boolean))) {
      const clave = `${Math.sign(m.cantidad)}:${referencia}`;
      // Una salida detectada por cámara y documentada con vale puede compartir evidencia.
      if (documentos.has(clave) && (nuevo || documentos.get(clave))) return null;
      documentos.set(clave, nuevo);
    }
  }
  return [...unicos.values()];
}
