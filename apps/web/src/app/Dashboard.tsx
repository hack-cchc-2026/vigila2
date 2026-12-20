// Dashboard de la semana (historia de Libera, datos ficticios) + WhatsApp de la obra simulado.
import { useState, type ReactNode } from "react";
import { CircleCheck, CirclePause, OctagonX, PenLine, TriangleAlert, Volume2 } from "lucide-react";
import { PASOS, PEDIDO_CEMENTO, SEMANA, ZONAS, approvalsThrough, parosHasta } from "../demo/scenarios/libera";
import type { EstadoHistoria } from "./site-map";
import { informeDelDia } from "../modules/case-management";
import { estadoBodega } from "../modules/inventory";
import { hablar } from "../integrations/voice/voice";
import { WhatsApp } from "../integrations/whatsapp/WhatsAppPanel";
import "./dashboard.css";

const SERIE = "#362AEE"; // un solo color de serie: primario de la marca
const ESTADO = { liberadas: "#0aac23", enRiesgo: "#fbb315", vencidas: "#dc3c3d" } as const; // paleta de estado

type Tip = { x: number; y: number; texto: string } | null;

export function Dashboard({ paso, setPaso, firmados, limit, onReview }: EstadoHistoria & { onReview: (step: number) => void }) {
  const [tip, setTip] = useState<Tip>(null);
  const [tablas, setTablas] = useState<Record<string, boolean>>({});
  const p = PASOS[paso];
  const bodega = estadoBodega(paso, firmados);
  const r = SEMANA.restricciones[paso];
  const paros = parosHasta(paso);
  const hhTotal = paros.reduce((s, x) => s + x.horas * x.personas, 0);
  const hhAbiertas = paros.filter((x) => x.abierto).reduce((s, x) => s + x.horas * x.personas, 0);
  const porFirmar = approvalsThrough(paso, firmados).filter((item) => !item.signed);
  const pendientes = porFirmar.length;
  const cerrada = paso === PASOS.length - 1;
  const ppc = cerrada ? [...SEMANA.ppc, SEMANA.ppcCierre] : SEMANA.ppc;
  const ver = (k: string) => setTablas({ ...tablas, [k]: !tablas[k] });
  const mover = (e: React.MouseEvent, texto: string) => setTip({ x: e.clientX, y: e.clientY, texto });

  // paros por zona (HH), de mayor a menor
  const porZona = ZONAS.map((z) => ({
    zona: z,
    hh: paros.filter((x) => x.zona === z.id).reduce((s, x) => s + x.horas * x.personas, 0),
    abierto: paros.some((x) => x.zona === z.id && x.abierto),
  })).filter((x) => x.hh > 0).sort((a, b) => b.hh - a.hh);
  const maxHH = Math.max(1, ...porZona.map((x) => x.hh));

  return (
    <>
    <div className="dash-wrap">
      <div className="dash">
        <div className="dash-principal">
          <header className="dash-cab">
            <div>
              <div className="dash-kicker">Semana 23 · faena de Libera (ficticia)</div>
              <h1>¿Cómo vamos?</h1>
              <p className="dash-sub">Al paso {paso + 1} · {p.chip}: {p.titulo}</p>
            </div>
            <div className="dash-acc">
              <select className="dui-select" value={paso} onChange={(e) => setPaso(Number(e.target.value))} aria-label="Momento de la semana">
                {PASOS.map((q, i) => <option key={q.chip} value={i} disabled={i > limit}>{i + 1} · {q.chip}</option>)}
              </select>
              <button className="dui-btn dui-btn-primary" onClick={() => hablar(informeDelDia(paso, firmados))}><Volume2 /> Escuchar informe</button>
            </div>
          </header>

          <section className="dui-stats dash-kpis shadow-sm">
            <Kpi valor={`${r.liberadas}/${r.total}`} etiqueta="restricciones liberadas" detalle={`${Math.round((r.liberadas / r.total) * 100)} %`} />
            <Kpi valor={String(r.vencidas)} etiqueta="vencidas" estado={r.vencidas ? <OctagonX className="tono-error" /> : OK} />
            <Kpi valor={`${hhAbiertas}`} etiqueta="HH detenidas abiertas" detalle={`${hhTotal} HH en la semana`} estado={hhAbiertas ? <CirclePause className="tono-riesgo" /> : OK} />
            <Kpi valor={`${bodega.pendiente ? "≈" : ""}${p.consumido ? PEDIDO_CEMENTO : p.stock}/${PEDIDO_CEMENTO}`} etiqueta="sacos cemento losa P4" estado={bodega.faltan ? <TriangleAlert className="tono-riesgo" /> : OK} detalle={bodega.mensaje} />
            <Kpi valor={String(pendientes)} etiqueta="por firmar" estado={pendientes ? <PenLine className="tono-riesgo" /> : OK}
              detalle={pendientes > 0 && <button className="dui-btn dui-btn-outline dui-btn-sm" onClick={() => onReview(porFirmar[0].i)}>Revisar en el gemelo</button>} />
            <Kpi valor={cerrada ? `${SEMANA.ppcCierre.valor} %` : "en curso"} etiqueta="PPC de la semana" detalle={cerrada ? `+${SEMANA.ppcCierre.valor - SEMANA.ppc[SEMANA.ppc.length - 1].valor} pts vs S22` : "se calcula al cierre"} />
          </section>

          <div className="dash-graficos">
            {/* PPC por semana: magnitud por período → barras verticales, una serie */}
            <figure className="dui-card dash-fig bg-base-100 shadow-sm">
              <figcaption><b>PPC por semana</b><span>% de lo programado que se cumplió</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => ver("ppc")}>{tablas.ppc ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
              {tablas.ppc ? (
                <table className="dui-table"><thead><tr><th>Semana</th><th>PPC</th></tr></thead><tbody>{ppc.map((x) => <tr key={x.semana}><td>{x.semana}</td><td>{x.valor} %</td></tr>)}</tbody></table>
              ) : (
                <svg viewBox="0 0 320 170" className="dash-svg" role="img" aria-label="PPC por semana">
                  {[0, 25, 50, 75, 100].map((v) => (
                    <g key={v}><line x1={34} x2={312} y1={145 - v * 1.25} y2={145 - v * 1.25} className={v ? "grilla" : "eje"} /><text x={28} y={149 - v * 1.25} className="tick" textAnchor="end">{v}</text></g>
                  ))}
                  {[...SEMANA.ppc, SEMANA.ppcCierre].map((x, i) => {
                    const real = ppc.find((q) => q.semana === x.semana);
                    const bx = 48 + i * 54, h = (real?.valor ?? 0) * 1.25;
                    return (
                      <g key={x.semana} onMouseMove={(e) => mover(e, real ? `${x.semana}: ${real.valor} %` : `${x.semana}: en curso`)} onMouseLeave={() => setTip(null)}>
                        <rect x={bx - 6} y={20} width={42} height={125} fill="transparent" />
                        {real ? <path d={barra(bx, 145, 30, h)} fill={SERIE} /> : <rect x={bx} y={20} width={30} height={125} className="encurso" rx={4} />}
                        <text x={bx + 15} y={160} className="tick" textAnchor="middle">{x.semana}</text>
                        {real && i === ppc.length - 1 && <text x={bx + 15} y={140 - h} className="valor" textAnchor="middle">{real.valor} %</text>}
                      </g>
                    );
                  })}
                </svg>
              )}
            </figure>

            {/* HH detenidas por zona: barras horizontales ordenadas, una serie; estado con ícono + texto */}
            <figure className="dui-card dash-fig bg-base-100 shadow-sm">
              <figcaption><b>Paros por zona</b><span>horas-hombre detenidas esta semana</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => ver("paros")}>{tablas.paros ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
              {tablas.paros ? (
                <table className="dui-table"><thead><tr><th>Zona</th><th>HH</th><th>Causa</th><th>Estado</th></tr></thead><tbody>
                  {paros.map((x) => <tr key={x.causa}><td>{ZONAS.find((z) => z.id === x.zona)!.nombre}</td><td>{x.horas * x.personas}</td><td>{x.causa}</td><td>{x.abierto ? "abierto" : "resuelto"}</td></tr>)}
                </tbody></table>
              ) : porZona.length === 0 ? <p className="gris">Sin paros.</p> : (
                <div className="dash-hbarras">
                  {porZona.map((x) => (
                    <div key={x.zona.id} className="hb" onMouseMove={(e) => mover(e, `${x.zona.nombre}: ${x.hh} HH · ${paros.filter((q) => q.zona === x.zona.id).map((q) => q.causa).join("; ")}`)} onMouseLeave={() => setTip(null)}>
                      <span className="hb-nom">{x.zona.nombre.split(" · ")[0]}</span>
                      <span className="hb-pista"><i style={{ width: `${(x.hh / maxHH) * 100}%`, background: SERIE }} /></span>
                      <b>{x.hh}</b>
                      <span className={`dui-badge dui-badge-sm ${x.abierto ? "dui-badge-warning" : "dui-badge-success dui-badge-soft"}`}>{x.abierto ? <><CirclePause /> abierto</> : <><CircleCheck /> resuelto</>}</span>
                    </div>
                  ))}
                  <p className="dash-nota">El paro de la losa P4 no aparece: es el que el agente evitó.</p>
                </div>
              )}
            </figure>

            {/* Restricciones por estado: barra segmentada con paleta de estado, leyenda y etiquetas */}
            <figure className="dui-card dash-fig ancha bg-base-100 shadow-sm">
              <figcaption><b>Restricciones por estado</b><span>{r.total} en la semana</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => ver("restr")}>{tablas.restr ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
              {tablas.restr ? (
                <table className="dui-table"><thead><tr><th>Estado</th><th>Cantidad</th></tr></thead><tbody>
                  <tr><td>Liberadas</td><td>{r.liberadas}</td></tr><tr><td>En riesgo</td><td>{r.enRiesgo}</td></tr><tr><td>Vencidas</td><td>{r.vencidas}</td></tr>
                </tbody></table>
              ) : (
                <>
                  <div className="dash-seg">
                    {([["liberadas", "Liberadas", r.liberadas], ["enRiesgo", "En riesgo", r.enRiesgo], ["vencidas", "Vencidas", r.vencidas]] as const).map(([k, et, n]) =>
                      n > 0 && (
                        <i key={k} style={{ flex: n, background: ESTADO[k] }} onMouseMove={(e) => mover(e, `${et}: ${n}`)} onMouseLeave={() => setTip(null)}>
                          <span style={{ color: k === "enRiesgo" ? "#0b0b0b" : "#fff" }}>{n}</span>
                        </i>
                      ))}
                  </div>
                  <div className="dash-leyenda">
                    <span><i style={{ background: ESTADO.liberadas }} /><CircleCheck /> Liberadas</span>
                    <span><i style={{ background: ESTADO.enRiesgo }} /><TriangleAlert /> En riesgo</span>
                    <span><i style={{ background: ESTADO.vencidas }} /><OctagonX /> Vencidas</span>
                  </div>
                </>
              )}
            </figure>
          </div>
        </div>

        <WhatsApp paso={paso} firmados={firmados} />
      </div>
    </div>
    {tip && <div className="dash-tip" style={{ left: tip.x + 12, top: tip.y + 12 }}>{tip.texto}</div>}
    </>
  );
}

const OK = <CircleCheck className="tono-ok" />;

function Kpi({ valor, etiqueta, detalle, estado }: { valor: string; etiqueta: string; detalle?: ReactNode; estado?: ReactNode }) {
  return (
    <div className="dui-stat">
      <div className="dui-stat-value">{estado && <span>{estado}</span>}{valor}</div>
      <div className="dui-stat-title">{etiqueta}</div>
      {detalle && <div className="dui-stat-desc">{detalle}</div>}
    </div>
  );
}

/** Barra vertical con 4 px redondeados arriba, anclada a la base. */
function barra(x: number, base: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, h);
  return `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + w - r} Q${x + w},${base - h} ${x + w},${base - h + r} V${base} Z`;
}
