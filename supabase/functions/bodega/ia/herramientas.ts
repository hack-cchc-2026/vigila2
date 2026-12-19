import { conHerramientas, hayLLM, herramienta, z } from "../../_shared/llm.ts";
import { type DatosBodega, type Proyeccion, proyectar } from "../dominio/faltantes.ts";
import { instrucciones } from "./instrucciones.ts";

export async function consultar(pregunta: string, datos: DatosBodega) {
  if (!hayLLM()) return;
  const resultados: Proyeccion[] = [];
  const material = z.string().min(1).nullable();
  const stock = herramienta({
    name: "consultar_stock",
    description: "Consulta existencias y reservas por material.",
    inputSchema: z.object({ material }),
    run: ({ material }) => {
      const r = proyectar(datos, { material: material ?? undefined }, true);
      resultados.push(r);
      return JSON.stringify(
        r.existencias.map(({ material, disponible, unidad }) => ({ material, disponible, unidad })),
      );
    },
  });
  const faltantes = herramienta({
    name: "proyectar_faltantes",
    description: "Cruza materiales con necesidades de la obra.",
    inputSchema: z.object({ material, actividad: z.string().min(1).nullable() }),
    run: ({ material, actividad }) => {
      const r = proyectar(datos, { material: material ?? undefined, actividad: actividad ?? undefined });
      resultados.push(r);
      return JSON.stringify(r.proyecciones);
    },
  });
  const catalogo = {
    materiales: [...new Set(datos.inventario.map((i) => i.material))],
    actividades: datos.necesidades.map(({ actividad, descripcion }) => ({ actividad, descripcion })),
  };
  await conHerramientas({
    sistema: instrucciones,
    pedido: JSON.stringify({ pregunta, catalogo }),
    herramientas: [stock, faltantes],
  });
  // Solo se acepta el resultado de la herramienta, nunca cifras redactadas por Claude.
  return resultados.length === 1 ? resultados[0] : undefined;
}
