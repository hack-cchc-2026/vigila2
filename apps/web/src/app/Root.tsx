import { lazy, Suspense, useState } from "react";
import { Box, LayoutDashboard, Map } from "lucide-react";
import App from "./SiteView";
import { IndicadorCamara } from "../integrations/camera-network/CameraIndicator";

// El 3D (three + ThreeUI) y el dashboard se cargan solo cuando se abre su pestaña.
const Mapa3D = lazy(() => import("../modules/site-monitoring").then((m) => ({ default: m.Mapa3D })));
const Dashboard = lazy(() => import("./Dashboard").then((m) => ({ default: m.Dashboard })));
type Vista = "2d" | "3d" | "dashboard";
const VISTAS: Vista[] = ["2d", "3d", "dashboard"];

export default function Raiz() {
  const q = new URLSearchParams(location.search);
  const [vista, setVista] = useState<Vista>(() => (VISTAS.includes(q.get("view") as Vista) ? (q.get("view") as Vista) : "2d"));
  // la historia de Libera se comparte entre el mapa 3D y el dashboard
  const [paso, setPaso] = useState(() => Math.max(0, Math.min(8, Number(q.get("step3d") ?? 1) - 1)));
  const [firmados, setFirmados] = useState<Record<number, boolean>>({});
  const historia = { paso, setPaso, firmados, setFirmados };

  const cambiar = (v: Vista) => {
    const u = new URLSearchParams(location.search);
    u.set("view", v);
    history.replaceState(null, "", `?${u}`);
    setVista(v);
  };
  return (
    <>
      <nav className="vistas" data-theme="vigila2-noche">
        <div role="tablist" className="dui-tabs dui-tabs-box">
          {([
            ["2d", <><Map /> Mapa 2D · Vigía</>],
            ["3d", <><Box /> Mapa 3D · Libera</>],
            ["dashboard", <><LayoutDashboard /> Dashboard + WhatsApp</>],
          ] as const).map(([id, texto]) => (
            <button key={id} role="tab" className={`dui-tab ${vista === id ? "dui-tab-active" : ""}`} onClick={() => cambiar(id)}>{texto}</button>
          ))}
        </div>
      </nav>
      {vista === "2d" && <App />}
      <Suspense fallback={<div className="cargando">Cargando…</div>}>
        {vista === "3d" && <Mapa3D {...historia} />}
        {vista === "dashboard" && <Dashboard {...historia} />}
      </Suspense>
      <IndicadorCamara />
    </>
  );
}
