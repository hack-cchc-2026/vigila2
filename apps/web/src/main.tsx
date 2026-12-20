import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import Raiz from "./app/Root";
import "@fontsource-variable/raleway";
import "./app/daisyui.css";
import "./app/styles.css";

// ?sender: este equipo es una cámara de la red (celular en la obra); si no, la app completa.
const Emisor = lazy(() => import("./integrations/camera-network/Sender").then((m) => ({ default: m.Emisor })));
const esEmisor = new URLSearchParams(location.search).has("sender");

// PWA: instalable en el celular (acceso directo «Cámara de la obra» → ?sender)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(import.meta.env.DEV ? "/sw.js?mode=dev" : "/sw.js").catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {esEmisor ? (
      <Suspense fallback={<div className="cargando">Cargando cámara…</div>}>
        <Emisor />
      </Suspense>
    ) : (
      <Raiz />
    )}
  </StrictMode>,
);
