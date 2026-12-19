import { lazy, Suspense, useState } from "react";
import App from "./App";
import { IndicadorCamara } from "./red/IndicadorCamara";

// El 3D (three + ThreeUI) y el dashboard se cargan solo cuando se abre su pestaña.
const Mapa3D = lazy(() => import("./libera/Mapa3D").then((m) => ({ default: m.Mapa3D })));
const Dashboard = lazy(() => import("./dashboard/Dashboard").then((m) => ({ default: m.Dashboard })));
const Arquitectura = lazy(() => import("./arquitectura/Arquitectura").then((m) => ({ default: m.Arquitectura })));
const Nucleos = lazy(() => import("./nucleos/Nucleos").then((m) => ({ default: m.Nucleos })));
// Mirador se carga solo cuando se selecciona, igual que los otros modos diferidos.
const Mirador = lazy(() => import("./mirador/Mirador").then((m) => ({ default: m.Mirador })));

type Vista = "2d" | "3d" | "dash" | "nucleos" | "arq" | "mirador";
const VISTAS: Vista[] = ["2d", "3d", "dash", "nucleos", "arq", "mirador"];

export default function Raiz() {
  const q = new URLSearchParams(location.search);
  const [vista, setVista] = useState<Vista>(() => (VISTAS.includes(q.get("vista") as Vista) ? (q.get("vista") as Vista) : "2d"));
  // la historia de Libera se comparte entre el mapa 3D y el dashboard
  const [paso, setPaso] = useState(() => Math.max(0, Math.min(8, Number(q.get("paso3d") ?? 1) - 1)));
  const [firmados, setFirmados] = useState<Record<number, boolean>>({});
  const historia = { paso, setPaso, firmados, setFirmados };

  const cambiar = (v: Vista) => {
    const u = new URLSearchParams(location.search);
    u.set("vista", v);
    history.replaceState(null, "", `?${u}`);
    setVista(v);
  };
  return (
    <>
      <nav className="vistas">
        <button className={vista === "2d" ? "on" : ""} onClick={() => cambiar("2d")}>🗺️ Mapa 2D · Vigía</button>
        <button className={vista === "3d" ? "on" : ""} onClick={() => cambiar("3d")}>🧊 Mapa 3D · Libera</button>
        <button className={vista === "dash" ? "on" : ""} onClick={() => cambiar("dash")}>📊 Dashboard + WhatsApp</button>
        <button className={vista === "nucleos" ? "on" : ""} onClick={() => cambiar("nucleos")}>🧩 Núcleos</button>
        <button className={vista === "arq" ? "on" : ""} onClick={() => cambiar("arq")}>🧱 Arquitectura</button>
        <button className={vista === "mirador" ? "on" : ""} onClick={() => cambiar("mirador")}>🏗️ Mirador Los Aromos</button>
      </nav>
      {vista === "2d" && <App />}
      <Suspense fallback={<div className="cargando">Cargando…</div>}>
        {vista === "3d" && <Mapa3D {...historia} />}
        {vista === "dash" && <Dashboard {...historia} />}
        {vista === "nucleos" && <Nucleos />}
        {vista === "arq" && <Arquitectura />}
        {vista === "mirador" && <Mirador />}
      </Suspense>
      <IndicadorCamara />
    </>
  );
}
