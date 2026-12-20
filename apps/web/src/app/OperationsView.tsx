// Centro de operaciones de agentes (odd/tasks/agent-mvp.md §5, pantalla 3).
// Base layout only: it shows no agent activity until the event backend is connected,
// and opening it never starts a model call.
import { ArrowDown, CalendarRange, FolderKanban, Warehouse, type LucideIcon } from "lucide-react";
import { PageHeader } from "../shared/ui/PageHeader";
import { PendingNotice } from "../shared/ui/PendingNotice";

type Agent = { id: string; module: string; name: string; role: string; icon: LucideIcon; does: string[] };

const COORDINATOR: Agent = {
  id: "case-management", module: "M5", name: "Gestión de casos", role: "Coordinador", icon: FolderKanban,
  does: ["Interpreta eventos y abre casos", "Decide a qué especialista consultar", "Cruza evidencia y pide la firma"],
};
const SPECIALISTS: Agent[] = [
  { id: "inventory", module: "M2", name: "Inventario", role: "Especialista", icon: Warehouse,
    does: ["Stock, reservas y movimientos", "Faltantes y alternativas", "Pedidos en borrador"] },
  { id: "planning", module: "M3", name: "Planificación", role: "Especialista", icon: CalendarRange,
    does: ["Gantt, lookahead y restricciones", "Dependencias y holguras", "Impacto de un faltante"] },
];

export function OperationsView() {
  return (
    <div className="shell-page">
      <PageHeader
        kicker="Sistema agéntico"
        title="Centro de operaciones"
        subtitle="Agentes, misiones, herramientas, evidencia y consumo de cada caso."
        source="Sin ejecuciones en vivo"
      />

      <PendingNotice title="Esperando el backend de eventos">
        Esta vista se llena con lo que publique el backend compartido. Abrirla en otra pantalla no lanza llamadas al modelo.
      </PendingNotice>

      <section aria-label="Jerarquía de agentes" className="flex flex-col items-center gap-2">
        <AgentCard agent={COORDINATOR} />
        <ArrowDown className="text-base-content/40" aria-hidden="true" />
        <div className="grid w-full gap-4 @2xl:grid-cols-2">
          {SPECIALISTS.map((agent) => <AgentCard key={agent.id} agent={agent} />)}
        </div>
      </section>

      <div className="grid gap-4 @3xl:grid-cols-3">
        <Empty title="Comunicaciones" text="Misiones enviadas y recibidas, en el orden en que ocurren." />
        <Empty title="Cronología del caso" text="Herramientas ejecutadas, resultados, evidencia, propuestas y errores." />
        <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
          <div className="dui-card-body gap-2">
            <h2 className="dui-card-title text-base">Consumo</h2>
            <div className="dui-stats dui-stats-vertical w-full">
              <Metric title="Latencia" />
              <Metric title="Tokens" />
              <Metric title="Costo estimado por caso" />
            </div>
          </div>
        </section>
      </div>

      <p className="text-xs text-base-content/70">
        No se muestra razonamiento privado del modelo: solo mensajes, acciones, resultados y justificaciones breves con evidencia.
      </p>
    </div>
  );
}

function AgentCard({ agent }: { agent: Agent }) {
  const Icon = agent.icon;
  return (
    <article className="dui-card w-full max-w-xl border border-base-300 bg-base-100 shadow-sm" data-agent={agent.id}>
      <div className="dui-card-body gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="dui-card-title text-base"><Icon className="text-primary" /> {agent.name}</h2>
          <span className="dui-badge dui-badge-sm dui-badge-ghost">{agent.module} · {agent.role}</span>
        </div>
        <ul className="m-0 list-disc pl-5 text-sm text-base-content/80">
          {agent.does.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <span className="flex items-center gap-2 text-sm text-base-content/70">
          <span className="dui-status dui-status-neutral" aria-hidden="true" /> Inactivo · sin misiones
        </span>
      </div>
    </article>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
      <div className="dui-card-body gap-2">
        <h2 className="dui-card-title text-base">{title}</h2>
        <p className="text-sm text-base-content/70">{text}</p>
        <p className="text-sm font-medium">Aún no hay actividad.</p>
      </div>
    </section>
  );
}

function Metric({ title }: { title: string }) {
  return (
    <div className="dui-stat px-0 py-2">
      <div className="dui-stat-title">{title}</div>
      <div className="dui-stat-value text-2xl text-base-content/40">—</div>
    </div>
  );
}
