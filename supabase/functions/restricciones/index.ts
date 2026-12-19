// Agente 3 · Restricciones · Dueño: Mauricio
// Ver ideas/plan-maestro.md §4 (ficha 3).
import { servirAgente } from "../_shared/agente.ts";

servirAgente("restricciones", async (mision) => {
  // TODO(Mauricio):
  // 1. importar_lookahead / leer_gantt (ideas/recursos/A_.../02_Carta_Gantt_*.xlsx)
  // 2. crear_restriccion con tipo, responsable (rol), fecha requerida
  // 3. pedir_evidencia y escalar si vence; liberar solo con evidencia
  // 4. listar_en_riesgo (próximas 2 semanas) para la planilla de la reunión
  return {
    resumen: "Restricción abierta: planchas para tabiquería piso 3, requerida 15-dic-2027 (demo).",
    datos: { actividad: "4.3.1", fecha_requerida: "2027-12-15", estado: "en_riesgo" },
    evidencia: ["gantt:4.3.1"],
    requierePersona: false,
  };
});
