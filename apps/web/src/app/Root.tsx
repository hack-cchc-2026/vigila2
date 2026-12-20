import { lazy, Suspense, useState } from "react";
import { Box, LayoutDashboard, Map } from "lucide-react";
import App from "./SiteView";

// 3D (three + ThreeUI) and the dashboard load only when their tab is opened.
const SiteMap3D = lazy(() => import("./site-map").then((m) => ({ default: m.SiteMap3D })));
const Dashboard = lazy(() => import("./Dashboard").then((m) => ({ default: m.Dashboard })));
type View = "2d" | "3d" | "dashboard";
const VIEWS: View[] = ["2d", "3d", "dashboard"];

export default function Root() {
  const q = new URLSearchParams(location.search);
  const [view, setView] = useState<View>(() => (VIEWS.includes(q.get("view") as View) ? (q.get("view") as View) : "2d"));
  // the Libera story is shared by the 3D map and the dashboard
  const [step, setStep] = useState(() => Math.max(0, Math.min(8, Number(q.get("step3d") ?? 1) - 1)));
  const [signed, setSigned] = useState<Record<number, boolean>>({});
  const story = { step, setStep, signed, setSigned };

  const switchView = (v: View) => {
    const u = new URLSearchParams(location.search);
    u.set("view", v);
    history.replaceState(null, "", `?${u}`);
    setView(v);
  };
  return (
    <>
      <nav className="views">
        <div role="tablist" className="dui-tabs dui-tabs-box">
          {([
            ["2d", <><Map /> Mapa 2D · Obra</>],
            ["3d", <><Box /> Mapa 3D · Libera</>],
            ["dashboard", <><LayoutDashboard /> Dashboard + WhatsApp</>],
          ] as const).map(([id, text]) => (
            <button key={id} role="tab" className={`dui-tab ${view === id ? "dui-tab-active" : ""}`} onClick={() => switchView(id)}>{text}</button>
          ))}
        </div>
      </nav>
      {view === "2d" && <App />}
      <Suspense fallback={<div className="view-loading">Cargando…</div>}>
        {view === "3d" && <SiteMap3D {...story} />}
        {view === "dashboard" && <Dashboard {...story} />}
      </Suspense>
    </>
  );
}
