import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import Raiz from "./Raiz";
import "./estilos.css";

// ?emisor: este equipo es una cámara de la red (celular en la obra); si no, la app completa.
const Emisor = lazy(() => import("./red/Emisor").then((m) => ({ default: m.Emisor })));
const esEmisor = new URLSearchParams(location.search).has("emisor");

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
