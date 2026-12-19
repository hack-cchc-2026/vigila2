import { networkInterfaces } from "node:os";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

/**
 * Red de cámaras en la WiFi de la obra: reenvía los cuadros de cada celular (?emisor)
 * a quien mira el mapa, usando el WebSocket del propio servidor de Vite. Solo en desarrollo.
 */
function redCamaras(): Plugin {
  return {
    name: "vigila2-red-camaras",
    apply: "serve",
    configureServer(server) {
      type Cliente = Parameters<Parameters<typeof server.ws.on>[1]>[1];
      const visores = new Set<Cliente>();
      const ultimo = new Map<string, unknown>();
      const ipDe = (c: Cliente) =>
        String((c as unknown as { socket?: { _socket?: { remoteAddress?: string } } }).socket?._socket?.remoteAddress ?? "").replace(/^::ffff:/, "").replace(/^(::1|127\.0\.0\.1)$/, "este notebook") || "?";
      const puerto = () => server.config.server.port ?? 5173;
      const esquema = () => (server.config.server.https ? "https" : "http");
      const rango = (ip: string) => (ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : 2);
      const direcciones = () =>
        Object.values(networkInterfaces())
          .flat()
          .filter((i) => i && i.family === "IPv4" && !i.internal)
          .map((i) => i!.address)
          // la WiFi primero (192.168.x / 10.x); 172.x suele ser un adaptador virtual (WSL, Hyper-V)
          .sort((a, b) => rango(a) - rango(b))
          .map((ip) => `${esquema()}://${ip}:${puerto()}/?emisor`);

      // Equipos que abrieron ?emisor: quedan en espera y el visor puede encenderlos o apagarlos.
      const equipos = new Map<string, { cliente: Cliente; estado: Record<string, unknown>; t: number }>();
      const lista = () => [...equipos.values()].map((e) => e.estado);
      const avisarEquipos = () => {
        for (const v of visores) {
          try {
            v.send("camara:equipos", lista());
          } catch {
            visores.delete(v);
          }
        }
      };
      setInterval(() => {
        let cambio = false;
        for (const [id, e] of equipos) if (e.t < Date.now() - 8000) (equipos.delete(id), (cambio = true));
        if (cambio) avisarEquipos();
      }, 3000).unref?.();
      server.ws.on("camara:hola", (d: { id: string }, cliente) => {
        equipos.set(d.id, { cliente, estado: { ...d, ip: ipDe(cliente) }, t: Date.now() });
        avisarEquipos();
      });
      server.ws.on("camara:orden", (d: { equipo: string; accion: "encender" | "apagar"; cam?: string }) => {
        equipos.get(d.equipo)?.cliente.send("camara:orden", d);
      });

      server.ws.on("camara:mirar", (_d, cliente) => {
        visores.add(cliente);
        cliente.send("camara:info", { direcciones: direcciones() });
        cliente.send("camara:equipos", lista());
        for (const c of ultimo.values()) cliente.send("camara:cuadro", c);
      });
      server.ws.on("camara:dejar", (_d, cliente) => visores.delete(cliente));
      server.ws.on("camara:cuadro", (d: { cam: string }, cliente) => {
        const cuadro = { ...d, ip: ipDe(cliente) };
        ultimo.set(d.cam, cuadro);
        for (const v of visores) {
          try {
            v.send("camara:cuadro", cuadro);
          } catch {
            visores.delete(v);
          }
        }
      });
    },
  };
}

// npm run camaras → HTTPS (los celulares solo dan cámara con HTTPS) y abierto a la red local.
export default defineConfig(({ mode }) => {
  // La función común solo admite POST. Mismo origen en dev/preview, sin exponer credenciales de servidor.
  const url = loadEnv(mode, process.cwd()).VITE_SUPABASE_URL;
  const proxy = url ? { "^/functions/v1/bodega$": { target: url, changeOrigin: true } } : undefined;
  return {
    plugins: [react(), redCamaras(), ...(mode === "camaras" ? [basicSsl()] : [])],
    server: { proxy, ...(mode === "camaras" ? { host: true } : {}) },
    preview: { proxy },
  };
});
