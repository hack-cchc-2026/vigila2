// Mapa 3D de la faena con la historia de Libera. Fondo: PredictiveArcCanvas (ThreeUI).
import "@designcodeio/threeui/style.css";
import { PredictiveArcCanvas } from "@designcodeio/threeui";
import { useEffect, useRef, useState } from "react";
import { COLOR_SEMAFORO, PASOS } from "./datos";
import { crearEscena, type Escena } from "./escena";
import "./mapa3d.css";

export function Mapa3D() {
  const [paso, setPaso] = useState(() => Math.max(0, Math.min(PASOS.length - 1, Number(new URLSearchParams(location.search).get("paso3d") ?? 1) - 1)));
  const [firmados, setFirmados] = useState<Record<number, boolean>>({});
  const montaje = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);

  useEffect(() => {
    escena.current = crearEscena(montaje.current!);
    return () => escena.current?.destruir();
  }, []);
  useEffect(() => escena.current?.mostrar(PASOS[paso]), [paso]);

  const p = PASOS[paso];
  const falta = !!p.aprobacion && !firmados[paso];

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && !falta) setPaso((n) => Math.min(PASOS.length - 1, n + 1));
      if (e.key === "ArrowLeft") setPaso((n) => Math.max(0, n - 1));
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [falta]);

  return (
    <div className="m3d">
      <div className="m3d-fondo">
        <PredictiveArcCanvas mode="dark" brightness={0.55} speed={0.6} archHeight={0.55} hue={-25} />
      </div>
      <div className="m3d-lienzo" ref={montaje} />

      <div className="m3d-pasos">
        {PASOS.map((q, i) => (
          <button key={q.chip} className={i === paso ? "on" : i < paso ? "visto" : ""} onClick={() => setPaso(i)} disabled={i > paso && falta}>
            {i + 1} · {q.chip}
          </button>
        ))}
      </div>

      <aside className="m3d-panel">
        <div className="m3d-kicker">Libera · paso {paso + 1} de {PASOS.length}</div>
        <h2>{p.titulo}</h2>
        <div className="m3d-fila"><span>👁 El agente ve</span><p>{p.ve}</p></div>
        <div className="m3d-fila"><span>⚙ El agente hace</span><p>{p.hace}</p></div>

        <div className="m3d-stock">
          <div><span>Cemento en acopio A</span><b>{p.stock} / 80 sacos</b></div>
          <i><em style={{ width: `${Math.min(100, (p.stock / 80) * 100)}%`, background: p.stock >= 80 ? COLOR_SEMAFORO.g : p.stock >= 45 ? COLOR_SEMAFORO.a : COLOR_SEMAFORO.r }} /></i>
        </div>

        <div className="m3d-pines">
          <div className="m3d-kicker">Restricciones en el mapa</div>
          {p.pines.map(([, , largo, s]) => (
            <p key={largo}><i style={{ background: COLOR_SEMAFORO[s] }} />{largo}</p>
          ))}
        </div>

        {p.aprobacion && (
          <div className={`m3d-firma ${firmados[paso] ? "ok" : ""}`}>
            <p>Jefe de obra: {p.aprobacion}</p>
            {firmados[paso] ? <b>✔ Firmado</b> : <button onClick={() => setFirmados({ ...firmados, [paso]: true })}>Aprobar</button>}
          </div>
        )}

        <div className="m3d-nav">
          <button className="sec" onClick={() => setPaso(Math.max(0, paso - 1))} disabled={paso === 0}>←</button>
          <button onClick={() => setPaso(Math.min(PASOS.length - 1, paso + 1))} disabled={paso === PASOS.length - 1 || falta}>
            {falta ? "Falta la firma" : "Siguiente →"}
          </button>
        </div>
        <p className="m3d-nota">Arrastra para girar · rueda para acercar · datos ficticios de la demo de Libera</p>
      </aside>
    </div>
  );
}
