// Vigila2 · shared contract. Any change to this file goes in its own PR.
import { z } from "npm:zod@3";

export const Agent = z.enum([
  "site-monitoring",
  "inventory",
  "planning",
  "document-processing",
  "field-reports",
  "whatsapp",
]);
export type Agent = z.infer<typeof Agent>;

export const EventType = z.enum([
  "stockpile_photo",
  "outbound_movement_detected",
  "outbound_movement_confirmed",
  "question_created",
  "question_answered",
  "delivery_note_received",
  "voucher_recorded",
  "qr_read",
  "document_scanned",
  "stock_updated",
  "shortage_forecast",
  "weekly_meeting",
  "constraint_created",
  "constraint_at_risk",
  "constraint_released",
  "field_report_received",
  "field_report_created",
  "field_report_closed",
  "whatsapp_received",
  "progress_reported",
  "report_sent",
  "front_blocked",
  "front_enabled",
  "alternative_proposed",
  "approval_requested",
  "approval_resolved",
  "shift_closed",
]);
export type EventType = z.infer<typeof EventType>;

export const HumanAction = z.enum(["none", "question", "approval"]);
export type HumanAction = z.infer<typeof HumanAction>;

/** What case-management asks an agent. */
export const Mission = z.object({
  caseId: z.string(),
  agent: Agent,
  request: z.string(),
  context: z.record(z.unknown()).default({}),
});
export type Mission = z.infer<typeof Mission>;

/** What the agent returns, always with evidence. */
export const Result = z.object({
  caseId: z.string(),
  agent: Agent,
  summary: z.string(),
  data: z.record(z.unknown()).default({}),
  evidence: z.array(z.string()).default([]),
  humanAction: HumanAction.default("none"),
});
export type Result = z.infer<typeof Result>;

export const AGENT_ROUTE: Record<Agent, string> = {
  "site-monitoring": "site-monitoring",
  inventory: "inventory",
  planning: "planning",
  "document-processing": "document-processing",
  "field-reports": "field-reports",
  whatsapp: "whatsapp",
};
