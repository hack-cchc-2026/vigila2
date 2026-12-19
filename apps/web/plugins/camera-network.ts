// Red de cámaras en la WiFi de la obra: reenvía los cuadros de cada equipo a quien mira el mapa,
// usando el WebSocket del propio servidor de Vite. Solo en desarrollo.
// Con «npm run camaras» además se enlaza con los otros notebooks de la WiFi (plugins/enlace.ts):
// todos ven las mismas cámaras aunque cada uno corra su propio servidor.
import { hostname, networkInterfaces } from "node:os";
import type { Plugin } from "vite";
import { crearEnlace, esPrivada, type Enlace } from "./camera-link";

type Estado = { id: string; nombre: string; cam: string | null; permiso: boolean; ip: string };
type CuadroRed = Record<string, unknown> & { cam: string; img: string; ip?: string };

const IMAGEN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const esCuadro = (d: unknown): d is CuadroRed => {
  const c = d as CuadroRed | null;
  return !!c && typeof c.cam === "string" && c.cam.length <= 8 && typeof c.img === "string" && c.img.length < 400_000 && IMAGEN.test(c.img);
};
const texto = (v: unknown, n: number) => String(v ?? "").slice(0, n);

export function redCamaras(): Plugin {
  return {
    name: "vigila2-red-camaras",
    apply: "serve",
    configureServer(server) {
      type Cliente = Parameters<Parameters<typeof server.ws.on>[1]>[1];
      /** npm run camaras: abierto a la WiFi, con HTTPS para los celulares y enlace con otros notebooks. */
      const wifi = server.config.mode === "camaras";
      const abierta = wifi && !!server.config.server.host && !!server.config.server.https;
      const notebook = hostname().slice(0, 40);

      const visores = new Set<Cliente>();
      const locales = new Map<string, { cliente: Cliente; estado: Estado; t: number }>();
      const remotos = new Map<string, { nombre: string; lista: Estado[]; t: number }>();
      const ultimo = new Map<string, { cuadro: CuadroRed; t: number }>();

      const esLocal = (c: Cliente) => /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)?$/.test(ipCruda(c));
      const ipCruda = (c: Cliente) => String((c as unknown as { socket?: { _socket?: { remoteAddress?: string } } }).socket?._socket?.remoteAddress ?? "");
      const ipDe = (c: Cliente) => (esLocal(c) ? "este notebook" : ipCruda(c).replace(/^::ffff:/, "") || "?");
      const rango = (ip: string) => (ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : 2);
      const ips = () =>
        Object.values(networkInterfaces())
          .flat()
          .filter((i) => i && i.family === "IPv4" && !i.internal && esPrivada(i.address))
          .map((i) => i!.address)
          // la WiFi primero (192.168.x / 10.x); 172.x suele ser un adaptador virtual (WSL, Hyper-V)
          .sort((a, b) => rango(a) - rango(b));
      /** Para los otros notebooks, «este notebook» no dice nada: va la IP de este en la WiFi. */
      const ipFuera = (ip: string) => (ip === "este notebook" ? (ips()[0] ?? notebook) : ip);
      const puerto = () => server.config.server.port ?? 5173;

      const enviar = (c: Cliente, evento: string, data: unknown) => {
        try {
          c.send(evento, data);
        } catch {
          visores.delete(c);
        }
      };
      const aVisores = (evento: string, data: unknown, excepto?: Cliente) => {
        for (const v of visores) if (v !== excepto) enviar(v, evento, data);
      };

      const lista = () => [...[...locales.values()].map((e) => e.estado), ...[...remotos.values()].flatMap((r) => r.lista.map((e) => ({ ...e, sede: r.nombre })))];
      const notebooks = () => {
        const m = new Map<string, { id: string; nombre: string; direccion: string; enlazado: boolean; equipos: number }>();
        for (const p of enlace?.pares() ?? []) m.set(p.id, { ...p, equipos: remotos.get(p.id)?.lista.length ?? 0 });
        // los que llegan a través de otro notebook
        for (const [id, r] of remotos) if (!m.has(id)) m.set(id, { id, nombre: r.nombre, direccion: "", enlazado: true, equipos: r.lista.length });
        return [...m.values()];
      };
      const info = () => ({
        abierta,
        notebook,
        notebooks: notebooks(),
        direcciones: abierta ? ips().map((ip) => `https://${ip}:${puerto()}/?sender`) : [],
      });
      const publicarEquipos = () => enlace?.publicar("equipos", { lista: [...locales.values()].map((e) => ({ ...e.estado, ip: ipFuera(e.estado.ip) })) });
      const cambioEquipos = () => {
        aVisores("camara:equipos", lista());
        publicarEquipos();
      };

      const enlace: Enlace | null = wifi
        ? crearEnlace({
            nombre: notebook,
            registro: (t) => server.config.logger.info(`  \x1b[36m➜\x1b[0m  Cámaras: ${t}`),
            alCambiar: () => {
              aVisores("camara:info", info());
              publicarEquipos();
            },
            alRecibir(tipo, datos, origen) {
              if (tipo === "equipos") {
                const l = (datos as { lista?: unknown } | null)?.lista;
                if (!Array.isArray(l)) return;
                const limpia: Estado[] = l
                  .slice(0, 30)
                  .filter((e) => e && typeof e.id === "string")
                  .map((e) => ({ id: texto(e.id, 12), nombre: texto(e.nombre, 40), cam: typeof e.cam === "string" ? texto(e.cam, 8) : null, permiso: !!e.permiso, ip: texto(e.ip, 40) }));
                const previo = remotos.get(origen.id);
                remotos.set(origen.id, { nombre: origen.nombre, lista: limpia, t: Date.now() });
                if (!previo || JSON.stringify(previo.lista) !== JSON.stringify(limpia)) {
                  aVisores("camara:equipos", lista());
                  aVisores("camara:info", info());
                }
              } else if (tipo === "cuadro") {
                if (!esCuadro(datos)) return;
                const cuadro = { ...datos, ip: texto(datos.ip, 40), sede: origen.nombre };
                ultimo.set(cuadro.cam, { cuadro, t: Date.now() });
                aVisores("camara:cuadro", cuadro);
              } else {
                const o = datos as { equipo?: unknown; accion?: unknown; cam?: unknown } | null;
                const local = typeof o?.equipo === "string" ? locales.get(o.equipo) : undefined;
                if (local && (o!.accion === "encender" || o!.accion === "apagar")) {
                  enviar(local.cliente, "camara:orden", { equipo: o!.equipo, accion: o!.accion, cam: typeof o!.cam === "string" ? o!.cam : undefined });
                }
              }
            },
          })
        : null;

      const reloj = setInterval(() => {
        const ahora = Date.now();
        let cambio = false;
        for (const [id, e] of locales) if (e.t < ahora - 8000) cambio = locales.delete(id) || cambio;
        for (const [id, r] of remotos) if (r.t < ahora - 10_000) cambio = remotos.delete(id) || cambio;
        if (cambio) {
          aVisores("camara:equipos", lista());
          aVisores("camara:info", info());
        }
        publicarEquipos(); // también le dice a los otros notebooks que este sigue vivo
      }, 3000);
      server.httpServer?.once("close", () => {
        clearInterval(reloj);
        enlace?.cerrar();
      });

      // Equipos con la cámara disponible: quedan en espera y el visor puede encenderlos o apagarlos.
      server.ws.on("camara:hola", (d: Partial<Estado> | null, cliente) => {
        if (!d || typeof d.id !== "string" || !d.id) return;
        const estado: Estado = { id: texto(d.id, 12), nombre: texto(d.nombre || "Equipo", 40), cam: typeof d.cam === "string" ? texto(d.cam, 8) : null, permiso: !!d.permiso, ip: ipDe(cliente) };
        const previo = locales.get(estado.id);
        locales.set(estado.id, { cliente, estado, t: Date.now() });
        if (!previo || JSON.stringify(previo.estado) !== JSON.stringify(estado)) cambioEquipos();
      });
      server.ws.on("camara:orden", (d: { equipo?: unknown; accion?: unknown; cam?: unknown } | null) => {
        if (!d || typeof d.equipo !== "string" || (d.accion !== "encender" && d.accion !== "apagar")) return;
        const orden = { equipo: d.equipo, accion: d.accion, cam: typeof d.cam === "string" ? d.cam : undefined };
        const local = locales.get(orden.equipo);
        if (local) enviar(local.cliente, "camara:orden", orden);
        else enlace?.publicar("orden", orden); // el equipo está en otro notebook
      });

      server.ws.on("camara:mirar", (_d, cliente) => {
        visores.add(cliente);
        enviar(cliente, "camara:info", info());
        enviar(cliente, "camara:equipos", lista());
        // solo lo reciente: un cuadro viejo se vería como «en vivo»
        for (const c of ultimo.values()) if (c.t > Date.now() - 6000) enviar(cliente, "camara:cuadro", c.cuadro);
      });
      server.ws.on("camara:dejar", (_d, cliente) => visores.delete(cliente));
      server.ws.on("camara:cuadro", (d: unknown, cliente) => {
        if (!esCuadro(d)) return;
        const cuadro = { ...d, ip: ipDe(cliente) };
        ultimo.set(cuadro.cam, { cuadro, t: Date.now() });
        aVisores("camara:cuadro", cuadro, cliente); // quien lo manda ya lo tiene
        enlace?.publicar("cuadro", { ...cuadro, ip: ipFuera(cuadro.ip) });
      });
      // Enlace a mano con otro notebook: solo lo puede pedir el navegador de este mismo notebook.
      server.ws.on("camara:enlazar", (d: { direccion?: unknown } | null, cliente) => {
        if (!esLocal(cliente)) return;
        if (!enlace) return enviar(cliente, "camara:enlace", { error: "Este servidor no está abierto a la WiFi: ciérralo y corre npm run camaras." });
        const error = enlace.enlazar(texto(d?.direccion, 40), (motivo) => enviar(cliente, "camara:enlace", { error: motivo }));
        enviar(cliente, "camara:enlace", { error });
      });
    },
  };
}
