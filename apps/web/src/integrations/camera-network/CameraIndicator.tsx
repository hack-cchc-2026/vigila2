// Aviso fijo mientras la cámara de este equipo está encendida: se ve en todas las pestañas,
// para que nadie transmita sin saberlo, y se apaga con un toque.
import { Circle, Hourglass, TriangleAlert } from "lucide-react";
import { PUNTOS } from "./cameras";
import { apagarLocal, useCamaraLocal } from "./sender-client";
import "./network.css";

export function IndicadorCamara() {
  const local = useCamaraLocal();
  if (local.fase === "apagada") return null;
  const titulo = PUNTOS.find((p) => p.id === local.cam)?.titulo ?? "";
  return (
    <div className={`cam-propia ${local.fase}`} role="status">
      <div>
        <b>{local.fase === "transmitiendo" ? <><Circle className="punto tono-error" /> Tu cámara está en vivo</> : local.fase === "error" ? <><TriangleAlert /> Tu cámara no encendió</> : <><Hourglass /> Encendiendo tu cámara…</>}</b>
        <span>{local.fase === "error" ? local.mensaje : titulo}</span>
      </div>
      <button className="dui-btn dui-btn-error dui-btn-sm shrink-0" onClick={apagarLocal}>{local.fase === "error" ? "Cerrar" : "Apagar"}</button>
    </div>
  );
}
