// Week dashboard (Libera story, fictional data) + simulated site WhatsApp.
import { useState, type ReactNode } from "react";
import { CircleCheck, CirclePause, OctagonX, PenLine, TriangleAlert, Volume2 } from "lucide-react";
import { STEPS, CEMENT_ORDER, WEEK, ZONES, approvalsThrough, stoppagesThrough } from "../demo/scenarios/libera";
import type { StoryState } from "./site-map";
import { informeDelDia as dailyReport } from "../modules/case-management";
import { estadoBodega as warehouseState } from "../modules/inventory";
import { speak } from "../integrations/voice/voice";
import { WhatsApp } from "../integrations/whatsapp/WhatsAppPanel";
import "./dashboard.css";

const SERIES = "#362AEE"; // a single series color: brand primary
const STATUS_COLORS = { released: "#0aac23", atRisk: "#fbb315", overdue: "#dc3c3d" } as const; // status palette

type Tip = { x: number; y: number; text: string } | null;

export function Dashboard({ step, setStep, signed, limit, onReview }: StoryState & { onReview: (step: number) => void }) {
  const [tip, setTip] = useState<Tip>(null);
  const [tables, setTables] = useState<Record<string, boolean>>({});
  const p = STEPS[step];
  const warehouse = warehouseState(step, signed);
  const r = WEEK.constraints[step];
  const stoppages = stoppagesThrough(step);
  const totalHours = stoppages.reduce((s, x) => s + x.hours * x.people, 0);
  const openHours = stoppages.filter((x) => x.open).reduce((s, x) => s + x.hours * x.people, 0);
  const toSign = approvalsThrough(step, signed).filter((item) => !item.signed);
  const pending = toSign.length;
  const closed = step === STEPS.length - 1;
  const ppc = closed ? [...WEEK.ppc, WEEK.closingPpc] : WEEK.ppc;
  const toggleTable = (k: string) => setTables({ ...tables, [k]: !tables[k] });
  const moveTip = (e: React.MouseEvent, text: string) => setTip({ x: e.clientX, y: e.clientY, text });

  // stoppages per zone (man-hours), largest first
  const byZone = ZONES.map((z) => ({
    zone: z,
    hh: stoppages.filter((x) => x.zone === z.id).reduce((s, x) => s + x.hours * x.people, 0),
    open: stoppages.some((x) => x.zone === z.id && x.open),
  })).filter((x) => x.hh > 0).sort((a, b) => b.hh - a.hh);
  const maxHH = Math.max(1, ...byZone.map((x) => x.hh));

  return (
    <>
    <div className="dash-wrap">
    <div className="dash">
      <div className="dash-main">
        <header className="dash-header">
          <div>
            <div className="dash-kicker">Semana 23 · faena de Libera (ficticia)</div>
            <h1>¿Cómo vamos?</h1>
            <p className="dash-sub">Al paso {step + 1} · {p.chip}: {p.title}</p>
          </div>
          <div className="dash-acc">
            <select className="dui-select" value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Momento de la semana">
              {STEPS.map((q, i) => <option key={q.chip} value={i} disabled={i > limit}>{i + 1} · {q.chip}</option>)}
            </select>
            <button className="dui-btn dui-btn-primary" onClick={() => speak(dailyReport(step, signed))}><Volume2 /> Escuchar informe</button>
          </div>
        </header>

        <section className="dui-stats dash-kpis shadow-sm">
          <Kpi value={`${r.released}/${r.total}`} label="restricciones liberadas" detail={`${Math.round((r.released / r.total) * 100)} %`} />
          <Kpi value={String(r.overdue)} label="vencidas" status={r.overdue ? <OctagonX className="tone-error" /> : OK} />
          <Kpi value={`${openHours}`} label="HH detenidas abiertas" detail={`${totalHours} HH en la semana`} status={openHours ? <CirclePause className="tone-risk" /> : OK} />
          <Kpi value={`${warehouse.pendiente ? "≈" : ""}${p.consumed ? CEMENT_ORDER : p.stock}/${CEMENT_ORDER}`} label="sacos cemento losa P4" status={warehouse.faltan ? <TriangleAlert className="tone-risk" /> : OK} detail={warehouse.mensaje} />
          <Kpi value={String(pending)} label="por firmar" status={pending ? <PenLine className="tone-risk" /> : OK}
            detail={pending > 0 && <button className="dui-btn dui-btn-outline dui-btn-sm" onClick={() => onReview(toSign[0].i)}>Revisar en el gemelo</button>} />
          <Kpi value={closed ? `${WEEK.closingPpc.value} %` : "en curso"} label="PPC de la semana" detail={closed ? `+${WEEK.closingPpc.value - WEEK.ppc[WEEK.ppc.length - 1].value} pts vs S22` : "se calcula al cierre"} />
        </section>

        <div className="dash-charts">
          {/* PPC per week: magnitude per period → vertical bars, one series */}
          <figure className="dui-card dash-fig bg-base-100 shadow-sm">
            <figcaption><b>PPC por semana</b><span>% de lo programado que se cumplió</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => toggleTable("ppc")}>{tables.ppc ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
            {tables.ppc ? (
              <table className="dui-table"><thead><tr><th>Semana</th><th>PPC</th></tr></thead><tbody>{ppc.map((x) => <tr key={x.week}><td>{x.week}</td><td>{x.value} %</td></tr>)}</tbody></table>
            ) : (
              <svg viewBox="0 0 320 170" className="dash-svg" role="img" aria-label="PPC por semana">
                {[0, 25, 50, 75, 100].map((v) => (
                  <g key={v}><line x1={34} x2={312} y1={145 - v * 1.25} y2={145 - v * 1.25} className={v ? "grid-line" : "axis"} /><text x={28} y={149 - v * 1.25} className="tick" textAnchor="end">{v}</text></g>
                ))}
                {[...WEEK.ppc, WEEK.closingPpc].map((x, i) => {
                  const real = ppc.find((q) => q.week === x.week);
                  const bx = 48 + i * 54, h = (real?.value ?? 0) * 1.25;
                  return (
                    <g key={x.week} onMouseMove={(e) => moveTip(e, real ? `${x.week}: ${real.value} %` : `${x.week}: en curso`)} onMouseLeave={() => setTip(null)}>
                      <rect x={bx - 6} y={20} width={42} height={125} fill="transparent" />
                      {real ? <path d={bar(bx, 145, 30, h)} fill={SERIES} /> : <rect x={bx} y={20} width={30} height={125} className="in-progress" rx={4} />}
                      <text x={bx + 15} y={160} className="tick" textAnchor="middle">{x.week}</text>
                      {real && i === ppc.length - 1 && <text x={bx + 15} y={140 - h} className="stat-figure" textAnchor="middle">{real.value} %</text>}
                    </g>
                  );
                })}
              </svg>
            )}
          </figure>

          {/* Stopped man-hours per zone: sorted horizontal bars, one series; status with icon + text */}
          <figure className="dui-card dash-fig bg-base-100 shadow-sm">
            <figcaption><b>Paros por zona</b><span>horas-hombre detenidas esta semana</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => toggleTable("stoppages")}>{tables.stoppages ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
            {tables.stoppages ? (
              <table className="dui-table"><thead><tr><th>Zona</th><th>HH</th><th>Causa</th><th>Estado</th></tr></thead><tbody>
                {stoppages.map((x) => <tr key={x.cause}><td>{ZONES.find((z) => z.id === x.zone)!.name}</td><td>{x.hours * x.people}</td><td>{x.cause}</td><td>{x.open ? "abierto" : "resuelto"}</td></tr>)}
              </tbody></table>
            ) : byZone.length === 0 ? <p className="muted">Sin paros.</p> : (
              <div className="dash-bars">
                {byZone.map((x) => (
                  <div key={x.zone.id} className="hb" onMouseMove={(e) => moveTip(e, `${x.zone.name}: ${x.hh} HH · ${stoppages.filter((q) => q.zone === x.zone.id).map((q) => q.cause).join("; ")}`)} onMouseLeave={() => setTip(null)}>
                    <span className="hb-name">{x.zone.name.split(" · ")[0]}</span>
                    <span className="hb-track"><i style={{ width: `${(x.hh / maxHH) * 100}%`, background: SERIES }} /></span>
                    <b>{x.hh}</b>
                    <span className={`dui-badge dui-badge-sm ${x.open ? "dui-badge-warning" : "dui-badge-success dui-badge-soft"}`}>{x.open ? <><CirclePause /> abierto</> : <><CircleCheck /> resuelto</>}</span>
                  </div>
                ))}
                <p className="dash-note">El paro de la losa P4 no aparece: es el que el agente evitó.</p>
              </div>
            )}
          </figure>

          {/* Constraints by status: segmented bar with the status palette, legend and labels */}
          <figure className="dui-card dash-fig wide bg-base-100 shadow-sm">
            <figcaption><b>Restricciones por estado</b><span>{r.total} en la semana</span><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={() => toggleTable("restr")}>{tables.restr ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
            {tables.restr ? (
              <table className="dui-table"><thead><tr><th>Estado</th><th>Cantidad</th></tr></thead><tbody>
                <tr><td>Liberadas</td><td>{r.released}</td></tr><tr><td>En riesgo</td><td>{r.atRisk}</td></tr><tr><td>Vencidas</td><td>{r.overdue}</td></tr>
              </tbody></table>
            ) : (
              <>
                <div className="dash-seg">
                  {([["released", "Liberadas", r.released], ["atRisk", "En riesgo", r.atRisk], ["overdue", "Vencidas", r.overdue]] as const).map(([k, et, n]) =>
                    n > 0 && (
                      <i key={k} style={{ flex: n, background: STATUS_COLORS[k] }} onMouseMove={(e) => moveTip(e, `${et}: ${n}`)} onMouseLeave={() => setTip(null)}>
                        <span style={{ color: k === "atRisk" ? "#0b0b0b" : "#fff" }}>{n}</span>
                      </i>
                    ))}
                </div>
                <div className="dash-legend">
                  <span><i style={{ background: STATUS_COLORS.released }} /><CircleCheck /> Liberadas</span>
                  <span><i style={{ background: STATUS_COLORS.atRisk }} /><TriangleAlert /> En riesgo</span>
                  <span><i style={{ background: STATUS_COLORS.overdue }} /><OctagonX /> Vencidas</span>
                </div>
              </>
            )}
          </figure>
        </div>
      </div>

      <WhatsApp step={step} signed={signed} />
    </div>
    </div>
    {tip && <div className="dash-tip" style={{ left: tip.x + 12, top: tip.y + 12 }}>{tip.text}</div>}
    </>
  );
}

const OK = <CircleCheck className="tone-ok" />;

function Kpi({ value, label, detail, status }: { value: string; label: string; detail?: ReactNode; status?: ReactNode }) {
  return (
    <div className="dui-stat">
      <div className="dui-stat-value">{status && <span>{status}</span>}{value}</div>
      <div className="dui-stat-title">{label}</div>
      {detail && <div className="dui-stat-desc">{detail}</div>}
    </div>
  );
}

/** Vertical bar with 4 px rounded top corners, anchored to the baseline. */
function bar(x: number, base: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, h);
  return `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + w - r} Q${x + w},${base - h} ${x + w},${base - h + r} V${base} Z`;
}
