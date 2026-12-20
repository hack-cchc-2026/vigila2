import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Root from "./app/Root";
import "@fontsource-variable/raleway";
import "./app/daisyui.css";
import "./app/styles.css";

// PWA: installable on a phone; works with poor signal on site.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(import.meta.env.DEV ? "/sw.js?mode=dev" : "/sw.js").catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
