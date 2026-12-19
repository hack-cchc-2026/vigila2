import type { Proyeccion } from "../domain/shortages.ts";

export function presentar(r: Proyeccion, prepararPedido: boolean) {
  const { existencias, proyecciones, preguntas } = r;
  const faltantes = proyecciones.filter((p) => p.faltan > 0);
  const borradores = prepararPedido && !preguntas.length
    ? faltantes.map(({ material, unidad, faltan, actividad, fecha }) => ({
      estado: "borrador",
      material,
      unidad,
      cantidad: faltan,
      actividad,
      fecha,
    }))
    : [];
  const resumen = proyecciones.map((p) =>
    `${p.descripcion} (${p.fecha}): necesita ${p.necesita} ${p.unidad} de ${p.material}, ` +
    `disponibles ${p.disponible}; ${p.faltan ? `faltan ${p.faltan}` : "alcanza"}.`
  );
  if (!proyecciones.length && !preguntas.length) {
    for (const i of existencias) resumen.push(`${i.material}: disponibles ${i.disponible} ${i.unidad}.`);
  }
  resumen.push(...preguntas);
  if (borradores.length) resumen.push("Pedido en borrador, pendiente de firma.");

  const simple = existencias.length === 1 && proyecciones.length <= 1
    ? { ...existencias[0], ...proyecciones[0] }
    : {};
  return {
    summary: resumen.join(" "),
    data: { ...simple, existencias, proyecciones, preguntas, borradores },
    evidence: r.evidence,
    humanAction: borradores.length > 0 ? "approval" as const : "none" as const,
  };
}
