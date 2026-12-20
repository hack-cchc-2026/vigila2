import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { redCamaras } from "./plugins/camera-network";
import { serviceWorker } from "./plugins/service-worker";

// npm run camaras → HTTPS (los celulares solo dan cámara con HTTPS), abierto a la red local
// y enlazado con los otros notebooks de la WiFi que corran lo mismo.
export default defineConfig(({ mode }) => {
  // La función común solo admite POST. Mismo origen en dev/preview, sin exponer credenciales de servidor.
  const url = loadEnv(mode, process.cwd()).VITE_SUPABASE_URL;
  const proxy = url ? { "^/functions/v1/inventory$": { target: url, changeOrigin: true } } : undefined;
  return {
    plugins: [tailwindcss(), react(), serviceWorker(), redCamaras(), ...(mode === "camaras" ? [basicSsl()] : [])],
    server: { proxy, ...(mode === "camaras" ? { host: true } : {}) },
    preview: { proxy },
  };
});
