import { type Movimiento, movimientosPosteriores } from "./movements.ts";

export type Existencia = {
  id: string;
  material: string;
  unidad: string;
  zone_id: string | null;
  stock: number;
  reservado: number;
  actualizado: string;
};

export function disponibleNeto(filas: Existencia[], movimientos: Movimiento[]) {
  if (!filas.length) return { duda: "Falta confirmar el inventario." } as const;
  if (new Set(filas.map((f) => f.unidad)).size !== 1) {
    return { duda: "Confirma la unidad de medida antes de sumar acopios." } as const;
  }
  const zonas = new Set(filas.map((f) => f.zone_id));
  if (zonas.size !== filas.length || movimientos.some((m) => !zonas.has(m.zone_id))) {
    return { duda: "Confirma a qué acopio corresponde el saldo." } as const;
  }

  const saldos = [];
  for (const fila of filas) {
    const revision = movimientosPosteriores(
      movimientos.filter((m) => m.zone_id === fila.zone_id),
      fila.actualizado,
    );
    if (!revision.ok) return { duda: revision.duda } as const;
    const ajustes = revision.movimientos;
    const ajuste = ajustes.reduce((suma, m) => suma + m.cantidad, 0);
    const disponible = fila.stock - fila.reservado + ajuste;
    if (disponible < 0) return { duda: "Concilia las salidas y las reservas con el stock." } as const;
    saldos.push({
      zona: fila.zone_id,
      disponible,
      evidence: [
        `inventario:${fila.id}`,
        ...ajustes.flatMap((m) => [`movimientos:${m.id}`, ...m.evidence]),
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
