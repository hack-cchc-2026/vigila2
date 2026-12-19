import { conHerramientas, hayLLM, herramienta, z } from "../../../infrastructure/model.ts";
import { type DatosBodega, type Proyeccion, proyectar } from "../domain/shortages.ts";
import { instrucciones } from "./instructions.ts";

export async function consultar(pregunta: string, datos: DatosBodega) {
  if (!hayLLM()) return;
  const resultados: Proyeccion[] = [];
  const material = z.string().min(1).nullable();
  const stock = herramienta({
    name: "query_stock",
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
    name: "forecast_shortages",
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
    request: JSON.stringify({ pregunta, catalogo }),
    herramientas: [stock, faltantes],
  });
  return resultados.length === 1 ? resultados[0] : undefined;
}
