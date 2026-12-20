// God mode (odd/tasks/agent-mvp.md §5, screen 1): controls the simulated world, never the agents' decisions.
// Today it moves the shared demo clock; scenario events wait for the scenario backend.
import { FlaskConical, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { STEPS } from "../demo/scenarios/libera";
import { admiteSimulacion as supportsSimulation } from "../modules/inventory";
import { PageHeader } from "../shared/ui/PageHeader";
import { PendingNotice } from "../shared/ui/PendingNotice";

const EVENTS = [
  "Consumo de material", "Entrega parcial", "Retraso de proveedor",
  "Nueva restricción", "Avance de actividad", "Observación de sensor",
];

type Props = {
  step: number;
  setStep: (n: number) => void;
  blocked: boolean;
  onReview: () => void;
  onOpenSimulation: () => void;
  canReset: boolean;
  onReset: () => void;
};

export function SimulationView({ step, setStep, blocked, onReview, onOpenSimulation, canReset, onReset }: Props) {
  const last = STEPS.length - 1;
  const p = STEPS[step];

  return (
    <div className="shell-page">
      <PageHeader
        kicker="Simulación"
        title="Modo Dios"
        subtitle="Controla las condiciones de la obra, no las decisiones de los agentes."
        source="Demo · Libera"
      />

      <div role="status" className="dui-alert dui-alert-soft dui-alert-warning">
        <FlaskConical />
        <span>Escenario aislado de los datos oficiales. No envía mensajes reales de WhatsApp.</span>
      </div>

      <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
        <div className="dui-card-body gap-4">
          <h2 className="dui-card-title text-base">Reloj del escenario</h2>
          <div className="overflow-x-auto pb-1">
            <ul className="dui-steps w-full min-w-[720px] p-0">
              {STEPS.map((entry, i) => (
                <li key={entry.chip} className={`dui-step text-xs ${i <= step ? "dui-step-primary" : ""}`} aria-current={i === step ? "step" : undefined}>
                  {entry.chip}
                </li>
              ))}
            </ul>
          </div>
          <p role="status"><b>Paso {step + 1}:</b> {p.title}. <span className="text-base-content/70">{p.observation}</span></p>
          {blocked && <p>Antes de avanzar, revisa esta decisión: {p.approval ?? p.confirmation}.</p>}
          <div className="flex flex-wrap gap-2">
            {blocked
              ? <button className="dui-btn dui-btn-primary min-h-12" onClick={onReview}>Revisar en el gemelo</button>
              : <button className="dui-btn dui-btn-primary min-h-12" onClick={() => setStep(step + 1)} disabled={step === last}><SkipForward /> Avanzar el tiempo</button>}
            <button className="dui-btn dui-btn-ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}><SkipBack /> Retroceder</button>
            <button className="dui-btn dui-btn-ghost" onClick={onReset} disabled={!canReset}><RotateCcw /> Reiniciar escenario y firmas</button>
          </div>
          <p className="text-sm text-base-content/70">En esta pestaña, el gemelo 3D, el dashboard y los tres módulos comparten el paso y las firmas de la demo.</p>
        </div>
      </section>

      <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
        <div className="dui-card-body gap-3">
          <h2 className="dui-card-title text-base">Acontecimientos</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {EVENTS.map((event) => (
              <button key={event} className="dui-btn dui-btn-outline justify-start" disabled>{event}</button>
            ))}
          </div>
          {supportsSimulation && (
            <button className="dui-btn dui-btn-ghost self-start" onClick={onOpenSimulation}>Abrir la simulación local de Bodega</button>
          )}
        </div>
      </section>

      <PendingNotice title="Eventos del escenario: pendiente de conectar">
        Los acontecimientos se publicarán en el backend del escenario; los agentes reaccionarán a ellos con modelos reales.
      </PendingNotice>
    </div>
  );
}
