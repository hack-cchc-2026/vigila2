// Agente 6 · WhatsApp de la obra (Kapso) · Dueño: Matías (también lleva Aviso a tiempo)
// Ver ideas/plan-maestro.md §4 (ficha 6). Antes era la mitad de `canal`.
//
// Dos entradas:
//  - POST con una Misión (desde el orquestador): enviar un mensaje, pedir una firma, reporte diario
//  - Webhook de Kapso (TODO): verificar la firma X-Webhook-Signature con KAPSO_WEBHOOK_SECRET,
//    normalizar el mensaje y crear un evento `whatsapp_recibido`
import { servirAgente } from "../_shared/agente.ts";

servirAgente("whatsapp", async (mision) => {
  // TODO(Matías):
  // 1. recibir_whatsapp: texto, audio o foto → clasificar:
  //    - pregunta de estado («¿cómo vamos?») → POST functions/v1/informe { pregunta } → responder `texto`
  //    - error, duda o riesgo → evento aviso_recibido (Aviso a tiempo, cultura justa)
  //    - foto de guía o vale → functions/v1/escaneo (escanear_documento)
  //    - respuesta a una pregunta del mapa → pregunta_respondida
  // 2. enviar_whatsapp con @kapso/whatsapp-cloud-api (preguntas del Vigía, firmas con botones)
  // 3. reporte_diario a las 18:00 (pg_cron) al jefe de obra
  // Ojo: WhatsApp solo deja escribir primero con plantilla aprobada o dentro de 24 h.
  // Nunca guardar números de teléfono en el repo.
  void mision;
  return {
    resumen: "Capataz respondió por WhatsApp: el pallet fue al piso 2 (demo).",
    datos: { tipo: "respuesta", texto: "Piso 2" },
    evidencia: [],
    requierePersona: false,
  };
});
