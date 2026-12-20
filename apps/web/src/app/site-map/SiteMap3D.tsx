// 3D site map with the Libera story. Background: PredictiveArcCanvas (ThreeUI).
import "@designcodeio/threeui/style.css";
import { PredictiveArcCanvas } from "@designcodeio/threeui";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Bot, CircleCheck, CirclePause, Cog, Eye, MapPin, OctagonX, Play, TriangleAlert,
} from "lucide-react";
import { Assistant } from "../../integrations/voice/Assistant";
import {
  AGENTS, AGENTS_BY_STEP, SIGNAL_COLORS, STEPS, ZONES,
  zoneHistory, stoppagesThrough, type ZoneId,
} from "../../demo/scenarios/libera";
import { createScene, type SiteScene } from "./scene";
import { responder as respond } from "../../modules/case-management";
import {
  estadoBodega as warehouseState, pasoConteo as countStep, type EstadoBodega as WarehouseState,
  PanelBodega as WarehousePanel, SimulacionBodega as WarehouseSimulation,
  admiteSimulacion as supportsSimulation, escenaBodega as warehouseScene, indicador as indicator, resumenSimulado as simulationSummary, useSimulacionBodega as useWarehouseSimulation,
} from "../../modules/inventory";
import "./map-3d.css";

export interface StoryState {
  step: number;
  setStep: (n: number) => void;
  limit: number;
  signed: Record<number, boolean>;
  setSigned: (f: Record<number, boolean>) => void;
}

export function SiteMap3D({ step, setStep, signed, setSigned, limit }: StoryState) {
  const [zone, setZone] = useState<ZoneId | null>(() => {
    const id = new URLSearchParams(location.search).get("zone");
    return ZONES.find((z) => z.id === id)?.id ?? null;
  });
  const [simulating, setSimulating] = useState(() => supportsSimulation && new URLSearchParams(location.search).get("inventory") === "simulation");
  const control = useWarehouseSimulation(simulating);
  const sim = control.estado;
  const toggleSimulation = (active: boolean) => {
    const url = new URL(location.href);
    if (active) url.searchParams.set("inventory", "simulation");
    else url.searchParams.delete("inventory");
    history.replaceState(null, "", url);
    setSimulating(active);
  };
  const mount = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const steps = useRef<HTMLDivElement>(null);
  const scene = useRef<SiteScene | null>(null);

  useEffect(() => {
    scene.current = createScene(mount.current!, (id) => setZone(id));
    return () => scene.current?.dispose();
  }, []);

  const activeAgents = AGENTS_BY_STEP[step];
  useEffect(() => {
    if (simulating) {
      if (sim) scene.current?.show(warehouseScene(sim), ["Bodega"]);
      return;
    }
    scene.current?.show(STEPS[step], Object.keys(activeAgents).map((a) => AGENTS.find((x) => x.id === a)!.name));
  }, [step, activeAgents, simulating, sim]);
  useEffect(() => {
    scene.current?.select(zone);
  }, [zone]);
  useEffect(() => { panel.current?.scrollTo(0, 0); }, [zone, step]);
  // Below desktop width the steps are one scrollable row: keep the current one in view.
  useEffect(() => {
    const row = steps.current, chip = row?.children[step] as HTMLElement | undefined;
    if (row && chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [step, simulating]);

  const p = STEPS[step];
  const warehouse = warehouseState(step, signed);
  const inWarehouse = zone === "bod" || zone === "acA";
  const openWarehouse = () => setZone("bod");
  const confirmExit = () => setSigned({ ...signed, [countStep]: true });
  const reviewRequired = step === countStep && warehouse.pendiente > 0;
  const blocked = reviewRequired || (!!p.approval && !signed[step]);

  useEffect(() => {
    if (simulating) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.defaultPrevented || (e.target as HTMLElement).closest("input, select, textarea, nav")) return;
      if (e.key === "ArrowRight" && !blocked) setStep(step + 1);
      if (e.key === "ArrowLeft") setStep(step - 1);
      if (e.key === "Escape") setZone(null);
    };
    addEventListener("keydown", handleKey);
    return () => removeEventListener("keydown", handleKey);
  }, [blocked, step, setStep, simulating]);

  return (
    <div className="m3d">
      <div className="m3d-background">
        <PredictiveArcCanvas mode="light" brightness={1} speed={0.6} archHeight={0.55} hue={-25} />
      </div>
      <div className="m3d-canvas" ref={mount} />

      {!simulating && <div className="m3d-steps" ref={steps}>
        {STEPS.map((q, i) => (
          <button key={q.chip} className={`dui-btn dui-btn-sm ${i === step ? "dui-btn-primary" : i < step ? "dui-btn-outline" : ""}`} onClick={() => setStep(i)} disabled={i > limit}>
            {i + 1} · {q.chip}
          </button>
        ))}
      </div>}

      <AgentNetwork activeAgents={simulating ? {} : activeAgents} warehouse={simulating ? indicator(sim) : warehouse} openPanel={openWarehouse} inWarehouse={simulating || inWarehouse} />
      <Assistant key={String(simulating)} respond={(q) => simulating ? simulationSummary(sim) : respond(q, step, signed)} />

      {simulating ? <WarehouseSimulation control={control} salir={() => toggleSimulation(false)} /> : (
      <aside className="m3d-panel" ref={panel}>
        <div className="m3d-tabs dui-tabs dui-tabs-box" role="tablist">
          <button role="tab" aria-selected={!zone} className={`dui-tab flex-1 ${!zone ? "dui-tab-active" : ""}`} onClick={() => setZone(null)}>Paso {step + 1}</button>
          <button role="tab" aria-selected={!!zone} className={`dui-tab flex-1 min-w-0 ${zone ? "dui-tab-active" : ""}`} onClick={() => setZone(zone ?? p.bubble[0])}>
            <span className="truncate">Zona{zone ? ` · ${ZONES.find((z) => z.id === zone)!.name.split(" · ")[0]}` : ""}</span>
          </button>
        </div>

        {supportsSimulation && (inWarehouse || !zone) && (
          <button className="dui-btn dui-btn-primary dui-btn-outline dui-btn-sm" onClick={() => toggleSimulation(true)}><Play /> Simulación de Bodega</button>
        )}
        {inWarehouse ? (
          <>
            <WarehousePanel b={warehouse} consumido={p.consumed} confirmar={confirmExit} />
            <details>
              <summary>Ficha de zona · {zone === "bod" ? "Bodega" : "Acopio A"}</summary>
              <ZoneDetails id={zone} step={step} />
            </details>
          </>
        ) : zone ? (
          <ZoneDetails id={zone} step={step} />
        ) : (
          <>
            <div className="m3d-kicker">Libera · paso {step + 1} de {STEPS.length}</div>
            <h2>{p.title}</h2>
            <div className="m3d-row"><span><Eye /> El agente ve</span><p>{p.observation}</p></div>
            <div className="m3d-row"><span><Cog /> El agente hace</span><p>{p.action}</p></div>

            <WarehousePanel b={warehouse} consumido={p.consumed} confirmar={confirmExit} abrir={openWarehouse} />

            <div className="m3d-pins dui-card bg-base-200 p-3">
              <div className="m3d-kicker">Restricciones en el mapa</div>
              {p.pins.map(([id, , description, s]) => (
                <p key={description} onClick={() => setZone(id)} className="cursor-pointer hover:text-primary"><i style={{ background: SIGNAL_COLORS[s] }} />{description}</p>
              ))}
            </div>

            {p.approval && (
              <div className={`m3d-signature dui-card gap-2 border-2 p-3 ${signed[step] ? "border-success" : "border-warning"}`}>
                <p>Jefe de obra: {p.approval}</p>
                {signed[step] ? <b className="text-success"><CircleCheck /> Firmado</b> : <button className="dui-btn dui-btn-success" onClick={() => setSigned({ ...signed, [step]: true })}>Aprobar</button>}
              </div>
            )}
          </>
        )}

        <div className="m3d-nav">
          <button className="dui-btn" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} aria-label="Paso anterior" title="Paso anterior"><ArrowLeft /></button>
          <button className="dui-btn dui-btn-primary flex-1" onClick={() => reviewRequired ? openWarehouse() : blocked ? setZone(null) : setStep(step + 1)} disabled={step === STEPS.length - 1 || (reviewRequired ? inWarehouse : blocked && !zone)}>
            {reviewRequired ? "Revisar salida" : blocked ? (zone ? "Ver firma pendiente" : "Falta la firma") : <>Siguiente <ArrowRight /></>}
          </button>
        </div>
        <p className="m3d-note">Clic en una zona para ver su ficha · arrastra para girar · datos ficticios</p>
      </aside>)}
    </div>
  );
}

function ZoneDetails({ id, step }: { id: ZoneId; step: number }) {
  const z = ZONES.find((q) => q.id === id)!;
  const p = STEPS[step];
  const pins = p.pins.filter((x) => x[0] === id);
  const stoppages = stoppagesThrough(step).filter((x) => x.zone === id);
  const entries = zoneHistory(id, step);
  const worst = pins.some((x) => x[3] === "c" || x[3] === "r") ? "red" : pins.length || stoppages.some((x) => x.open) ? "yellow" : "green";
  const Icon = { red: OctagonX, yellow: TriangleAlert, green: CircleCheck }[worst];
  return (
    <div className="details-sheet">
      <div className="m3d-kicker">Ficha de zona</div>
      <h2>{z.name}</h2>
      {z.sub && <p className="details-subtitle">{z.sub}</p>}
      <p className={`dui-alert dui-alert-soft font-bold ${worst === "red" ? "dui-alert-error" : worst === "yellow" ? "dui-alert-warning" : "dui-alert-success"}`}><Icon /> {worst === "red" ? "Detenida o por detenerse" : worst === "yellow" ? "En riesgo" : "Se puede trabajar"}</p>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><CirclePause /> Paros</div>
        {stoppages.length === 0 && <p className="muted">Sin paros registrados esta semana.</p>}
        {stoppages.map((x) => (
          <p key={x.cause} className="details-item">
            <b>{x.hours} h × {x.people} pers. = {x.hours * x.people} HH</b>
            <span>{x.cause}</span>
            <em className={`dui-badge dui-badge-sm dui-badge-soft self-start not-italic ${x.open ? "dui-badge-error" : "dui-badge-success"}`}>{x.open ? "abierto" : `resuelto en paso ${x.resolvedAt! + 1}`}</em>
          </p>
        ))}
      </section>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><MapPin /> Restricciones</div>
        {pins.length === 0 && <p className="muted">Ninguna abierta en este paso.</p>}
        {pins.map(([, , description, s]) => <p key={description} className="details-pin"><i style={{ background: SIGNAL_COLORS[s] }} />{description}</p>)}
      </section>

      <section className="dui-card bg-base-200 px-3 py-2.5">
        <div className="m3d-kicker"><Bot /> Lo que hizo el agente aquí</div>
        {entries.length === 0 && <p className="muted">Todavía nada.</p>}
        <ol className="details-history">
          {entries.map(({ i, p: q }) => <li key={i}><b>{i + 1} · {q.chip}</b> {q.action}</li>)}
        </ol>
      </section>
    </div>
  );
}

/** The agent network: orchestrator in the middle and the other agents around it; those acting in the step light up. */
function AgentNetwork({ activeAgents, warehouse, openPanel, inWarehouse }: {
  activeAgents: Partial<Record<string, string>>; warehouse: Pick<WarehouseState, "estado" | "mensaje">; openPanel: () => void; inWarehouse: boolean;
}) {
  const color = { riesgo: "#ff8582", revisar: "#ffc05a", cubierto: "#4adea6" }[warehouse.estado];
  const others = AGENTS.filter((a) => a.id !== "orchestrator").map((a) =>
    a.id === "warehouse" && (activeAgents.warehouse || inWarehouse) ? { ...a, color } : a
  );
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / others.length;
    return [95 + 66 * Math.cos(a), 92 + 58 * Math.sin(a)] as const;
  };
  const orchestratorActive = activeAgents.orchestrator !== undefined;
  return (
    <div className="agent-network dui-card">
      <div className="m3d-kicker">Red del agente</div>
      <svg viewBox="0 0 190 178" role="group" aria-label="Agents activos en este paso">
        {others.map((a, i) => {
          const [x, y] = pos(i);
          const on = activeAgents[a.id] !== undefined || (a.id === "warehouse" && inWarehouse);
          return <line key={a.id} x1={95} y1={92} x2={x} y2={y} stroke={on ? a.color : undefined} strokeWidth={on ? 2 : 1} strokeDasharray={on ? "4 3" : undefined} className={on ? "flow" : "stroke-base-300"} />;
        })}
        <circle cx={95} cy={92} r={17} className={`stroke-primary ${orchestratorActive ? "fill-primary" : "fill-base-200"}`} strokeWidth={1.5} />
        <text x={95} y={96} textAnchor="middle" fontSize={10} fontWeight={700} className={orchestratorActive ? "fill-primary-content" : "fill-base-content"}>ORQ</text>
        {others.map((a, i) => {
          const [x, y] = pos(i);
          const isWarehouse = a.id === "warehouse";
          const on = activeAgents[a.id] !== undefined || (isWarehouse && inWarehouse);
          return (
            <g key={a.id} className={isWarehouse ? "bod-nodo" : undefined}
              role={isWarehouse ? "button" : undefined} tabIndex={isWarehouse ? 0 : undefined}
              aria-label={isWarehouse ? `Abrir Bodega. ${warehouse.mensaje}` : undefined}
              onClick={isWarehouse ? openPanel : undefined}
              onKeyDown={isWarehouse ? (e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPanel(); }
              } : undefined}>
              {isWarehouse && <circle cx={x} cy={y} r={14} className="bod-onda" fill="none" stroke={a.color} />}
              {on && <circle cx={x} cy={y} r={17} fill={a.color} opacity={0.2} className="heartbeat" />}
              <circle cx={x} cy={y} r={12} fill={on ? a.color : undefined} className={on ? undefined : "fill-base-200"} stroke={a.color} strokeWidth={1.5} />
              <text x={x} y={y + (y < 92 ? -17 : 25)} textAnchor="middle" fontSize={10} className={on ? "fill-base-content" : "fill-base-content/60"} fontWeight={on ? 700 : 400}>{a.name}</text>
            </g>
          );
        })}
      </svg>
      <ul>
        {AGENTS.filter((a) => activeAgents[a.id] || (a.id === "warehouse" && inWarehouse)).map((a) => (
          <li key={a.id}><i style={{ background: a.id === "warehouse" ? color : a.color }} /><b>{a.name}</b> {a.id === "warehouse" ? warehouse.mensaje : activeAgents[a.id]}</li>
        ))}
      </ul>
    </div>
  );
}
