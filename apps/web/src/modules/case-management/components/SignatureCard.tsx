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
    <div className="tarjeta firma">
      <div className="kicker">✍️ Para firmar · jefe de obra</div>
      <p className="texto">{approval.summary}</p>
      <div className="opciones">
        <button className="ok" onClick={() => onDecide("aprobada")} disabled={live}>Firmar</button>
        <button className="sec" onClick={() => onDecide("corregida")} disabled={live}>Corregir</button>
        <button className="sec" onClick={() => onDecide("rechazada")} disabled={live}>Rechazar</button>
      </div>
    </div>
  );
}
