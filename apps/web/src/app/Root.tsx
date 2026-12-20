import { lazy, Suspense, useEffect, useState } from "react";
import App from "./SiteView";
import { AppShell } from "./AppShell";
import { useObraA } from "./useObraA";
import { hrefFor, stepFromSearch, viewFromSearch, type ViewId } from "./navigation";
import { PASOS, approvalsThrough } from "../demo/scenarios/libera";
import { estadoBodega } from "../modules/inventory/availability";

// Each view loads only when it is opened (the 3D brings three + ThreeUI).
const Mapa3D = lazy(() => import("./site-map").then((m) => ({ default: m.Mapa3D })));
const Dashboard = lazy(() => import("./Dashboard").then((m) => ({ default: m.Dashboard })));
const CasesView = lazy(() => import("../modules/case-management").then((m) => ({ default: m.CasesView })));
const InventoryView = lazy(() => import("../modules/inventory").then((m) => ({ default: m.InventoryView })));
const PlanningView = lazy(() => import("../modules/planning").then((m) => ({ default: m.PlanningView })));
const OperationsView = lazy(() => import("./OperationsView").then((m) => ({ default: m.OperationsView })));
const SimulationView = lazy(() => import("./SimulationView").then((m) => ({ default: m.SimulationView })));

export default function Raiz() {
  const [search, setSearch] = useState(location.search);
  const vista = viewFromSearch(search);
  // The week of the demo story is shared by the 3D twin, the dashboard, the modules and God mode.
  const paso = stepFromSearch(search);
  const [firmados, setFirmados] = useState<Record<number, boolean>>({});
  // Direct links can preview any snapshot. Moving forward must stop at human decisions.
  const pending = approvalsThrough(PASOS.length - 1, firmados).find((item) => item.i >= paso && !item.signed)?.i;
  const limit = pending ?? PASOS.length - 1;
  const setPaso = (next: number) => {
    if (next < 0 || next > limit || !Number.isInteger(next)) return;
    const url = new URL(location.href);
    url.searchParams.set("step3d", String(next + 1));
    history.replaceState(null, "", url);
    setSearch(url.search);
  };
  const historia = { paso, setPaso, firmados, setFirmados, limit };
  const obraA = useObraA(vista === "2d" || vista === "cases");

  // What waits for a person, shown in the menu next to the view that resolves it.
  const waiting = {
    cases: approvalsThrough(paso, firmados).filter((item) => !item.signed).length
      + (obraA.loading ? 0 : obraA.obra.preguntas.filter((q) => !q.respuesta).length
        + obraA.obra.aprobaciones.filter((a) => !a.decision).length),
    inventory: estadoBodega(paso, firmados).pendiente > 0 ? 1 : 0,
  };

  useEffect(() => {
    const onPop = () => setSearch(location.search);
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const navegar = (v: ViewId, reviewStep?: number) => {
    if (v === vista) return;
    const url = new URL(hrefFor(v, location.search), location.href);
    if (reviewStep !== undefined) {
      url.searchParams.set("step3d", String(reviewStep + 1));
      // Both overlays hide the approval panel. Back restores the original context.
      url.searchParams.delete("zone");
      url.searchParams.delete("inventory");
    }
    history.pushState(null, "", url);
    setSearch(url.search);
    scrollTo(0, 0);
  };
  const review = (step: number) => navegar("3d", step);
  const openSimulation = () => {
    navegar("3d");
    const url = new URL(location.href);
    url.searchParams.set("inventory", "simulation");
    history.replaceState(null, "", url);
    setSearch(url.search);
  };
  const reset = () => {
    setFirmados({});
    setPaso(0);
    obraA.reiniciar();
  };

  return (
    <AppShell view={vista} onNavigate={navegar} waiting={waiting}>
      {vista === "2d" && <App obraA={obraA} />}
      <Suspense fallback={<div className="cargando">Cargando…</div>}>
        {vista === "3d" && <Mapa3D {...historia} />}
        {vista === "dashboard" && <Dashboard {...historia} onReview={review} />}
        {vista === "cases" && <CasesView paso={paso} firmados={firmados} onReview={review}
          obra={obraA.obra} live={obraA.live} loading={obraA.loading} onAnswer={obraA.responder} onDecide={obraA.decidir} onOpenMap={() => navegar("2d")} />}
        {vista === "inventory" && <InventoryView paso={paso} firmados={firmados} setFirmados={setFirmados} />}
        {vista === "planning" && <PlanningView paso={paso} />}
        {vista === "operations" && <OperationsView />}
        {vista === "simulation" && <SimulationView paso={paso} setPaso={setPaso} blocked={pending === paso}
          onReview={() => review(paso)} onOpenSimulation={openSimulation} onReset={reset} canReset={paso > 0 || obraA.paso > 0 || Object.keys(firmados).length > 0} />}
      </Suspense>
    </AppShell>
  );
}
