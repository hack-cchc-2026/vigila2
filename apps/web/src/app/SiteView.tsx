import { useEffect, useState } from "react";
import { Camera, CircleCheck, CircleHelp, PenLine, Play, RotateCcw } from "lucide-react";
import { Corte, Mapa, COLOR } from "../modules/site-monitoring";
import { askCaseManagement } from "../modules/case-management";
import {
  DEMO_INICIAL, PASOS_DEMO, decidirDemo, responderDemo, supabase, useObraEnVivo,
  type Aprobacion, type EstadoObra, type Pregunta,
} from "../shared/site-data";

const COLOR_AGENTE: Record<string, string> = {
  vigia: "#0F766E", bodega: "#B45309", restricciones: "#4338CA", aviso: "#B91C1C", escaneo: "#A21CAF", whatsapp: "#15803D",
  orquestador: "#1C1917", "jefe de obra": "#57534E",
};

export default function App() {
  const enVivo = useObraEnVivo();
  // ?step=N salta a un momento de la demo: 1 faltante · 2 pregunta · 3 respondida · 4 firmada
  const [inicio] = useState(() => demoHasta(Number(new URLSearchParams(location.search).get("step") ?? 0)));
  const [demo, setDemo] = useState<EstadoObra>(inicio.obra);
  const [paso, setPaso] = useState(inicio.paso);
  const [piso, setPiso] = useState(3);
  const obra = enVivo ?? demo;
  const modo = supabase ? "en vivo" : "demo";

  const pregunta = obra.preguntas.find((p) => !p.respuesta);
  const aprobacion = obra.aprobaciones.find((a) => !a.decision);
  const yeso = obra.inventario.find((i) => i.material === "plancha-yeso-carton-15mm");

  useEffect(() => {
    if (!supabase) return;
    void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    const timer = window.setInterval(() => {
      void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const avanzar = () => {
    if (paso >= PASOS_DEMO.length) return;
    setDemo(PASOS_DEMO[paso].aplicar(demo));
    setPaso(paso + 1);
  };

  return (
    <div className="app">
      <header className="dui-navbar bg-base-100 border-b border-base-300">
        <div className="dui-navbar-start">
          <b className="text-primary">Vigila2</b> · Vigía <span className="gris">· Obra A, Edificio Mirador Los Aromos · 15-dic-2027</span>
        </div>
        <div className="dui-navbar-end controles">
          <span className={`dui-badge ${modo === "demo" ? "dui-badge-warning" : "dui-badge-success"}`}>{modo}</span>
          {!supabase && (
            <>
              <button className="dui-btn dui-btn-primary" onClick={avanzar} disabled={paso >= PASOS_DEMO.length}>
                <Play /> {paso < PASOS_DEMO.length ? PASOS_DEMO[paso].titulo : (pregunta || aprobacion ? "Sigue en la tarjeta →" : "Demo completa")}
              </button>
              <button className="dui-btn dui-btn-ghost" onClick={() => { setDemo(DEMO_INICIAL); setPaso(0); }} aria-label="Reiniciar demo" title="Reiniciar demo"><RotateCcw /></button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="dui-card panel-mapa bg-base-100 shadow-sm">
          <div className="dui-card-body">
          <h3>Planta piso {piso} y faena</h3>
          <Mapa zonas={obra.zonas} piso={piso} preguntas={obra.preguntas} />
          <Leyenda />
          </div>
        </section>

        <section className="dui-card panel-corte bg-base-100 shadow-sm">
          <div className="dui-card-body">
          <h3>Pisos</h3>
          <Corte zonas={obra.zonas} piso={piso} elegir={setPiso} />
          </div>
        </section>

        <aside>
          {pregunta ? (
            <TarjetaPregunta
              p={pregunta}
              responder={(r) => {
                if (!supabase) {
                  setDemo(responderDemo(demo, pregunta.id, r));
                  return;
                }
                void askCaseManagement({ request: "answer_question", id: pregunta.id, answer: r }).catch(() => undefined);
              }}
              enVivo={!!supabase}
            />
          ) : aprobacion ? (
            <TarjetaFirma a={aprobacion} decidir={(d) => setDemo(decidirDemo(demo, aprobacion.id, d))} enVivo={!!supabase} />
          ) : (
            <div className="dui-card tarjeta calma bg-base-100 shadow-sm"><div className="dui-card-body"><span><CircleCheck className="tono-ok" /> Nada que hacer. Los agentes avisan si algo cambia.</span></div></div>
          )}

          {yeso && (
            <div className="dui-card tarjeta bg-base-100 shadow-sm">
              <div className="dui-card-body">
              <div className="kicker">Acopio A · planchas yeso-cartón</div>
              <div className="dui-stats dui-stats-vertical sm:dui-stats-horizontal shadow-none w-full">
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">{yeso.stock}</div><div className="dui-stat-desc">stock</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">{yeso.reservado}</div><div className="dui-stat-desc">reservadas</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl" style={{ color: yeso.stock - yeso.reservado < 120 ? COLOR.rojo : undefined }}>{yeso.stock - yeso.reservado}</div><div className="dui-stat-desc">disponible</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">120</div><div className="dui-stat-desc">necesita piso 3</div></div>
              </div>
              </div>
            </div>
          )}

          <div className="dui-card tarjeta bitacora bg-base-100 shadow-sm">
            <div className="dui-card-body">
            <div className="kicker">Qué pasó</div>
            {obra.bitacora.length === 0 && <p className="gris">Sin novedades.</p>}
            {obra.bitacora.map((b, i) => (
              <p key={i}>
                <span className="hora">{b.hora}</span>
                <b style={{ color: COLOR_AGENTE[b.agente] }}>{b.agente}</b> {b.texto}
              </p>
            ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function demoHasta(n: number): { obra: EstadoObra; paso: number } {
  let obra = DEMO_INICIAL, paso = 0;
  for (; paso < Math.min(n, PASOS_DEMO.length); paso++) obra = PASOS_DEMO[paso].aplicar(obra);
  if (n >= 3) obra = responderDemo(obra, "p-demo-1", "Piso 2");
  if (n >= 4) obra = decidirDemo(obra, "a-demo-1", "aprobada");
  return { obra, paso };
}

function TarjetaPregunta({ p, responder, enVivo }: { p: Pregunta; responder: (r: string) => void; enVivo: boolean }) {
  const bodega = p.agente === "inventory" || p.agente === "bodega";
  return (
    <div className="dui-card tarjeta pregunta bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker" style={{ color: bodega ? COLOR_AGENTE.bodega : COLOR_AGENTE.vigia }}>
        {bodega ? "Bodega avisa" : <><Camera /> El Vigía pregunta</>}
      </div>
      <p className="texto">{p.texto}</p>
      <div className="opciones">
        {p.opciones.map((o) => (
          <button key={o} className="dui-btn dui-btn-primary" onClick={() => responder(o)}>{o}</button>
        ))}
      </div>
      <p className="nota">{enVivo ? "Un toque. El aviso también puede salir por WhatsApp." : "Un toque. También llega por WhatsApp al capataz."}</p>
      </div>
    </div>
  );
}

function TarjetaFirma({ a, decidir, enVivo }: { a: Aprobacion; decidir: (d: Aprobacion["decision"]) => void; enVivo: boolean }) {
  return (
    <div className="dui-card tarjeta firma bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker"><PenLine /> Para firmar · jefe de obra</div>
      <p className="texto">{a.summary}</p>
      <div className="opciones">
        <button className="dui-btn dui-btn-success" onClick={() => decidir("aprobada")} disabled={enVivo}>Firmar</button>
        <button className="dui-btn" onClick={() => decidir("corregida")} disabled={enVivo}>Corregir</button>
        <button className="dui-btn dui-btn-ghost" onClick={() => decidir("rechazada")} disabled={enVivo}>Rechazar</button>
      </div>
      </div>
    </div>
  );
}

function Leyenda() {
  return (
    <div className="leyenda">
      {(["verde", "amarillo", "rojo"] as const).map((e) => (
        <span key={e}><i style={{ background: COLOR[e] }} />{{ verde: "sin problemas", amarillo: "en riesgo", rojo: "detenido o por detenerse" }[e]}</span>
      ))}
      <span><Camera /> cámara · <CircleHelp /> pregunta abierta</span>
    </div>
  );
}
