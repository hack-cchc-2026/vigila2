// Mapa 3D de la faena con la historia de Libera. Fondo: PredictiveArcCanvas (ThreeUI).
import "@designcodeio/threeui/style.css";
import { PredictiveArcCanvas } from "@designcodeio/threeui";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Asistente } from "../voz/Asistente";
import {
  AGENTES, AGENTES_POR_PASO, CAMARAS, COLOR_SEMAFORO, PASOS, PEDIDO_CEMENTO, ZONAS,
  historialZona, parosHasta, type ZonaId,
} from "./datos";
import { crearEscena, type Escena } from "./escena";
import { responder } from "./informe";
import { PUNTOS, useRedCamaras, type CamaraId } from "../red/camaras";
import "./mapa3d.css";
import "../red/red.css";

const CamaraYolo = lazy(() => import("../camara/CamaraYolo").then((m) => ({ default: m.CamaraYolo })));
const Escaner = lazy(() => import("../escaner/Escaner").then((m) => ({ default: m.Escaner })));
const VistaCamara = lazy(() => import("../red/VistaCamara").then((m) => ({ default: m.VistaCamara })));
const MuroCamaras = lazy(() => import("../red/VistaCamara").then((m) => ({ default: m.MuroCamaras })));

type Modal =
  | { tipo: "camara" | "escaner"; titulo: string; fuente?: string }
  | { tipo: "red"; cam: CamaraId }
  | { tipo: "muro" };

export interface EstadoHistoria {
  paso: number;
  setPaso: (n: number | ((n: number) => number)) => void;
  firmados: Record<number, boolean>;
  setFirmados: (f: Record<number, boolean>) => void;
}

export function Mapa3D({ paso, setPaso, firmados, setFirmados }: EstadoHistoria) {
  const [zona, setZona] = useState<ZonaId | null>(() => (new URLSearchParams(location.search).get("zona") as ZonaId) || null);
  const [modal, setModal] = useState<Modal | null>(() => {
    const q = new URLSearchParams(location.search);
    const cam = PUNTOS.find((p) => p.id === q.get("cam"));
    if (cam) return { tipo: "red", cam: cam.id };
    if (q.has("camaras")) return { tipo: "muro" };
    if (q.get("yolo")) return { tipo: "camara", titulo: "Prueba", fuente: q.get("yolo")! };
    if (q.get("escaner")) return { tipo: "escaner", titulo: CAMARAS.acc!.titulo };
    return null;
  });
  const montaje = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);

  useEffect(() => {
    escena.current = crearEscena(montaje.current!, (id) => setZona(id), (id) => setModal({ tipo: "red", cam: id as CamaraId }));
    return () => escena.current?.destruir();
  }, []);

  // red de cámaras: miniatura en vivo sobre cada punto del mapa
  const red = useRedCamaras();
  const enVivo = PUNTOS.filter((x) => red.vivo(x.id)).length;
  useEffect(() => {
    escena.current?.camaras(
      PUNTOS.map((x) => {
        const c = red.cuadros[x.id];
        return {
          id: x.id,
          zona: x.zona,
          titulo: x.titulo,
          img: c?.img,
          vivo: red.vivo(x.id),
          texto: c ? `${c.equipo} · ${c.ip} · ${c.conteo.map(([n, k]) => `${k} ${n}`).join(", ") || "sin materiales"}` : "Sin equipo conectado: clic para conectar uno",
        };
      }),
    );
  });
  const activos = AGENTES_POR_PASO[paso];
  useEffect(() => {
    escena.current?.mostrar(PASOS[paso], Object.keys(activos).map((a) => AGENTES.find((x) => x.id === a)!.nombre));
  }, [paso, activos]);
  useEffect(() => {
    escena.current?.elegir(zona);
  }, [zona]);

  const p = PASOS[paso];
  const falta = !!p.aprobacion && !firmados[paso];

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || modal) return;
      if (e.key === "ArrowRight" && !falta) setPaso((n) => Math.min(PASOS.length - 1, n + 1));
      if (e.key === "ArrowLeft") setPaso((n) => Math.max(0, n - 1));
      if (e.key === "Escape") setZona(null);
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [falta, modal, setPaso]);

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

      <RedAgente activos={activos} />
      <Asistente responder={(q) => responder(q, paso, firmados)} />

      <aside className="m3d-panel">
        <div className="m3d-tabs">
          <button className={!zona ? "on" : ""} onClick={() => setZona(null)}>Paso {paso + 1}</button>
          <button className={zona ? "on" : ""} onClick={() => setZona(zona ?? p.burbuja[0])}>
            Zona{zona ? ` · ${ZONAS.find((z) => z.id === zona)!.nombre.split(" · ")[0]}` : ""}
          </button>
        </div>

        {zona ? (
          <FichaZona id={zona} paso={paso} abrir={setModal} />
        ) : (
          <>
            <div className="m3d-kicker">Libera · paso {paso + 1} de {PASOS.length}</div>
            <h2>{p.titulo}</h2>
            <div className="m3d-fila"><span>👁 El agente ve</span><p>{p.ve}</p></div>
            <div className="m3d-fila"><span>⚙ El agente hace</span><p>{p.hace}</p></div>

            <div className="m3d-stock">
              <div><span>Cemento en acopio A</span><b>{p.stock} / {PEDIDO_CEMENTO} sacos</b></div>
              <i><em style={{ width: `${Math.min(100, (p.stock / PEDIDO_CEMENTO) * 100)}%`, background: p.stock >= PEDIDO_CEMENTO ? COLOR_SEMAFORO.g : p.stock >= 45 ? COLOR_SEMAFORO.a : COLOR_SEMAFORO.r }} /></i>
            </div>

            <div className="m3d-pines">
              <div className="m3d-kicker">Restricciones en el mapa</div>
              {p.pines.map(([id, , largo, s]) => (
                <p key={largo} onClick={() => setZona(id)} className="clic"><i style={{ background: COLOR_SEMAFORO[s] }} />{largo}</p>
              ))}
            </div>

            {p.aprobacion && (
              <div className={`m3d-firma ${firmados[paso] ? "ok" : ""}`}>
                <p>Jefe de obra: {p.aprobacion}</p>
                {firmados[paso] ? <b>✔ Firmado</b> : <button onClick={() => setFirmados({ ...firmados, [paso]: true })}>Aprobar</button>}
              </div>
            )}
          </>
        )}

        <div className="m3d-herr">
          <button onClick={() => setModal({ tipo: "muro" })}>🎥 Cámaras{enVivo ? ` · ${enVivo} en vivo` : ""}</button>
          <button onClick={() => setModal({ tipo: "escaner", titulo: CAMARAS.acc!.titulo })}>🧾 Escanear guía</button>
        </div>
        <div className="m3d-nav">
          <button className="sec" onClick={() => setPaso(Math.max(0, paso - 1))} disabled={paso === 0}>←</button>
          <button onClick={() => setPaso(Math.min(PASOS.length - 1, paso + 1))} disabled={paso === PASOS.length - 1 || falta}>
            {falta ? "Falta la firma" : "Siguiente →"}
          </button>
        </div>
        <p className="m3d-nota">Clic en una zona para ver su ficha · en una miniatura para ver su cámara · arrastra para girar · datos ficticios</p>
      </aside>

      <Suspense fallback={null}>
        {modal?.tipo === "camara" && <CamaraYolo titulo={modal.titulo} fuenteInicial={modal.fuente} cerrar={() => setModal(null)} />}
        {modal?.tipo === "red" && (
          <VistaCamara
            id={modal.cam}
            red={red}
            cerrar={() => setModal(null)}
            probar={() => setModal({ tipo: "camara", titulo: PUNTOS.find((x) => x.id === modal.cam)!.titulo })}
          />
        )}
        {modal?.tipo === "muro" && <MuroCamaras red={red} cerrar={() => setModal(null)} abrir={(id) => setModal({ tipo: "red", cam: id })} />}
        {modal?.tipo === "escaner" && <Escaner titulo={modal.titulo} cerrar={() => setModal(null)} />}
      </Suspense>
    </div>
  );
}

function FichaZona({ id, paso, abrir }: { id: ZonaId; paso: number; abrir: (m: Modal) => void }) {
  const z = ZONAS.find((q) => q.id === id)!;
  const p = PASOS[paso];
  const pines = p.pines.filter((x) => x[0] === id);
  const paros = parosHasta(paso).filter((x) => x.zona === id);
  const historial = historialZona(id, paso);
  const peor = pines.some((x) => x[3] === "c" || x[3] === "r") ? "rojo" : pines.length || paros.some((x) => x.abierto) ? "amarillo" : "verde";
  const icono = { rojo: "⛔", amarillo: "⚠️", verde: "✅" }[peor];
  const cam = CAMARAS[id] ?? (PUNTOS.some((x) => x.zona === id) ? { titulo: PUNTOS.find((x) => x.zona === id)!.titulo, escanea: false } : undefined);
  const puntoRed = PUNTOS.find((x) => x.zona === id);
  return (
    <div className="ficha">
      <div className="m3d-kicker">Ficha de zona</div>
      <h2>{z.nombre}</h2>
      {z.sub && <p className="ficha-sub">{z.sub}</p>}
      <p className={`ficha-estado ${peor}`}>{icono} {peor === "rojo" ? "Detenida o por detenerse" : peor === "amarillo" ? "En riesgo" : "Se puede trabajar"}</p>

      <section>
        <div className="m3d-kicker">⏸ Paros</div>
        {paros.length === 0 && <p className="gris3d">Sin paros registrados esta semana.</p>}
        {paros.map((x) => (
          <p key={x.causa} className="ficha-item">
            <b>{x.horas} h × {x.personas} pers. = {x.horas * x.personas} HH</b>
            <span>{x.causa}</span>
            <em className={x.abierto ? "abierto" : "cerrado"}>{x.abierto ? "abierto" : `resuelto en paso ${x.resuelto! + 1}`}</em>
          </p>
        ))}
      </section>

      <section>
        <div className="m3d-kicker">📍 Restricciones</div>
        {pines.length === 0 && <p className="gris3d">Ninguna abierta en este paso.</p>}
        {pines.map(([, , largo, s]) => <p key={largo} className="ficha-pin"><i style={{ background: COLOR_SEMAFORO[s] }} />{largo}</p>)}
      </section>

      <section>
        <div className="m3d-kicker">🤖 Lo que hizo el agente aquí</div>
        {historial.length === 0 && <p className="gris3d">Todavía nada.</p>}
        <ol className="ficha-hist">
          {historial.map(({ i, p: q }) => <li key={i}><b>{i + 1} · {q.chip}</b> {q.hace}</li>)}
        </ol>
      </section>

      {cam && (
        <div className="m3d-herr">
          <button onClick={() => abrir(puntoRed ? { tipo: "red", cam: puntoRed.id } : { tipo: "camara", titulo: cam.titulo })}>📷 Ver cámara (YOLO)</button>
          {cam.escanea && <button onClick={() => abrir({ tipo: "escaner", titulo: cam.titulo })}>🧾 Escanear</button>}
        </div>
      )}
    </div>
  );
}

/** La red del agente: el orquestador al centro y los 5 agentes; se encienden los que actúan en el paso. */
function RedAgente({ activos }: { activos: Partial<Record<string, string>> }) {
  const otros = AGENTES.filter((a) => a.id !== "orquestador");
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / otros.length;
    return [95 + 66 * Math.cos(a), 92 + 58 * Math.sin(a)] as const;
  };
  const orq = activos.orquestador !== undefined;
  return (
    <div className="red-agente">
      <div className="m3d-kicker">Red del agente</div>
      <svg viewBox="0 0 190 178" role="img" aria-label="Agentes activos en este paso">
        {otros.map((a, i) => {
          const [x, y] = pos(i);
          const on = activos[a.id] !== undefined;
          return <line key={a.id} x1={95} y1={92} x2={x} y2={y} stroke={on ? a.color : "#22385A"} strokeWidth={on ? 2 : 1} strokeDasharray={on ? "4 3" : undefined} className={on ? "flujo" : ""} />;
        })}
        <circle cx={95} cy={92} r={17} fill={orq ? "#F2A623" : "#16243A"} stroke="#F2A623" strokeWidth={1.5} />
        <text x={95} y={96} textAnchor="middle" fontSize={10} fontWeight={700} fill={orq ? "#0B1220" : "#B9C7D8"}>ORQ</text>
        {otros.map((a, i) => {
          const [x, y] = pos(i);
          const on = activos[a.id] !== undefined;
          return (
            <g key={a.id}>
              {on && <circle cx={x} cy={y} r={17} fill={a.color} opacity={0.2} className="latido" />}
              <circle cx={x} cy={y} r={12} fill={on ? a.color : "#16243A"} stroke={a.color} strokeWidth={1.5} />
              <text x={x} y={y + (y < 92 ? -17 : 25)} textAnchor="middle" fontSize={10} fill={on ? "#fff" : "#6F86A3"} fontWeight={on ? 700 : 400}>{a.nombre}</text>
            </g>
          );
        })}
      </svg>
      <ul>
        {AGENTES.filter((a) => activos[a.id]).map((a) => (
          <li key={a.id}><i style={{ background: a.color }} /><b>{a.nombre}</b> {activos[a.id]}</li>
        ))}
      </ul>
    </div>
  );
}
