// Agente 1 · Vigía: mapa 2D + cámara · Dueño: Exequiel
// Ver ideas/plan-maestro.md §4 (ficha 1).
import { servirAgente } from "../_shared/agente.ts";

servirAgente("vigia", async (mision) => {
  // TODO(Exequiel):
  // 1. comparar_fotos: LLM con visión → { zona, material, antes, despues, confianza }
  // 2. Si la salida no estaba programada o confianza baja → insertar en `preguntas`
  // 3. Si es clara → evento `salida_detectada` + fila en `movimientos` (confirmado=false)
  // 4. Agrupar preguntas de la misma zona; no repetir lo ya respondido
  return {
    resumen: "Salió ~1 pallet de planchas del acopio A (demo).",
    datos: { zona: "acopio-a", material: "plancha-yeso-carton-15mm", delta: -40, confianza: 0.6 },
    evidencia: [],
    requierePersona: true, // pregunta en el mapa: ¿a qué piso fue?
  };
});
