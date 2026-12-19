import { disponibleNeto, type Existencia } from "./inventario.ts";
import { type Movimiento, respaldado } from "./movimientos.ts";
import { asignar } from "./reservas.ts";

export type Necesidad = {
  id: string;
  actividad: string;
  descripcion: string;
  material: string;
  cantidad: number | null;
  fecha: string;
  zona_id: string | null;
};

export type DatosBodega = {
  inventario: Existencia[];
  movimientos: Movimiento[];
  necesidades: Necesidad[];
};

export type Filtro = {
  material?: string;
  actividad?: string;
  fecha?: string;
  acopioId?: string;
};

export function proyectar(datos: DatosBodega, filtro: Filtro, soloStock = false) {
  // El acopio es el origen; la zona de la actividad es el destino.
  const inventario = datos.inventario.filter((i) => !filtro.acopioId || i.zona_id === filtro.acopioId);
  const necesidades = datos.necesidades
    .filter((n) => !filtro.fecha || n.fecha <= filtro.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const objetivo = (n: Necesidad) => !filtro.actividad || n.actividad === filtro.actividad;
  const materiales = filtro.material
    ? [filtro.material]
    : new Set((soloStock ? inventario : necesidades.filter(objetivo)).map((f) => f.material));

  const existencias = [];
  const proyecciones = [];
  const preguntas: string[] = [];
  const evidencia = new Set<string>();
  for (const material of materiales) {
    const delMaterial = necesidades.filter((n) => n.material === material);
    const ultima = delMaterial.findLastIndex(objetivo);
    const filas = inventario.filter((i) => i.material === material);
    const movimientos = datos.movimientos.filter((m) =>
      m.material === material && (!filtro.acopioId || m.zona_id === filtro.acopioId) && respaldado(m)
    );
    const saldo = disponibleNeto(filas, movimientos);
    if (saldo.duda !== undefined) {
      preguntas.push(`Bodega (${material}): ${saldo.duda}`);
      for (const fila of filas) evidencia.add(`inventario:${fila.id}`);
      for (const m of movimientos) evidencia.add(`movimientos:${m.id}`);
      if (!soloStock && ultima >= 0) evidencia.add(`necesidades:${delMaterial[ultima].id}`);
      continue;
    }
    existencias.push(saldo);
    for (const zona of saldo.saldos) for (const e of zona.evidencia) evidencia.add(e);
    if (soloStock) continue;

    let disponible = saldo.disponible;
    // Incluso si se consulta una sola actividad, las anteriores consumen saldo.
    for (const n of delMaterial.slice(0, ultima + 1)) {
      evidencia.add(`necesidades:${n.id}`);
      if (n.cantidad === null || n.cantidad <= 0) {
        preguntas.push(`Oficina técnica: ¿cuánto ${material} requiere la actividad ${n.actividad}?`);
        break;
      }
      const { restante, faltan } = asignar(disponible, n.cantidad);
      if (objetivo(n)) {
        proyecciones.push({
          actividad: n.actividad,
          descripcion: n.descripcion,
          destino: n.zona_id,
          fecha: n.fecha,
          material,
          unidad: saldo.unidad,
          necesita: n.cantidad,
          disponible,
          faltan,
        });
      }
      disponible = restante;
    }
  }
  if (!preguntas.length && !proyecciones.length && !soloStock) {
    preguntas.push("Oficina técnica: confirma la actividad, el material, la cantidad y la fecha requerida.");
  }
  if (soloStock && !existencias.length && !preguntas.length) {
    preguntas.push("Bodega: confirma el inventario.");
  }
  return { existencias, proyecciones, preguntas, evidencia: [...evidencia] };
}

export type Proyeccion = ReturnType<typeof proyectar>;
