// Asignación solo para la proyección. No modifica inventario.reservado.
export function asignar(disponible: number, necesita: number) {
  const saldo = disponible - necesita;
  // Evita generar un pedido por residuos de coma flotante en kg o m³.
  const diferencia = Math.abs(saldo) <= Number.EPSILON * Math.max(disponible, necesita) ? 0 : saldo;
  return { restante: Math.max(0, diferencia), faltan: Math.max(0, -diferencia) };
}
