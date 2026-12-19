import { lazy, Suspense, useState } from "react";
import App from "./SiteView";
import { IndicadorCamara } from "../integrations/camera-network/CameraIndicator";

// El 3D (three + ThreeUI) y el dashboard se cargan solo cuando se abre su pestaña.
const Mapa3D = lazy(() => import("../modules/site-monitoring").then((m) => ({ default: m.Mapa3D })));
const Dashboard = lazy(() => import("./Dashboard").then((m) => ({ default: m.Dashboard })));
const Arquitectura = lazy(() => import("./views/architecture/ArchitectureView").then((m) => ({ default: m.Arquitectura })));
const Nucleos = lazy(() => import("./views/modules/ModulesView").then((m) => ({ default: m.Nucleos })));
// Mirador se carga solo cuando se selecciona, igual que los otros modos diferidos.
const Mirador = lazy(() => import("../modules/site-monitoring").then((m) => ({ default: m.Mirador })));

type Vista = "2d" | "3d" | "dashboard" | "modules" | "architecture" | "building";
const VISTAS: Vista[] = ["2d", "3d", "dashboard", "modules", "architecture", "building"];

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
      <nav className="vistas">
        <button className={vista === "2d" ? "on" : ""} onClick={() => cambiar("2d")}>🗺️ Mapa 2D · Vigía</button>
        <button className={vista === "3d" ? "on" : ""} onClick={() => cambiar("3d")}>🧊 Mapa 3D · Libera</button>
        <button className={vista === "dashboard" ? "on" : ""} onClick={() => cambiar("dashboard")}>📊 Dashboard + WhatsApp</button>
        <button className={vista === "modules" ? "on" : ""} onClick={() => cambiar("modules")}>🧩 Módulos</button>
        <button className={vista === "architecture" ? "on" : ""} onClick={() => cambiar("architecture")}>🧱 Arquitectura</button>
        <button className={vista === "building" ? "on" : ""} onClick={() => cambiar("building")}>🏗️ Mirador Los Aromos</button>
      </nav>
      {vista === "2d" && <App />}
      <Suspense fallback={<div className="cargando">Cargando…</div>}>
        {vista === "3d" && <Mapa3D {...historia} />}
        {vista === "dashboard" && <Dashboard {...historia} />}
        {vista === "modules" && <Nucleos />}
        {vista === "architecture" && <Arquitectura />}
        {vista === "building" && <Mirador />}
      </Suspense>
      <IndicadorCamara />
    </>
  );
}
