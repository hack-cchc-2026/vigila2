// Which agents are called for each event, and how they are called.
import { AGENT_ROUTE, type Agent, type Mission, Result, type EventType } from "../../../contracts/mission.ts";

export const ROUTE: Partial<Record<EventType, Agent[]>> = {
  // stockpile_photo: no route since the camera agent was retired (PLANNING.md §3).
  outbound_movement_confirmed: ["inventory", "planning"],
  delivery_note_received: ["inventory"],
  shortage_forecast: ["planning"],
  whatsapp_received: ["whatsapp"],
  document_scanned: ["inventory"],
  field_report_received: ["field-reports"],
  weekly_meeting: ["planning", "inventory"],
};

export function routeFor(agent: Agent): string {
  return AGENT_ROUTE[agent];
}

export async function callAgent(mission: Mission): Promise<Result> {
  const route = routeFor(mission.agent);
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/${route}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify(mission),
  });
  return Result.parse(await res.json());
}
