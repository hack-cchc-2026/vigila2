// Mapa 3D de la faena con la historia de Libera. Fondo: PredictiveArcCanvas (ThreeUI).
import "@designcodeio/threeui/style.css";
import { PredictiveArcCanvas } from "@designcodeio/threeui";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Bot, Camera, CircleCheck, CirclePause, Cog, Eye, MapPin, OctagonX, Play, ScanLine, TriangleAlert, Video,
} from "lucide-react";
import { Asistente } from "../../../integrations/voice/Assistant";
import {
  AGENTES, AGENTES_POR_PASO, CAMARAS, COLOR_SEMAFORO, PASOS, ZONAS,
  historialZona, parosHasta, type ZonaId,
} from "../../../demo/scenarios/libera";
import { crearEscena, type Escena } from "./scene";
import { responder } from "../../case-management";
import {
  estadoBodega, pasoCamara, type EstadoBodega,
  PanelBodega, SimulacionBodega,
  admiteSimulacion, escenaBodega, indicador, resumenSimulado, useSimulacionBodega,
} from "../../inventory";
import { PUNTOS, useRedCamaras, type CamaraId } from "../../../integrations/camera-network/cameras";
import "./map-3d.css";
import "../../../integrations/camera-network/network.css";

const CamaraYolo = lazy(() => import("../cameras/CameraYolo").then((m) => ({ default: m.CamaraYolo })));
const Escaner = lazy(() => import("../../document-processing").then((m) => ({ default: m.Escaner })));
const VistaCamara = lazy(() => import("../../../integrations/camera-network/CameraView").then((m) => ({ default: m.VistaCamara })));
const MuroCamaras = lazy(() => import("../../../integrations/camera-network/CameraView").then((m) => ({ default: m.MuroCamaras })));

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
  const [zona, setZona] = useState<ZonaId | null>(() => (new URLSearchParams(location.search).get("zone") as ZonaId) || null);
  const [simulando, setSimulando] = useState(() => admiteSimulacion && new URLSearchParams(location.search).get("inventory") === "simulation");
  const control = useSimulacionBodega(simulando);
  const sim = control.estado;
  const cambiarSimulacion = (activa: boolean) => {
    const url = new URL(location.href);
    if (activa) url.searchParams.set("inventory", "simulation");
    else url.searchParams.delete("inventory");
    history.replaceState(null, "", url);
    setSimulando(activa);
  };
  const [modal, setModal] = useState<Modal | null>(() => {
    const q = new URLSearchParams(location.search);
    const cam = PUNTOS.find((p) => p.id === q.get("cam"));
    if (cam) return { tipo: "red", cam: cam.id };
    if (q.has("camaras")) return { tipo: "muro" };
    if (q.get("yolo")) return { tipo: "camara", titulo: "Prueba", fuente: q.get("yolo")! };
    if (q.get("scanner")) return { tipo: "escaner", titulo: CAMARAS.acc!.titulo };
    return null;
  });
  const montaje = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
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
    if (simulando) {
      if (sim) escena.current?.mostrar(escenaBodega(sim), ["Bodega"]);
      return;
    }
    escena.current?.mostrar(PASOS[paso], Object.keys(activos).map((a) => AGENTES.find((x) => x.id === a)!.nombre));
  }, [paso, activos, simulando, sim]);
  useEffect(() => {
    escena.current?.elegir(zona);
  }, [zona]);
  useEffect(() => { panel.current?.scrollTo(0, 0); }, [zona, paso]);

  const p = PASOS[paso];
  const bodega = estadoBodega(paso, firmados);
  const enBodega = zona === "bod" || zona === "acA";
  const abrirBodega = () => setZona("bod");
  const confirmar = () => setFirmados({ ...firmados, [pasoCamara]: true });
  const revisar = paso === pasoCamara && bodega.pendiente > 0;
  const falta = revisar || (!!p.aprobacion && !firmados[paso]);

  useEffect(() => {
    if (simulando) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || modal) return;
      if (e.key === "ArrowRight" && !falta) setPaso((n) => Math.min(PASOS.length - 1, n + 1));
      if (e.key === "ArrowLeft") setPaso((n) => Math.max(0, n - 1));
      if (e.key === "Escape") setZona(null);
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [falta, modal, setPaso, simulando]);

  return (
    <div className="m3d">
      <div className="m3d-fondo">
        <PredictiveArcCanvas mode="light" brightness={1} speed={0.6} archHeight={0.55} hue={-25} />
      </div>
      <div className="m3d-lienzo" ref={montaje} />

      {!simulando && <div className="m3d-pasos">
        {PASOS.map((q, i) => (
          <button key={q.chip} className={`dui-btn dui-btn-sm ${i === paso ? "dui-btn-primary" : i < paso ? "dui-btn-outline" : ""}`} onClick={() => setPaso(i)} disabled={(i > paso && falta) || (i > pasoCamara && bodega.pendiente > 0)}>
            {i + 1} · {q.chip}
          </button>
        ))}
      </div>}

      <RedAgent activos={simulando ? {} : activos} bodega={simulando ? indicador(sim) : bodega} abrir={abrirBodega} enBodega={simulando || enBodega} />
      <Asistente key={String(simulando)} responder={(q) => simulando ? resumenSimulado(sim) : responder(q, paso, firmados)} />

      {simulando ? <SimulacionBodega control={control} salir={() => cambiarSimulacion(false)} /> : (
      <aside className="m3d-panel" ref={panel}>
        <div className="m3d-tabs dui-tabs dui-tabs-box" role="tablist">
          <button role="tab" aria-selected={!zona} className={`dui-tab flex-1 ${!zona ? "dui-tab-active" : ""}`} onClick={() => setZona(null)}>Paso {paso + 1}</button>
          <button role="tab" aria-selected={!!zona} className={`dui-tab flex-1 min-w-0 ${zona ? "dui-tab-active" : ""}`} onClick={() => setZona(zona ?? p.burbuja[0])}>
            <span className="truncate">Zona{zona ? ` · ${ZONAS.find((z) => z.id === zona)!.nombre.split(" · ")[0]}` : ""}</span>
          </button>
        </div>

        {admiteSimulacion && (enBodega || !zona) && (
          <button className="dui-btn dui-btn-primary dui-btn-outline dui-btn-sm" onClick={() => cambiarSimulacion(true)}><Play /> Simulación de Bodega</button>
        )}
        {enBodega ? (
          <>
            <PanelBodega b={bodega} consumido={p.consumido} confirmar={confirmar} />
            <details>
              <summary>Ficha de zona · {zona === "bod" ? "Bodega" : "Acopio A"}</summary>
              <FichaZona id={zona} paso={paso} abrir={setModal} />
            </details>
          </>
        ) : zona ? (
          <FichaZona id={zona} paso={paso} abrir={setModal} />
        ) : (
          <>
            <div className="m3d-kicker">Libera · paso {paso + 1} de {PASOS.length}</div>
            <h2>{p.titulo}</h2>
            <div className="m3d-fila"><span><Eye /> El agente ve</span><p>{p.ve}</p></div>
            <div className="m3d-fila"><span><Cog /> El agente hace</span><p>{p.hace}</p></div>

            <PanelBodega b={bodega} consumido={p.consumido} confirmar={confirmar} abrir={abrirBodega} />

            <div className="m3d-pines dui-card bg-base-200 p-3">
              <div className="m3d-kicker">Restricciones en el mapa</div>
              {p.pines.map(([id, , largo, s]) => (
                <p key={largo} onClick={() => setZona(id)} className="cursor-pointer hover:text-primary"><i style={{ background: COLOR_SEMAFORO[s] }} />{largo}</p>
              ))}
            </div>

            {p.aprobacion && (
              <div className={`m3d-firma dui-card gap-2 border-2 p-3 ${firmados[paso] ? "border-success" : "border-warning"}`}>
                <p>Jefe de obra: {p.aprobacion}</p>
                {firmados[paso] ? <b className="text-success"><CircleCheck /> Firmado</b> : <button className="dui-btn dui-btn-success" onClick={() => setFirmados({ ...firmados, [paso]: true })}>Aprobar</button>}
              </div>
            )}
          </>
        )}

        <div className="flex gap-2">
          <button className="dui-btn flex-1" onClick={() => setModal({ tipo: "muro" })}><Video /> Cámaras{enVivo ? ` · ${enVivo} en vivo` : ""}</button>
          <button className="dui-btn flex-1" onClick={() => setModal({ tipo: "escaner", titulo: CAMARAS.acc!.titulo })}><ScanLine /> Escanear guía</button>
        </div>
        <div className="m3d-nav">
          <button className="dui-btn" onClick={() => setPaso(Math.max(0, paso - 1))} disabled={paso === 0} aria-label="Paso anterior" title="Paso anterior"><ArrowLeft /></button>
          <button className="dui-btn dui-btn-primary flex-1" onClick={() => falta ? setZona(null) : setPaso(Math.min(PASOS.length - 1, paso + 1))} disabled={paso === PASOS.length - 1 || (falta && !zona)}>
            {revisar ? "Revisar salida" : falta ? (zona ? "Ver firma pendiente" : "Falta la firma") : <>Siguiente <ArrowRight /></>}
          </button>
        </div>
        <p className="m3d-nota">Clic en una zona para ver su ficha · en una miniatura para ver su cámara · arrastra para girar · datos ficticios</p>
      </aside>)}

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
  const Icono = { rojo: OctagonX, amarillo: TriangleAlert, verde: CircleCheck }[peor];
  const cam = CAMARAS[id] ?? (PUNTOS.some((x) => x.zona === id) ? { titulo: PUNTOS.find((x) => x.zona === id)!.titulo, escanea: false } : undefined);
  const puntoRed = PUNTOS.find((x) => x.zona === id);
  return (
    <div className="ficha">
      <div className="m3d-kicker">Ficha de zona</div>
      <h2>{z.nombre}</h2>
      {z.sub && <p className="ficha-sub">{z.sub}</p>}
      <p className={`dui-alert dui-alert-soft font-bold ${peor === "rojo" ? "dui-alert-error" : peor === "amarillo" ? "dui-alert-warning" : "dui-alert-success"}`}><Icono /> {peor === "rojo" ? "Detenida o por detenerse" : peor === "amarillo" ? "En riesgo" : "Se puede trabajar"}</p>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><CirclePause /> Paros</div>
        {paros.length === 0 && <p className="gris3d">Sin paros registrados esta semana.</p>}
        {paros.map((x) => (
          <p key={x.causa} className="ficha-item">
            <b>{x.horas} h × {x.personas} pers. = {x.horas * x.personas} HH</b>
            <span>{x.causa}</span>
            <em className={`dui-badge dui-badge-sm dui-badge-soft self-start not-italic ${x.abierto ? "dui-badge-error" : "dui-badge-success"}`}>{x.abierto ? "abierto" : `resuelto en paso ${x.resuelto! + 1}`}</em>
          </p>
        ))}
      </section>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><MapPin /> Restricciones</div>
        {pines.length === 0 && <p className="gris3d">Ninguna abierta en este paso.</p>}
        {pines.map(([, , largo, s]) => <p key={largo} className="ficha-pin"><i style={{ background: COLOR_SEMAFORO[s] }} />{largo}</p>)}
      </section>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><Bot /> Lo que hizo el agente aquí</div>
        {historial.length === 0 && <p className="gris3d">Todavía nada.</p>}
        <ol className="ficha-hist">
          {historial.map(({ i, p: q }) => <li key={i}><b>{i + 1} · {q.chip}</b> {q.hace}</li>)}
        </ol>
      </section>

      {cam && (
        <div className="flex gap-2">
          <button className="dui-btn flex-1" onClick={() => abrir(puntoRed ? { tipo: "red", cam: puntoRed.id } : { tipo: "camara", titulo: cam.titulo })}><Camera /> Ver cámara (YOLO)</button>
          {cam.escanea && <button className="dui-btn flex-1" onClick={() => abrir({ tipo: "escaner", titulo: cam.titulo })}><ScanLine /> Escanear</button>}
        </div>
      )}
    </div>
  );
}

/** La red del agente: el orquestador al centro y los 5 agentes; se encienden los que actúan en el paso. */
function RedAgent({ activos, bodega, abrir, enBodega }: {
  activos: Partial<Record<string, string>>; bodega: Pick<EstadoBodega, "estado" | "mensaje">; abrir: () => void; enBodega: boolean;
}) {
  const color = { riesgo: "#ff8582", revisar: "#ffc05a", cubierto: "#4adea6" }[bodega.estado];
  const otros = AGENTES.filter((a) => a.id !== "orquestador").map((a) =>
    a.id === "bodega" && (activos.bodega || enBodega) ? { ...a, color } : a
  );
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / otros.length;
    return [95 + 66 * Math.cos(a), 92 + 58 * Math.sin(a)] as const;
  };
  const orq = activos.orquestador !== undefined;
  return (
    <div className="red-agente dui-card">
      <div className="m3d-kicker">Red del agente</div>
      <svg viewBox="0 0 190 178" role="group" aria-label="Agents activos en este paso">
        {otros.map((a, i) => {
          const [x, y] = pos(i);
          const on = activos[a.id] !== undefined || (a.id === "bodega" && enBodega);
          return <line key={a.id} x1={95} y1={92} x2={x} y2={y} stroke={on ? a.color : undefined} strokeWidth={on ? 2 : 1} strokeDasharray={on ? "4 3" : undefined} className={on ? "flujo" : "stroke-base-300"} />;
        })}
        <circle cx={95} cy={92} r={17} className={`stroke-primary ${orq ? "fill-primary" : "fill-base-200"}`} strokeWidth={1.5} />
        <text x={95} y={96} textAnchor="middle" fontSize={10} fontWeight={700} className={orq ? "fill-primary-content" : "fill-base-content"}>ORQ</text>
        {otros.map((a, i) => {
          const [x, y] = pos(i);
          const esBodega = a.id === "bodega";
          const on = activos[a.id] !== undefined || (esBodega && enBodega);
          return (
            <g key={a.id} className={esBodega ? "bod-nodo" : undefined}
              role={esBodega ? "button" : undefined} tabIndex={esBodega ? 0 : undefined}
              aria-label={esBodega ? `Abrir Bodega. ${bodega.mensaje}` : undefined}
              onClick={esBodega ? abrir : undefined}
              onKeyDown={esBodega ? (e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); }
              } : undefined}>
              {esBodega && <circle cx={x} cy={y} r={14} className="bod-onda" fill="none" stroke={a.color} />}
              {on && <circle cx={x} cy={y} r={17} fill={a.color} opacity={0.2} className="latido" />}
              <circle cx={x} cy={y} r={12} fill={on ? a.color : undefined} className={on ? undefined : "fill-base-200"} stroke={a.color} strokeWidth={1.5} />
              <text x={x} y={y + (y < 92 ? -17 : 25)} textAnchor="middle" fontSize={10} className={on ? "fill-base-content" : "fill-base-content/60"} fontWeight={on ? 700 : 400}>{a.nombre}</text>
            </g>
          );
        })}
      </svg>
      <ul>
        {AGENTES.filter((a) => activos[a.id] || (a.id === "bodega" && enBodega)).map((a) => (
          <li key={a.id}><i style={{ background: a.id === "bodega" ? color : a.color }} /><b>{a.nombre}</b> {a.id === "bodega" ? bodega.mensaje : activos[a.id]}</li>
        ))}
      </ul>
    </div>
  );
}
