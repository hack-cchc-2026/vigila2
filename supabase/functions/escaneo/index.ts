// Agente 5 · Escaneo (guías, vales, facturas, QR, planos, avance) · Dueño: Mauricio
// Ver ideas/plan-maestro.md §4 (ficha 5). Antes era la mitad de `canal`.
//
// La web ya lo llama (apps/web/src/escaner/Escaner.tsx):
//   { agente: "escaneo", pedido: "escanear_documento", contexto: { imagen: "data:image/jpeg;base64,..." } }
// y espera en Resultado.datos una Lectura:
//   { tipo, numero, proveedor, fecha, items: [{ material, cantidad, unidad }], confianza }
import { servirAgente } from "../_shared/agente.ts";

servirAgente("escaneo", async (mision) => {
  // TODO(Mauricio):
  // 1. escanear_documento: guía/vale/factura → Lectura (LLM con visión + salida estructurada)
  //    → emite guia_recibida o vale_registrado para Bodega
  // 2. leer_qr: pallet o zona del acopio → entrada/salida, emite qr_leido
  // 3. leer_plano: DXF/PDF → zonas y necesidades; si una cantidad no está clara, preguntar a la OT
  // 4. registrar_avance: foto del frente → avance por piso y partida (lo usa Restricciones)
  // Límite: no da por recibido un material sin la guía o la confirmación de bodega.
  void mision;
  return {
    resumen: "Guía leída: 40 sacos de cemento 25 kg en acopio A (demo).",
    datos: {
      tipo: "guia",
      numero: "0000 (demo)",
      proveedor: "Proveedor ficticio de áridos y cementos",
      fecha: "2027-12-13",
      items: [{ material: "Cemento 25 kg", cantidad: 40, unidad: "sacos" }],
      confianza: 0.97,
    },
    evidencia: [],
    requierePersona: false,
  };
});
