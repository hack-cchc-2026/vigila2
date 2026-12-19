import { useState } from "react";
import { Corte, Mapa, COLOR } from "../modules/site-monitoring";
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

  const avanzar = () => {
    if (paso >= PASOS_DEMO.length) return;
    setDemo(PASOS_DEMO[paso].aplicar(demo));
    setPaso(paso + 1);
  };

  return (
    <div className="app">
      <header>
        <div>
          <b>Vigila2</b> · Vigía <span className="gris">· Obra A, Edificio Mirador Los Aromos · 15-dic-2027</span>
        </div>
        <div className="controles">
          <span className={`modo ${modo === "demo" ? "demo" : "vivo"}`}>{modo}</span>
          {!supabase && (
            <>
              <button onClick={avanzar} disabled={paso >= PASOS_DEMO.length}>
                ▶ {paso < PASOS_DEMO.length ? PASOS_DEMO[paso].titulo : (pregunta || aprobacion ? "Sigue en la tarjeta →" : "Demo completa")}
              </button>
              <button className="sec" onClick={() => { setDemo(DEMO_INICIAL); setPaso(0); }}>↺</button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="panel-mapa">
          <h3>Planta piso {piso} y faena</h3>
          <Mapa zonas={obra.zonas} piso={piso} preguntas={obra.preguntas} />
          <Leyenda />
        </section>

        <section className="panel-corte">
          <h3>Pisos</h3>
          <Corte zonas={obra.zonas} piso={piso} elegir={setPiso} />
        </section>

        <aside>
          {pregunta ? (
            <TarjetaPregunta p={pregunta} responder={(r) => setDemo(responderDemo(demo, pregunta.id, r))} enVivo={!!supabase} />
          ) : aprobacion ? (
            <TarjetaFirma a={aprobacion} decidir={(d) => setDemo(decidirDemo(demo, aprobacion.id, d))} enVivo={!!supabase} />
          ) : (
            <div className="tarjeta calma">✔️ Nada que hacer. Los agentes avisan si algo cambia.</div>
          )}

          {yeso && (
            <div className="tarjeta">
              <div className="kicker">Acopio A · planchas yeso-cartón</div>
              <div className="cifras">
                <div><b>{yeso.stock}</b><span>stock</span></div>
                <div><b>{yeso.reservado}</b><span>reservadas</span></div>
                <div><b style={{ color: yeso.stock - yeso.reservado < 120 ? COLOR.rojo : undefined }}>{yeso.stock - yeso.reservado}</b><span>disponible</span></div>
                <div><b>120</b><span>necesita piso 3</span></div>
              </div>
            </div>
          )}

          <div className="tarjeta bitacora">
            <div className="kicker">Qué pasó</div>
            {obra.bitacora.length === 0 && <p className="gris">Sin novedades.</p>}
            {obra.bitacora.map((b, i) => (
              <p key={i}>
                <span className="hora">{b.hora}</span>
                <b style={{ color: COLOR_AGENTE[b.agente] }}>{b.agente}</b> {b.texto}
              </p>
            ))}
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
  return (
    <div className="tarjeta pregunta">
      <div className="kicker" style={{ color: COLOR_AGENTE.vigia }}>📷 El Vigía pregunta</div>
      <p className="texto">{p.texto}</p>
      <div className="opciones">
        {p.opciones.map((o) => (
          // TODO(Exequiel): en vivo, la respuesta va al orquestador como evento (salida_confirmada).
          <button key={o} onClick={() => responder(o)} disabled={enVivo} title={enVivo ? "Pendiente: conectar con el orquestador" : ""}>{o}</button>
        ))}
      </div>
      <p className="nota">Un toque. También llega por WhatsApp al capataz.</p>
    </div>
  );
}

function TarjetaFirma({ a, decidir, enVivo }: { a: Aprobacion; decidir: (d: Aprobacion["decision"]) => void; enVivo: boolean }) {
  return (
    <div className="tarjeta firma">
      <div className="kicker">✍️ Para firmar · jefe de obra</div>
      <p className="texto">{a.summary}</p>
      <div className="opciones">
        <button className="ok" onClick={() => decidir("aprobada")} disabled={enVivo}>Firmar</button>
        <button className="sec" onClick={() => decidir("corregida")} disabled={enVivo}>Corregir</button>
        <button className="sec" onClick={() => decidir("rechazada")} disabled={enVivo}>Rechazar</button>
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
      <span>📷 cámara · ❓ pregunta abierta</span>
    </div>
  );
}
