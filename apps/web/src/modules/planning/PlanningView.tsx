// M3 · Planificación: restrictions, stoppages and PPC of the shared week (Libera demo story).
import { CircleCheck, CirclePause } from "lucide-react";
import { COLOR_SEMAFORO, PASOS, SEMANA, ZONAS, parosHasta } from "../../demo/scenarios/libera";
import { PageHeader } from "../../shared/ui/PageHeader";
import { PendingNotice } from "../../shared/ui/PendingNotice";
import { RestrictionsPanel } from "./components/RestrictionsPanel";
import { slackOf } from "./hooks/useSlack";

const NIVEL = { r: "vencida o alta", a: "en riesgo", c: "crítica", g: "liberada" } as const;

export function PlanningView({ paso }: { paso: number }) {
  const p = PASOS[paso];
  const slack = slackOf(paso);
  const paros = parosHasta(paso);
  const zona = (id: string) => ZONAS.find((z) => z.id === id)?.nombre ?? id;
  const cerrada = paso === PASOS.length - 1;
  const ppc = cerrada ? [...SEMANA.ppc, SEMANA.ppcCierre] : SEMANA.ppc;

  return (
    <div className="shell-page">
      <PageHeader
        kicker="M3 · Planificación"
        title="Interrupciones anticipadas en el programa"
        source="Demo · Libera (ficticia)"
        subtitle={`Paso ${paso + 1} · ${p.chip}: ${p.titulo}`}
      />

      <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <RestrictionsPanel slack={slack} />
        <section className="dui-stats dui-stats-vertical sm:dui-stats-horizontal w-full bg-base-100 shadow-sm" aria-label="Restricciones por estado">
          <div className="dui-stat">
            <div className="dui-stat-title">vencidas</div>
            <div className={`dui-stat-value ${slack.vencidas ? "text-error" : "text-success"}`}>{slack.vencidas}</div>
          </div>
          <div className="dui-stat">
            <div className="dui-stat-title">en riesgo</div>
            <div className="dui-stat-value text-primary">{slack.enRiesgo}</div>
          </div>
          <div className="dui-stat">
            <div className="dui-stat-title">PPC semana</div>
            <div className="dui-stat-value text-primary">{cerrada ? `${SEMANA.ppcCierre.valor} %` : "—"}</div>
            <div className="dui-stat-desc">{cerrada ? "al cierre" : "se calcula al cierre"}</div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 @4xl:grid-cols-2">
        <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
          <div className="dui-card-body gap-3">
            <h2 className="dui-card-title text-base">Restricciones en la obra ahora</h2>
            <ul className="dui-list m-0 p-0">
              {p.pines.map(([id, etiqueta, detalle, nivel]) => (
                <li key={`${id}-${etiqueta}`} className="dui-list-row items-center px-0 py-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLOR_SEMAFORO[nivel] }} aria-hidden="true" />
                  <div className="dui-list-col-grow min-w-0">
                    <b className="block">{detalle}</b>
                    <span className="text-sm text-base-content/70">{zona(id)}</span>
                  </div>
                  <span className="dui-badge dui-badge-sm dui-badge-ghost">{NIVEL[nivel]}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
          <div className="dui-card-body gap-3">
            <h2 className="dui-card-title text-base">Paros de la semana</h2>
            {paros.length === 0 ? <p className="text-sm text-base-content/70">Sin paros registrados.</p> : (
              <div className="overflow-x-auto">
                <table className="dui-table dui-table-sm">
                  <thead><tr><th>Zona</th><th>Causa</th><th className="text-right">HH</th><th>Estado</th></tr></thead>
                  <tbody>
                    {paros.map((x) => (
                      <tr key={x.causa}>
                        <td>{zona(x.zona).split(" · ")[0]}</td>
                        <td>{x.causa}</td>
                        <td className="text-right font-bold tabular-nums">{x.horas * x.personas}</td>
                        <td>
                          <span className={`dui-badge dui-badge-sm whitespace-nowrap ${x.abierto ? "dui-badge-warning" : "dui-badge-success dui-badge-soft"}`}>
                            {x.abierto ? <><CirclePause /> abierto</> : <><CircleCheck /> resuelto</>}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-base-content/70">PPC anteriores: {ppc.map((x) => `${x.semana} ${x.valor} %`).join(" · ")}</p>
          </div>
        </section>
      </div>

      <PendingNotice title="Agente de Planificación: pendiente de conectar">
        La carta Gantt, el programa de corto plazo, las dependencias y las holguras aún no están disponibles.
        Liberar faenas o reasignar cuadrillas siempre lo firma una persona.
      </PendingNotice>
    </div>
  );
}
