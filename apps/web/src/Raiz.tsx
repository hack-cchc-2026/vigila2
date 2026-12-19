import { lazy, Suspense, useState } from "react";
import App from "./App";

// El 3D (three + ThreeUI) se carga solo cuando se abre esa pestaña.
const Mapa3D = lazy(() => import("./libera/Mapa3D").then((m) => ({ default: m.Mapa3D })));

type Vista = "2d" | "3d";

export default function Raiz() {
  const [vista, setVista] = useState<Vista>(() => (new URLSearchParams(location.search).get("vista") === "3d" ? "3d" : "2d"));
  const cambiar = (v: Vista) => {
    const q = new URLSearchParams(location.search);
    q.set("vista", v);
    history.replaceState(null, "", `?${q}`);
    setVista(v);
  };
  return (
    <>
      <nav className="vistas">
        <button className={vista === "2d" ? "on" : ""} onClick={() => cambiar("2d")}>🗺️ Mapa 2D · Vigía</button>
        <button className={vista === "3d" ? "on" : ""} onClick={() => cambiar("3d")}>🧊 Mapa 3D · Libera</button>
      </nav>
      {vista === "2d" ? (
        <App />
      ) : (
        <Suspense fallback={<div className="cargando">Cargando el mapa 3D…</div>}>
          <Mapa3D />
        </Suspense>
      )}
    </>
  );
}
