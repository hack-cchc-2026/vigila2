import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import Raiz from "./Raiz";
import "./estilos.css";

// ?emisor: este equipo es una cámara de la red (celular en la obra); si no, la app completa.
const Emisor = lazy(() => import("./red/Emisor").then((m) => ({ default: m.Emisor })));
const esEmisor = new URLSearchParams(location.search).has("emisor");

// PWA: instalable en el celular (acceso directo «Cámara de la obra» → ?emisor)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(import.meta.env.DEV ? "/sw.js?modo=dev" : "/sw.js").catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {esEmisor ? (
      <Suspense fallback={null}>
        <Emisor />
      </Suspense>
    ) : (
      <Raiz />
    )}
  </StrictMode>,
);
