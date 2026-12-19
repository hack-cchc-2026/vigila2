import { percent } from "../../../shared/format";
import type { Slack } from "../types";

export function RestrictionsPanel({ slack }: { slack: Slack }) {
  return (
    <div>
      <b>{slack.liberadas}/{slack.total}</b>
      <span> restricciones liberadas · {percent(slack.liberadas, slack.total)} %</span>
    </div>
  );
}
