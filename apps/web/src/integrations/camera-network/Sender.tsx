// Página del celular (?sender): un toque para elegir el punto del mapa y la cámara empieza a mandar.
// YOLO corre en este equipo; lo que sale ya va anotado y con las personas difuminadas.
// La cámara en sí vive en emisora.ts (la misma que usa el notebook desde el mapa).
import { useEffect, useRef } from "react";
import { EyeOff } from "lucide-react";
import { PUNTOS, redDisponible, type CamaraId } from "./cameras";
import { anunciarse, apagarLocal, encenderLocal, lienzoLocal, NOMBRE, useCamaraLocal, type CamaraLocal } from "./sender-client";
import "./network.css";

/** ?sender=acA abre transmitiendo en ese punto. */
const INICIAL = PUNTOS.find((p) => p.id === (new URLSearchParams(location.search).get("sender") as CamaraId))?.id ?? null;

export function Emisor() {
  const local = useCamaraLocal();

  // En espera: el notebook ve este equipo en la lista y puede encender o apagar su cámara.
  useEffect(() => {
    anunciarse();
    if (INICIAL && redDisponible) void encenderLocal(INICIAL);
  }, []);
  // la dirección recuerda el punto, para recargar sin volver a elegir
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current && INICIAL) return void (primera.current = false);
    primera.current = false;
    history.replaceState(null, "", local.cam ? `?sender=${local.cam}` : "?sender");
  }, [local.cam]);

  if (!redDisponible) {
    return (
      <div className="emisor">
        <h1>Vigila2 · cámara</h1>
        <p className="em-aviso">Este modo necesita el servidor de la red local. En el notebook que muestra el mapa corre <code>npm run camaras</code> y abre la dirección que aparece en el mapa.</p>
      </div>
    );
  }
  if (!local.cam) {
    return (
      <div className="emisor">
        <div className="em-espera">
          <span>● En espera</span>
          <b>{NOMBRE}</b>
          <small>Deja esta página abierta: el notebook del mapa puede encender esta cámara.</small>
        </div>
        <h1>¿Dónde está esta cámara?</h1>
        <p className="em-sub">O tócalo tú: el punto de la obra que vas a encuadrar.</p>
        <div className="em-puntos">
          {PUNTOS.map((p) => (
            <button key={p.id} onClick={() => void encenderLocal(p.id)}>
              <b>{p.titulo}</b>
              <span>{p.espera.slice(0, 3).join(" · ")}</span>
            </button>
          ))}
        </div>
        <p className="em-nota">Encuadra el material, no a las personas. Si alguien aparece, se difumina aquí mismo antes de enviar.</p>
      </div>
    );
  }
  return <Transmision local={local} />;
}

function Transmision({ local }: { local: CamaraLocal }) {
  const vista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    vista.current!.appendChild(lienzoLocal);
    return () => lienzoLocal.remove();
  }, []);
  const punto = PUNTOS.find((p) => p.id === local.cam)!;
  const transmitiendo = local.fase === "transmitiendo";
  return (
    <div className="emisor tx">
      <header>
        <div>
          <div className="em-kicker">{transmitiendo ? "● EN VIVO" : local.mensaje}</div>
          <b>{punto.titulo}</b>
        </div>
        <button onClick={apagarLocal}>Cambiar punto</button>
      </header>
      <div className="em-vista" ref={vista} />
      <div className="em-datos">
        <span>{local.ms ? `${local.ms} ms` : "—"} por cuadro</span>
        <span>{local.enviados} enviados</span>
        {local.modelo && <span>{local.modelo === "obra" ? "Materiales de la obra" : "Genérico COCO"}</span>}
      </div>
      <div className="em-conteo">
        {local.conteo.length === 0 && <p>Todavía no reconoce materiales.</p>}
        {local.conteo.map(([n, c]) => (
          <p key={n}><span>{n}</span><b>{c}</b></p>
        ))}
        {local.personas > 0 && <p className="em-priv"><EyeOff /> Hay personas en el cuadro: van difuminadas y no se cuentan</p>}
      </div>
      {local.fase === "error" && (
        <button className="em-encender" onClick={() => void encenderLocal(punto.id)}>Encender la cámara</button>
      )}
      {transmitiendo && (
        <button className="em-modo" onClick={() => void encenderLocal(punto.id, !local.rapido)}>
          {local.rapido ? "Usar el modelo de materiales de la obra" : "Ir más rápido (modelo genérico)"}
        </button>
      )}
    </div>
  );
}
