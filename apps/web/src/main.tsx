import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Raiz from "./app/Root";
import "@fontsource-variable/raleway";
import "./app/daisyui.css";
import "./app/styles.css";

// PWA: instalable en el celular; sirve con mala señal en obra.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(import.meta.env.DEV ? "/sw.js?mode=dev" : "/sw.js").catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);
