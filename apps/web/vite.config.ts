import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { redCamaras } from "./plugins/red-camaras";

// npm run camaras → HTTPS (los celulares solo dan cámara con HTTPS), abierto a la red local
// y enlazado con los otros notebooks de la WiFi que corran lo mismo.
export default defineConfig(({ mode }) => ({
  plugins: [react(), redCamaras(), ...(mode === "camaras" ? [basicSsl()] : [])],
  server: mode === "camaras" ? { host: true } : {},
}));
