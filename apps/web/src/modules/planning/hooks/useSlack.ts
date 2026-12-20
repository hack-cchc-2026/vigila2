import { WEEK } from "../../../demo/scenarios/libera";
import type { Slack } from "../types";

export function slackOf(step: number): Slack {
  return WEEK.constraints[step] ?? WEEK.constraints[WEEK.constraints.length - 1];
}
