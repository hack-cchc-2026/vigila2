// Agente 2 · Bodega · Dueño: Cristofer
// Ver ideas/plan-maestro.md §4 (ficha 2).
import { servirAgente } from "../_shared/agente.ts";

servirAgente("bodega", async (mision) => {
  // TODO(Cristofer):
  // 1. disponible_neto(material, fecha) = stock - reservado + recepciones con guía confirmada
  // 2. proyectar_faltantes: cruzar `necesidades` con lo disponible
  // 3. registrar_recepcion: guías/vales que llegan escaneados desde `escaneo`
  // 4. Si falta una cantidad en `necesidades`, preguntar a la OT: no inventar
  return {
    resumen: "Tabiquería piso 3 necesita 120 planchas; disponibles 100: faltan 20 (demo).",
    datos: { material: "plancha-yeso-carton-15mm", necesita: 120, stock: 130, reservado: 30, faltan: 20 },
    evidencia: ["inventario:acopio-a", "necesidades:4.3.1"],
    requierePersona: false,
  };
});
