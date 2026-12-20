import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { serviceWorker } from "./plugins/service-worker";

export default defineConfig(({ mode }) => {
  // The shared function only accepts POST. Same origin in dev/preview, without exposing server credentials.
  const url = loadEnv(mode, process.cwd()).VITE_SUPABASE_URL;
  const proxy = url ? { "^/functions/v1/inventory$": { target: url, changeOrigin: true } } : undefined;
  return {
    plugins: [tailwindcss(), react(), serviceWorker()],
    server: { proxy },
    preview: { proxy },
  };
});
