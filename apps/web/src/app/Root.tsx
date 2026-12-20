import { lazy, Suspense, useEffect, useState } from "react";
import App from "./SiteView";
import { AppShell } from "./AppShell";
import { useSiteA } from "./useSiteA";
import { hrefFor, stepFromSearch, viewFromSearch, type ViewId } from "./navigation";
import { STEPS, approvalsThrough } from "../demo/scenarios/libera";
import { estadoBodega as warehouseState } from "../modules/inventory/availability";

// Each view loads only when it is opened (the 3D brings three + ThreeUI).
const SiteMap3D = lazy(() => import("./site-map").then((m) => ({ default: m.SiteMap3D })));
const Dashboard = lazy(() => import("./Dashboard").then((m) => ({ default: m.Dashboard })));
const CasesView = lazy(() => import("../modules/case-management").then((m) => ({ default: m.CasesView })));
const InventoryView = lazy(() => import("../modules/inventory").then((m) => ({ default: m.InventoryView })));
const PlanningView = lazy(() => import("../modules/planning").then((m) => ({ default: m.PlanningView })));
const OperationsView = lazy(() => import("./OperationsView").then((m) => ({ default: m.OperationsView })));
const SimulationView = lazy(() => import("./SimulationView").then((m) => ({ default: m.SimulationView })));

export default function Root() {
  const [search, setSearch] = useState(location.search);
  const view = viewFromSearch(search);
  // The week of the demo story is shared by the 3D twin, the dashboard, the modules and God mode.
  const step = stepFromSearch(search);
  const [signed, setSigned] = useState<Record<number, boolean>>({});
  // Direct links can preview any snapshot. Moving forward must stop at human decisions.
  const pending = approvalsThrough(STEPS.length - 1, signed).find((item) => item.i >= step && !item.signed)?.i;
  const limit = pending ?? STEPS.length - 1;
  const setStep = (next: number) => {
    if (next < 0 || next > limit || !Number.isInteger(next)) return;
    const url = new URL(location.href);
    url.searchParams.set("step3d", String(next + 1));
    history.replaceState(null, "", url);
    setSearch(url.search);
  };
  const story = { step, setStep, signed, setSigned, limit };
  const siteA = useSiteA(view === "2d" || view === "cases");

  // What waits for a person, shown in the menu next to the view that resolves it.
  const waiting = {
    cases: approvalsThrough(step, signed).filter((item) => !item.signed).length
      + (siteA.loading ? 0 : siteA.site.questions.filter((q) => !q.answer).length
        + siteA.site.approvals.filter((a) => !a.decision).length),
    inventory: warehouseState(step, signed).pendiente > 0 ? 1 : 0, // lang-ok: module field
  };

  useEffect(() => {
    const onPop = () => setSearch(location.search);
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const navigate = (v: ViewId, reviewStep?: number) => {
    if (v === view) return;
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
  const review = (target: number) => navigate("3d", target);
  const openSimulation = () => {
    navigate("3d");
    const url = new URL(location.href);
    url.searchParams.set("inventory", "simulation");
    history.replaceState(null, "", url);
    setSearch(url.search);
  };
  const reset = () => {
    setSigned({});
    setStep(0);
    siteA.reset();
  };

  return (
    <AppShell view={view} onNavigate={navigate} waiting={waiting}>
      {view === "2d" && <App siteA={siteA} />}
      <Suspense fallback={<div className="view-loading">Cargando…</div>}>
        {view === "3d" && <SiteMap3D {...story} />}
        {view === "dashboard" && <Dashboard {...story} onReview={review} />}
        {/* lang-ok: paso and firmados are module props (owners translate them) */}
        {view === "cases" && <CasesView paso={step} firmados={signed} onReview={review}
          site={siteA.site} live={siteA.live} loading={siteA.loading} onAnswer={siteA.answer} onDecide={siteA.decide} onOpenMap={() => navigate("2d")} />}
        {/* lang-ok: module props */}
        {view === "inventory" && <InventoryView paso={step} firmados={signed} setFirmados={setSigned} />}
        {view === "planning" && <PlanningView paso={step} />}
        {view === "operations" && <OperationsView />}
        {view === "simulation" && <SimulationView step={step} setStep={setStep} blocked={pending === step}
          onReview={() => review(step)} onOpenSimulation={openSimulation} onReset={reset} canReset={step > 0 || siteA.step > 0 || Object.keys(signed).length > 0} />}
      </Suspense>
    </AppShell>
  );
}
