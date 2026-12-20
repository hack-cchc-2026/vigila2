import { useState } from "react";
import { CircleCheck, CircleHelp, Play, RotateCcw } from "lucide-react";
import { Corte, Mapa, COLOR } from "./site-map";
import { QuestionCard, SignatureCard } from "../modules/case-management";
import type { ObraA } from "./useObraA";
import { PASOS_DEMO } from "../shared/site-data";

const COLOR_AGENTE: Record<string, string> = {
  bodega: "#B45309", restricciones: "#4338CA", aviso: "#B91C1C", whatsapp: "#15803D",
  orquestador: "#1C1917", "jefe de obra": "#57534E",
};

export default function App({ obraA }: { obraA: ObraA }) {
  const { obra, paso, live, avanzar, reiniciar } = obraA;
  const [piso, setPiso] = useState(3);
  const modo = live ? "en vivo" : "demo";

  const pregunta = obra.preguntas.find((p) => !p.respuesta);
  const aprobacion = obra.aprobaciones.find((a) => !a.decision);
  const yeso = obra.inventario.find((i) => i.material === "plancha-yeso-carton-15mm");

  return (
    <div className="app">
      <header className="dui-navbar bg-base-100 border-b border-base-300">
        <div className="dui-navbar-start">
          <b className="text-primary">Vigila2</b> <span className="gris">· Obra A, Edificio Mirador Los Aromos · 15-dic-2027</span>
        </div>
        <div className="dui-navbar-end controles">
          <span className={`dui-badge ${modo === "demo" ? "dui-badge-warning" : "dui-badge-success"}`}>{modo}</span>
          {!live && (
            <>
              <button className="dui-btn dui-btn-primary" onClick={avanzar} disabled={paso >= PASOS_DEMO.length}>
                <Play /> {paso < PASOS_DEMO.length ? PASOS_DEMO[paso].titulo : (pregunta || aprobacion ? "Sigue en la tarjeta →" : "Demo completa")}
              </button>
              <button className="dui-btn dui-btn-ghost" onClick={reiniciar} aria-label="Reiniciar demo" title="Reiniciar demo"><RotateCcw /></button>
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
            <QuestionCard key={pregunta.id} question={pregunta} live={live} onAnswer={(r) => obraA.responder(pregunta.id, r)} />
          ) : aprobacion ? (
            <SignatureCard approval={aprobacion} live={live} onDecide={(d) => obraA.decidir(aprobacion.id, d)} />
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

function Leyenda() {
  return (
    <div className="leyenda">
      {(["verde", "amarillo", "rojo"] as const).map((e) => (
        <span key={e}><i style={{ background: COLOR[e] }} />{{ verde: "sin problemas", amarillo: "en riesgo", rojo: "detenido o por detenerse" }[e]}</span>
      ))}
      <span><CircleHelp /> pregunta abierta</span>
    </div>
  );
}
