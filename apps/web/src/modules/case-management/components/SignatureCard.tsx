import { PenLine } from "lucide-react";
import type { Aprobacion } from "../types";

export function SignatureCard({
  approval,
  onDecide,
  live,
}: {
  approval: Aprobacion;
  onDecide: (decision: Aprobacion["decision"]) => void;
  live: boolean;
}) {
  return (
    <div className="dui-card tarjeta firma bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker"><PenLine /> Para firmar · jefe de obra</div>
      <p className="texto">{approval.summary}</p>
      <div className="opciones">
        <button className="dui-btn dui-btn-success" onClick={() => onDecide("aprobada")} disabled={live}>Firmar</button>
        <button className="dui-btn" onClick={() => onDecide("corregida")} disabled={live}>Corregir</button>
        <button className="dui-btn dui-btn-ghost" onClick={() => onDecide("rechazada")} disabled={live}>Rechazar</button>
      </div>
      {live && <p className="nota">La firma en vivo todavía no está conectada.</p>}
      </div>
    </div>
  );
}
