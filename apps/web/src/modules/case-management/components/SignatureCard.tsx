import { PenLine } from "lucide-react";
import type { Approval } from "../types";

export function SignatureCard({
  approval,
  onDecide,
  live,
}: {
  approval: Approval;
  onDecide: (decision: Approval["decision"]) => void;
  live: boolean;
}) {
  return (
    <div className="dui-card site-card signature bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker"><PenLine /> Para firmar · jefe de obra</div>
      <p className="card-text">{approval.summary}</p>
      <div className="options">
        <button className="dui-btn dui-btn-success" onClick={() => onDecide("approved")} disabled={live}>Firmar</button>
        <button className="dui-btn" onClick={() => onDecide("corrected")} disabled={live}>Corregir</button>
        <button className="dui-btn dui-btn-ghost" onClick={() => onDecide("rejected")} disabled={live}>Rechazar</button>
      </div>
      {live && <p className="note">La firma en vivo todavía no está conectada.</p>}
      </div>
    </div>
  );
}
