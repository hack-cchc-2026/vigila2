import { SEMANA } from "../../../demo/scenarios/libera";
import type { Slack } from "../types";

export function slackOf(step: number): Slack {
  return SEMANA.restricciones[step] ?? SEMANA.restricciones[SEMANA.restricciones.length - 1];
}
