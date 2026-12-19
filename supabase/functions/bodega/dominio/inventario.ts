import { type Movimiento, movimientosPosteriores } from "./movimientos.ts";

export type Existencia = {
  id: string;
  material: string;
  unidad: string;
  zona_id: string | null;
  stock: number;
  reservado: number;
  actualizado: string;
};

export function disponibleNeto(filas: Existencia[], movimientos: Movimiento[]) {
  if (!filas.length) return { duda: "Falta confirmar el inventario." } as const;
  if (new Set(filas.map((f) => f.unidad)).size !== 1) {
    return { duda: "Confirma la unidad de medida antes de sumar acopios." } as const;
  }
  const zonas = new Set(filas.map((f) => f.zona_id));
  if (zonas.size !== filas.length || movimientos.some((m) => !zonas.has(m.zona_id))) {
    return { duda: "Confirma a qué acopio corresponde el saldo." } as const;
  }

  const saldos = [];
  for (const fila of filas) {
    const ajustes = movimientosPosteriores(
      movimientos.filter((m) => m.zona_id === fila.zona_id),
      fila.actualizado,
    );
    if (!ajustes) return { duda: "Revisa los movimientos con documentos repetidos." } as const;
    const ajuste = ajustes.reduce((suma, m) => suma + m.cantidad, 0);
    const disponible = fila.stock - fila.reservado + ajuste;
    if (disponible < 0) return { duda: "Concilia las salidas y las reservas con el stock." } as const;
    saldos.push({
      zona: fila.zona_id,
      disponible,
      evidencia: [
        `inventario:${fila.id}`,
        ...ajustes.flatMap((m) => [`movimientos:${m.id}`, ...m.evidencia]),
      ],
    });
  }
  return {
    material: filas[0].material,
    unidad: filas[0].unidad,
    stock: filas.reduce((s, f) => s + f.stock, 0),
    reservado: filas.reduce((s, f) => s + f.reservado, 0),
    disponible: saldos.reduce((s, f) => s + f.disponible, 0),
    saldos,
  };
}
