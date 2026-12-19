// Agente 4 · Aviso a tiempo · Dueño: Matías (también lleva WhatsApp)
// Ver ideas/plan-maestro.md §4 (ficha 4) e ideas/aviso-a-tiempo-en-obra.md.
import { servirAgente } from "../_shared/agente.ts";

servirAgente("aviso", async (mision) => {
  // TODO(Matías):
  // 1. crear_aviso: qué, dónde, ¿hay peligro? (máx. 3 preguntas)
  // 2. transcribir_audio cuando llega por WhatsApp (desde `whatsapp`)
  // 3. enrutar_aviso al rol: capataz, bodega, calidad o prevención (cultura justa)
  // 4. avisos_abiertos al cierre de jornada
  return {
    resumen: "Aviso: fierro de otro diámetro en piso 7; enrutado a bodega y capataz (demo).",
    datos: { zona: "piso-7", peligro: false, rol: ["bodega", "capataz"] },
    evidencia: [],
    requierePersona: false,
  };
});
