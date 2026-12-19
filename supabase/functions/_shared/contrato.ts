// Vigila2 · Contrato común (ver ideas/plan-maestro.md §5)
// Cualquier cambio a este archivo va en un PR propio, revisado por el equipo.
import { z } from "npm:zod@3";

export const Agente = z.enum(["vigia", "bodega", "restricciones", "aviso", "escaneo", "whatsapp"]);
export type Agente = z.infer<typeof Agente>;

export const TipoEvento = z.enum([
  "foto_acopio", "salida_detectada", "salida_confirmada",
  "pregunta_creada", "pregunta_respondida",
  "guia_recibida", "vale_registrado", "qr_leido", "documento_escaneado",
  "stock_actualizado", "faltante_previsto",
  "reunion_semanal", "restriccion_creada", "restriccion_en_riesgo", "restriccion_liberada",
  "aviso_recibido", "aviso_creado", "aviso_cerrado",
  "whatsapp_recibido", "avance_reportado", "reporte_enviado",
  "frente_bloqueado", "frente_habilitado", "alternativa_propuesta",
  "aprobacion_pedida", "aprobacion_resuelta", "cierre_jornada",
]);
export type TipoEvento = z.infer<typeof TipoEvento>;

/** Lo que el orquestador le pide a un agente. */
export const Mision = z.object({
  casoId: z.string(),
  agente: Agente,
  pedido: z.string(), // qué necesita saber el orquestador
  contexto: z.record(z.unknown()).default({}), // ids de zona, material, actividad…
});
export type Mision = z.infer<typeof Mision>;

/** Lo que el agente devuelve, siempre con evidencia. */
export const Resultado = z.object({
  casoId: z.string(),
  agente: Agente,
  resumen: z.string(), // una frase para el jefe de obra
  datos: z.record(z.unknown()).default({}),
  evidencia: z.array(z.string()).default([]), // fotos, guías, filas del Gantt
  requierePersona: z.boolean().default(false),
});
export type Resultado = z.infer<typeof Resultado>;
