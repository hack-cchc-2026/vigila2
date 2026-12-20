import { useEffect, useState } from "react";
import { CircleCheck, CircleHelp, PenLine, Play, RotateCcw } from "lucide-react";
import { BuildingSection, SiteMap, COLOR } from "./site-map";
import { askCaseManagement } from "../modules/case-management";
import {
  INITIAL_DEMO, DEMO_STEPS, decideDemo, answerDemo, supabase, useLiveSite,
  type Approval, type SiteState, type Question,
} from "../shared/site-data";

const AGENT_COLORS: Record<string, string> = {
  warehouse: "#B45309", constraints: "#4338CA", report: "#B91C1C", whatsapp: "#15803D",
  orchestrator: "#1C1917", "jefe de obra": "#57534E",
};
/** Agent ids shown with their Spanish name; the other ids are shown as they are. */
const AGENT_LABELS: Record<string, string> = { orchestrator: "orquestador" };

export default function App() {
  const live = useLiveSite();
  // ?step=N jumps to a moment of the demo: 1 shortage · 2 question · 3 answered · 4 signed
  const [initial] = useState(() => demoThrough(Number(new URLSearchParams(location.search).get("step") ?? 0)));
  const [demo, setDemo] = useState<SiteState>(initial.site);
  const [step, setStep] = useState(initial.step);
  const [floor, setFloor] = useState(3);
  const site = live ?? demo;
  const mode = supabase ? "en vivo" : "demo";

  const question = site.questions.find((p) => !p.answer);
  const approval = site.approvals.find((a) => !a.decision);
  const drywall = site.inventory.find((i) => i.material === "plancha-yeso-carton-15mm");

  useEffect(() => {
    if (!supabase) return;
    void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    const timer = window.setInterval(() => {
      void askCaseManagement({ request: "notify_shortages" }).catch(() => undefined);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const advance = () => {
    if (step >= DEMO_STEPS.length) return;
    setDemo(DEMO_STEPS[step].apply(demo));
    setStep(step + 1);
  };

  return (
    <div className="app">
      <header className="dui-navbar bg-base-100 border-b border-base-300">
        <div className="dui-navbar-start">
          <b className="text-primary">Vigila2</b> <span className="muted">· Obra A, Edificio Mirador Los Aromos · 15-dic-2027</span>
        </div>
        <div className="dui-navbar-end controls">
          <span className={`dui-badge ${mode === "demo" ? "dui-badge-warning" : "dui-badge-success"}`}>{mode}</span>
          {!supabase && (
            <>
              <button className="dui-btn dui-btn-primary" onClick={advance} disabled={step >= DEMO_STEPS.length}>
                <Play /> {step < DEMO_STEPS.length ? DEMO_STEPS[step].title : (question || approval ? "Sigue en la tarjeta →" : "Demo completa")}
              </button>
              <button className="dui-btn dui-btn-ghost" onClick={() => { setDemo(INITIAL_DEMO); setStep(0); }} aria-label="Reiniciar demo" title="Reiniciar demo"><RotateCcw /></button>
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
            <QuestionCard
              p={question}
              respond={(r) => {
                if (!supabase) {
                  setDemo(answerDemo(demo, question.id, r));
                  return;
                }
                void askCaseManagement({ request: "answer_question", id: question.id, answer: r }).catch(() => undefined);
              }}
              live={!!supabase}
            />
          ) : approval ? (
            <SignatureCard a={approval} decide={(d) => setDemo(decideDemo(demo, approval.id, d))} live={!!supabase} />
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

function demoThrough(n: number): { site: SiteState; step: number } {
  let site = INITIAL_DEMO, step = 0;
  for (; step < Math.min(n, DEMO_STEPS.length); step++) site = DEMO_STEPS[step].apply(site);
  if (n >= 3) site = answerDemo(site, "p-demo-1", "Piso 2");
  if (n >= 4) site = decideDemo(site, "a-demo-1", "approved");
  return { site, step };
}

function QuestionCard({ p, respond, live }: { p: Question; respond: (r: string) => void; live: boolean }) {
  const warehouse = p.agent === "inventory" || p.agent === "bodega";
  return (
    <div className="dui-card site-card question bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker" style={{ color: warehouse ? AGENT_COLORS.warehouse : "var(--color-primary)" }}>
        {warehouse ? "Bodega avisa" : <><CircleHelp /> La obra pregunta</>}
      </div>
      <p className="card-text">{p.text}</p>
      <div className="options">
        {p.options.map((o) => (
          <button key={o} className="dui-btn dui-btn-primary" onClick={() => respond(o)}>{o}</button>
        ))}
      </div>
      <p className="note">{live ? "Un toque. El aviso también puede salir por WhatsApp." : "Un toque. También llega por WhatsApp al capataz."}</p>
      </div>
    </div>
  );
}

function SignatureCard({ a, decide, live }: { a: Approval; decide: (d: Approval["decision"]) => void; live: boolean }) {
  return (
    <div className="dui-card site-card signature bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker"><PenLine /> Para firmar · jefe de obra</div>
      <p className="card-text">{a.summary}</p>
      <div className="options">
        <button className="dui-btn dui-btn-success" onClick={() => decide("approved")} disabled={live}>Firmar</button>
        <button className="dui-btn" onClick={() => decide("corrected")} disabled={live}>Corregir</button>
        <button className="dui-btn dui-btn-ghost" onClick={() => decide("rejected")} disabled={live}>Rechazar</button>
      </div>
      </div>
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
