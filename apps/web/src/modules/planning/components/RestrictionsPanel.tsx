import { percent } from "../../../shared/format";
import type { Slack } from "../types";

export function RestrictionsPanel({ slack }: { slack: Slack }) {
  const porcentaje = percent(slack.released, slack.total);
  return (
    <div className="dui-stats bg-base-100">
      <div className="dui-stat">
        <div className="dui-stat-title">restricciones liberadas</div>
        <div className="dui-stat-value">{slack.released}/{slack.total}</div>
        <div className="dui-stat-desc">{porcentaje} %</div>
        <progress className="dui-progress dui-progress-success w-full" value={porcentaje} max={100} />
      </div>
    </div>
  );
}
