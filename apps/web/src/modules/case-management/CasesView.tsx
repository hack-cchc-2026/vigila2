// M5 · Gestión de casos: approvals, daily report and trace of the shared week (Libera demo story).
// Signing stays in the 3D twin, where the evidence of each step is shown.
import { CircleCheck, PenLine } from "lucide-react";
import { PASOS, approvalsThrough } from "../../demo/scenarios/libera";
import { PageHeader } from "../../shared/ui/PageHeader";
import { PendingNotice } from "../../shared/ui/PendingNotice";
import { informeDelDia } from "./reporting/report";

type Props = { paso: number; firmados: Record<number, boolean>; onReview: (step: number) => void };

export function CasesView({ paso, firmados, onReview }: Props) {
  const p = PASOS[paso];
  const aprobaciones = approvalsThrough(paso, firmados);
  const pendientes = aprobaciones.filter((item) => !item.signed);

  return (
    <div className="shell-page">
      <PageHeader
        kicker="M5 · Gestión de casos"
        title="Decisiones de la semana"
        source="Demo · Libera (ficticia)"
        subtitle={`Paso ${paso + 1} · ${p.chip}: ${p.titulo}`}
      />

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
