import { useState } from "react";
import { CircleCheck, CircleHelp, Play, RotateCcw } from "lucide-react";
import { BuildingSection, SiteMap, COLOR } from "./site-map";
import { QuestionCard, SignatureCard } from "../modules/case-management";
import type { SiteA } from "./useSiteA";
import { DEMO_STEPS } from "../shared/site-data";

const AGENT_COLORS: Record<string, string> = {
  warehouse: "#B45309", constraints: "#4338CA", report: "#B91C1C", whatsapp: "#15803D",
  orchestrator: "#1C1917", "jefe de obra": "#57534E",
};
/** Agent ids shown with their Spanish name; the other ids are shown as they are. */
const AGENT_LABELS: Record<string, string> = { orchestrator: "orquestador" };

export default function App({ siteA }: { siteA: SiteA }) {
  const { site, step, live, advance, reset } = siteA;
  const [floor, setFloor] = useState(3);
  const mode = live ? "en vivo" : "demo";

  const question = site.questions.find((p) => !p.answer);
  const approval = site.approvals.find((a) => !a.decision);
  const drywall = site.inventory.find((i) => i.material === "plancha-yeso-carton-15mm");

  return (
    <div className="app">
      <header className="dui-navbar bg-base-100 border-b border-base-300">
        <div className="dui-navbar-start">
          <b className="text-primary">Vigila2</b> <span className="muted">· Obra A, Edificio Mirador Los Aromos · 15-dic-2027</span>
        </div>
        <div className="dui-navbar-end controls">
          <span className={`dui-badge ${mode === "demo" ? "dui-badge-warning" : "dui-badge-success"}`}>{mode}</span>
          {!live && (
            <>
              <button className="dui-btn dui-btn-primary" onClick={advance} disabled={step >= DEMO_STEPS.length}>
                <Play /> {step < DEMO_STEPS.length ? DEMO_STEPS[step].title : (question || approval ? "Sigue en la tarjeta →" : "Demo completa")}
              </button>
              <button className="dui-btn dui-btn-ghost" onClick={reset} aria-label="Reiniciar demo" title="Reiniciar demo"><RotateCcw /></button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="dui-card map-panel bg-base-100 shadow-sm">
          <div className="dui-card-body">
          <h3>Planta piso {floor} y faena</h3>
          <SiteMap zones={site.zones} floor={floor} questions={site.questions} />
          <Legend />
          </div>
        </section>

        <section className="dui-card section-panel bg-base-100 shadow-sm">
          <div className="dui-card-body">
          <h3>Pisos</h3>
          <BuildingSection zones={site.zones} floor={floor} select={setFloor} />
          </div>
        </section>

        <aside>
          {question ? (
            <QuestionCard key={question.id} question={question} live={live} onAnswer={(r) => siteA.answer(question.id, r)} />
          ) : approval ? (
            <SignatureCard approval={approval} live={live} onDecide={(d) => siteA.decide(approval.id, d)} />
          ) : (
            <div className="dui-card site-card idle bg-base-100 shadow-sm"><div className="dui-card-body"><span><CircleCheck className="tone-ok" /> Nada que hacer. Los agentes avisan si algo cambia.</span></div></div>
          )}

          {drywall && (
            <div className="dui-card site-card bg-base-100 shadow-sm">
              <div className="dui-card-body">
              <div className="kicker">Acopio A · planchas yeso-cartón</div>
              <div className="dui-stats dui-stats-vertical sm:dui-stats-horizontal shadow-none w-full">
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">{drywall.stock}</div><div className="dui-stat-desc">stock</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">{drywall.reserved}</div><div className="dui-stat-desc">reservadas</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl" style={{ color: drywall.stock - drywall.reserved < 120 ? COLOR.red : undefined }}>{drywall.stock - drywall.reserved}</div><div className="dui-stat-desc">disponible</div></div>
                <div className="dui-stat px-2"><div className="dui-stat-value text-2xl">120</div><div className="dui-stat-desc">necesita piso 3</div></div>
              </div>
              </div>
            </div>
          )}

          <div className="dui-card site-card timeline bg-base-100 shadow-sm">
            <div className="dui-card-body">
            <div className="kicker">Qué pasó</div>
            {site.timeline.length === 0 && <p className="muted">Sin novedades.</p>}
            {site.timeline.map((b, i) => (
              <p key={i}>
                <span className="timestamp">{b.time}</span>
                <b style={{ color: AGENT_COLORS[b.agent] }}>{AGENT_LABELS[b.agent] ?? b.agent}</b> {b.text}
              </p>
            ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function Legend() {
  return (
    <div className="legend">
      {(["green", "yellow", "red"] as const).map((e) => (
        <span key={e}><i style={{ background: COLOR[e] }} />{{ green: "sin problemas", yellow: "en riesgo", red: "detenido o por detenerse" }[e]}</span>
      ))}
      <span><CircleHelp /> pregunta abierta</span>
    </div>
  );
}
