// Agente 5 · Canal de terreno: escaneo + WhatsApp (Kapso) · Dueño: Diego
// Ver ideas/plan-maestro.md §4 (ficha 5).
//
// Dos entradas:
//  - POST con una Misión (desde el orquestador): escanear, enviar WhatsApp, reporte diario
//  - Webhook de Kapso (TODO): verificar firma X-Webhook-Signature con KAPSO_WEBHOOK_SECRET,
//    normalizar el mensaje y crear un evento `whatsapp_recibido`
import { servirAgente } from "../_shared/agente.ts";

servirAgente("canal", async (mision) => {
  // TODO(Diego):
  // 1. escanear_documento: guía/vale → { material, cantidad, proveedor, n_guia } (LLM con visión)
  // 2. leer_qr, leer_plano (DXF → zonas y necesidades), registrar_avance (foto del frente)
  // 3. recibir_whatsapp / enviar_whatsapp con @kapso/whatsapp-cloud-api
  // 4. reporte_diario a las 18:00 (pg_cron) al jefe de obra
  // Ojo: WhatsApp solo deja escribir primero con plantilla aprobada o dentro de 24 h.
  return {
    resumen: "Guía escaneada: 40 planchas recibidas en acopio A (demo).",
    datos: { tipo: "guia", material: "plancha-yeso-carton-15mm", cantidad: 40 },
    evidencia: [],
    requierePersona: false,
  };
});
