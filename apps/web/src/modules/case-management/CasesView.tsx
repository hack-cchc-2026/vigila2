// M5 · Gestión de casos: open questions and signatures of Obra A, plus approvals, daily report and
// trace of the Libera week. Libera signatures stay in the 3D twin, where each step shows its evidence.
// The two stories have different stock: they are shown in separate, labelled blocks.
import { useRef, useState } from "react";
import { CircleCheck, PenLine } from "lucide-react";
import { PASOS, approvalsThrough } from "../../demo/scenarios/libera";
import { PageHeader } from "../../shared/ui/PageHeader";
import { PendingNotice } from "../../shared/ui/PendingNotice";
import { informeDelDia } from "./reporting/report";
import { QuestionCard } from "./components/QuestionCard";
import { SignatureCard } from "./components/SignatureCard";
import type { Aprobacion, Pregunta } from "./types";

type Props = {
  paso: number;
  firmados: Record<number, boolean>;
  onReview: (step: number) => void;
  obra: { preguntas: Pregunta[]; aprobaciones: Aprobacion[] };
  live: boolean;
  loading: boolean;
  onAnswer: (id: string, answer: string) => Promise<void>;
  onDecide: (id: string, decision: Aprobacion["decision"]) => void;
  onOpenMap: () => void;
};

export function CasesView({ paso, firmados, onReview, obra, live, loading, onAnswer, onDecide, onOpenMap }: Props) {
  const questions = obra.preguntas.filter((q) => !q.respuesta);
  const signatures = obra.aprobaciones.filter((a) => !a.decision);
  // The answered card unmounts: announce the result and keep keyboard focus on its section.
  const heading = useRef<HTMLHeadingElement>(null);
  const [done, setDone] = useState("");
  const finish = (message: string) => {
    setDone(message);
    heading.current?.focus();
  };
  const p = PASOS[paso];
  const aprobaciones = approvalsThrough(paso, firmados);
  const pendientes = aprobaciones.filter((item) => !item.signed);

  return (
    <div className="shell-page">
      <PageHeader
        kicker="M5 · Gestión de casos"
        title="Decisiones de la semana"
        subtitle="Primero lo que espera tu respuesta."
      />

      <section className="flex flex-col gap-3" aria-labelledby="cases-site">
        <h2 id="cases-site" ref={heading} tabIndex={-1} className="flex flex-wrap items-center gap-2 text-lg">
          Obra A · planchas del piso 3
          <span className={`dui-badge dui-badge-sm ${live ? "dui-badge-success" : "dui-badge-warning"}`}>{live ? "en vivo" : "demo"}</span>
        </h2>
        <p role="status" className="text-sm text-success empty:hidden">{done}</p>
        {loading ? (
          <p className="text-sm text-base-content/70">Cargando…</p>
        ) : questions.length + signatures.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-base-content/70">Sin preguntas abiertas ni firmas pendientes.{!live && " La demo de planchas avanza en el Mapa 2D."}</p>
            <button className="dui-btn dui-btn-ghost dui-btn-sm" onClick={onOpenMap}>Abrir Mapa 2D</button>
          </div>
        ) : (
          <div className="grid items-start gap-4 @3xl:grid-cols-2">
            {questions.map((q) => <QuestionCard key={q.id} question={q} live={live} onAnswer={async (answer) => { await onAnswer(q.id, answer); finish(`Respuesta registrada: ${answer}.`); }} />)}
            {signatures.map((a) => <SignatureCard key={a.id} approval={a} live={live} onDecide={(d) => { onDecide(a.id, d); finish(`Propuesta ${d}.`); }} />)}
          </div>
        )}
      </section>

      <h2 className="flex flex-wrap items-center gap-2 text-lg">
        Semana de Libera
        <span className="dui-badge dui-badge-sm dui-badge-ghost">Demo · ficticia</span>
        <span className="text-sm font-normal text-base-content/70">Paso {paso + 1} · {p.chip}: {p.titulo}</span>
      </h2>

      <section className="dui-stats dui-stats-vertical sm:dui-stats-horizontal w-full bg-base-100 shadow-sm" aria-label="Decisiones humanas">
        <div className="dui-stat">
          <div className="dui-stat-title">por firmar</div>
          <div className={`dui-stat-value ${pendientes.length ? "tono-riesgo" : "text-success"}`}>{pendientes.length}</div>
        </div>
        <div className="dui-stat">
          <div className="dui-stat-title">firmadas</div>
          <div className="dui-stat-value text-primary">{aprobaciones.length - pendientes.length}</div>
        </div>
        <div className="dui-stat">
          <div className="dui-stat-title">paso de la semana</div>
          <div className="dui-stat-value text-primary">{paso + 1}/{PASOS.length}</div>
        </div>
      </section>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
          <div className="dui-card-body gap-3">
            <h2 className="dui-card-title text-base"><PenLine /> Aprobaciones</h2>
            {aprobaciones.length === 0 ? (
              <p className="text-sm text-base-content/70">Nada que firmar. Todo al día.</p>
            ) : (
              <ul className="dui-list m-0 p-0">
                {aprobaciones.map(({ i, action, signed }) => (
                  <li key={i} className="dui-list-row flex flex-wrap items-center px-0 py-2">
                    <div className="dui-list-col-grow min-w-0">
                      <b className="block">{capitalize(action)}</b>
                      <span className="text-sm text-base-content/70">Paso {i + 1} · {PASOS[i].chip} · {PASOS[i].ve}</span>
                    </div>
                    {signed ? (
                      <span className="dui-badge dui-badge-success dui-badge-soft"><CircleCheck /> firmada</span>
                    ) : (
                      <button className="dui-btn dui-btn-outline min-h-12" onClick={() => onReview(i)}>Revisar en el gemelo</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
          <div className="dui-card-body gap-2">
            <h2 className="dui-card-title text-base">Informe del día</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">{informeDelDia(paso, firmados).replace(/^📋 /, "")}</p>
          </div>
        </section>
      </div>

      <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
        <div className="dui-card-body gap-3">
          <h2 className="dui-card-title text-base">Trazabilidad</h2>
          <p className="text-sm text-base-content/70">Observaciones de la obra simulada hasta el paso actual.</p>
          <ul className="dui-timeline dui-timeline-vertical dui-timeline-compact p-0">
            {PASOS.slice(0, paso + 1).map((step, i) => (
              <li key={step.chip}>
                {i > 0 && <hr />}
                <div className="dui-timeline-middle"><CircleCheck className={i === paso ? "text-primary" : "tono-apagado"} /></div>
                <div className="dui-timeline-end mb-3">
                  <b className="block text-sm">{i + 1} · {step.titulo}</b>
                  <span className="text-sm text-base-content/70">
                    {step.ve}
                  </span>
                </div>
                {i < paso && <hr />}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <PendingNotice title="Coordinador en vivo: pendiente de conectar">
        Aquí se verán los casos abiertos por eventos, las misiones a Inventario y Planificación, la evidencia cruzada
        y la propuesta consolidada. Una pregunta nunca abre una aprobación.
      </PendingNotice>
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
