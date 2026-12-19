// Enlace entre notebooks de la misma WiFi. Cada servidor de cámaras (npm run camaras) se anuncia
// por difusión UDP, se conecta por TCP con los que encuentra y reenvía lo que recibe, para que
// todos vean las mismas cámaras aunque cada uno corra su propio servidor.
//
// - Solo redes privadas (10.x, 172.16-31.x, 192.168.x). Sin autenticación: es para una WiFi de confianza.
// - Basta con que UN notebook acepte conexiones entrantes: los demás se conectan a él y él reenvía.
// - Sin dependencias de Vite, para poder probarlo solo: node scripts/probar-enlace.mjs
import { randomBytes } from "node:crypto";
import { createSocket, type RemoteInfo, type Socket as SocketUdp } from "node:dgram";
import { connect, createServer, type Socket } from "node:net";
import { hostname, networkInterfaces } from "node:os";

/** Puerto UDP del anuncio y TCP preferido para los datos. */
export const PUERTO_ENLACE = 47474;

export type TipoEnlace = "equipos" | "cuadro" | "orden";
export interface Origen {
  id: string;
  nombre: string;
}
export interface Par {
  id: string;
  nombre: string;
  direccion: string;
  enlazado: boolean;
}
export interface OpcionesEnlace {
  nombre?: string;
  puerto?: number;
  /** Sin difusión UDP: solo enlaces a mano (para pruebas). */
  sinAnuncio?: boolean;
  alRecibir: (tipo: TipoEnlace, datos: unknown, origen: Origen) => void;
  /** Cambió la lista de pares (apareció, se enlazó o se fue alguno). */
  alCambiar?: () => void;
  registro?: (texto: string) => void;
}
export interface Enlace {
  id: string;
  nombre: string;
  /** Puerto TCP en el que escucha (0 mientras arranca). */
  puertoTcp: () => number;
  /** Manda algo propio a todos los notebooks enlazados, directos o a través de otro. */
  publicar: (tipo: TipoEnlace, datos: unknown) => void;
  pares: () => Par[];
  /** Enlace a mano con «ip» o «ip:puerto». Devuelve el error, o null si empezó a conectar. */
  enlazar: (direccion: string, alFallar?: (motivo: string) => void) => string | null;
  cerrar: () => void;
}

const ID = /^[0-9a-f]{8}$/;
const corto = (v: unknown, n = 40) => String(v ?? "notebook").slice(0, n);

/** Dirección IPv4 de red privada, de enlace local o de este mismo equipo. */
export function esPrivada(ip: string): boolean {
  const p = ip.replace(/^::ffff:/, "").split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  return p[0] === 10 || p[0] === 127 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 169 && p[1] === 254);
}

/** La dirección de difusión de cada adaptador (la WiFi y los virtuales). */
function difusiones(): string[] {
  const d = new Set<string>();
  for (const i of Object.values(networkInterfaces()).flat()) {
    if (!i || i.family !== "IPv4" || i.internal || !esPrivada(i.address)) continue;
    const ip = i.address.split(".").map(Number);
    const mascara = i.netmask.split(".").map(Number);
    d.add(ip.map((n, k) => n | (~mascara[k] & 255)).join("."));
  }
  return [...d];
}

interface Link {
  socket: Socket;
  /** lo abrió este notebook */
  saliente: boolean;
  /** id del par, cuando ya saludó */
  id: string | null;
  nombre: string;
  direccion: string;
  /** última vez que llegó algo */
  t: number;
  resto: string;
}
interface Visto {
  nombre: string;
  direccion: string;
  tcp: number;
  primero: number;
  t: number;
  intento: number;
  respuesta: number;
}
interface Mensaje {
  t?: unknown;
  id?: unknown;
  nombre?: unknown;
  o?: unknown;
  on?: unknown;
  n?: unknown;
  k?: unknown;
  d?: unknown;
  i?: unknown;
}

export function crearEnlace(opciones: OpcionesEnlace): Enlace {
  const id = randomBytes(4).toString("hex");
  const nombre = corto(opciones.nombre ?? hostname());
  const puerto = opciones.puerto ?? PUERTO_ENLACE;
  const registro = opciones.registro ?? (() => {});
  const cambio = () => opciones.alCambiar?.();

  const enlaces = new Map<string, Link>(); // por id del par, ya saludado
  const todos = new Set<Link>(); // todos los sockets abiertos, hayan saludado o no
  const vistos = new Map<string, Visto>(); // notebooks que se anunciaron
  const intentando = new Set<string>(); // «ip:puerto» con conexión saliente abierta
  const ultimos = new Map<string, number>(); // origen → último número de secuencia aceptado
  const ordenes = new Set<string>(); // órdenes ya vistas
  let secuencia = 0;
  let cerrado = false;

  // --- datos: TCP, un mensaje JSON por línea ---
  function escribir(l: Link, linea: string, descartable = false) {
    if (l.socket.destroyed || l.socket.connecting) return;
    // par lento: se salta cuadros en vez de acumular memoria
    if (descartable && l.socket.writableLength > 2_000_000) return;
    l.socket.write(linea);
  }
  function difundir(m: Mensaje, excepto: Link | null) {
    const linea = JSON.stringify(m) + "\n";
    for (const l of enlaces.values()) if (l !== excepto) escribir(l, linea, m.k === "cuadro");
  }

  function saludo(l: Link, m: Mensaje) {
    // saludo inválido, o conexión con uno mismo
    if (typeof m.id !== "string" || !ID.test(m.id) || m.id === id) return l.socket.destroy();
    const par = m.id;
    const previo = enlaces.get(par);
    if (previo && previo !== l) {
      // dos enlaces con el mismo par (se conectaron a la vez): los dos lados se quedan con el que abrió el id menor
      const menor = id < par ? id : par;
      const abrio = (x: Link) => (x.saliente ? id : par);
      if (abrio(l) !== menor || abrio(previo) === menor) return l.socket.destroy();
      enlaces.delete(par);
      previo.socket.destroy();
    }
    l.id = par;
    l.nombre = corto(m.nombre);
    enlaces.set(par, l);
    registro(`enlazado con ${l.nombre} (${l.direccion})`);
    cambio();
  }

  function alMensaje(l: Link, linea: string) {
    let m: Mensaje;
    try {
      m = JSON.parse(linea) as Mensaje;
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (m.t === "hola") {
      if (!l.id) saludo(l, m);
      return;
    }
    if (!l.id || m.t !== "ev" || typeof m.o !== "string" || !ID.test(m.o) || typeof m.n !== "number") return;
    if (m.o === id) return; // volvió algo propio por otro camino
    if (m.k === "orden") {
      if (typeof m.i !== "string" || ordenes.has(m.i)) return;
      if (ordenes.size > 500) ordenes.clear();
      ordenes.add(m.i);
    } else if (m.k === "equipos" || m.k === "cuadro") {
      // repetido o más viejo que lo último recibido de ese origen (llegó por dos caminos)
      if (m.n <= (ultimos.get(m.o) ?? 0)) return;
      ultimos.set(m.o, m.n);
    } else return;
    difundir(m, l);
    opciones.alRecibir(m.k, m.d, { id: m.o, nombre: corto(m.on) });
  }

  function preparar(socket: Socket, saliente: boolean, direccion: string) {
    const l: Link = { socket, saliente, id: null, nombre: "", direccion, t: Date.now(), resto: "" };
    todos.add(l);
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 5000);
    socket.setEncoding("utf8");
    const hola = () => socket.write(JSON.stringify({ t: "hola", v: 1, id, nombre }) + "\n");
    if (saliente) socket.once("connect", hola);
    else hola();
    socket.on("data", (trozo: string) => {
      l.t = Date.now();
      l.resto += trozo;
      let fin: number;
      while ((fin = l.resto.indexOf("\n")) >= 0) {
        const linea = l.resto.slice(0, fin);
        l.resto = l.resto.slice(fin + 1);
        if (linea) alMensaje(l, linea);
        if (socket.destroyed) return;
      }
      if (l.resto.length > 4_000_000) socket.destroy(); // una línea sin fin: no es un par nuestro
    });
    socket.on("error", () => {}); // el cierre llega igual
    socket.on("close", () => {
      todos.delete(l);
      if (l.id && enlaces.get(l.id) === l) {
        enlaces.delete(l.id);
        registro(`se cortó el enlace con ${l.nombre}`);
        cambio();
      }
    });
    return l;
  }

  function conectar(host: string, puertoTcp: number, alFallar?: (motivo: string) => void) {
    const clave = `${host}:${puertoTcp}`;
    if (cerrado || intentando.has(clave)) return;
    intentando.add(clave);
    const socket = connect({ host, port: puertoTcp });
    const l = preparar(socket, true, host);
    const plazo = setTimeout(() => socket.destroy(), 4000);
    socket.once("connect", () => clearTimeout(plazo));
    socket.once("close", () => {
      clearTimeout(plazo);
      intentando.delete(clave);
      if (!l.id && !cerrado) alFallar?.(`No pude conectar con ${clave}. Revisa que ese notebook corra «npm run camaras» y que su firewall deje entrar a Node.`);
    });
  }

  const servidor = createServer((socket) => {
    const ip = (socket.remoteAddress ?? "").replace(/^::ffff:/, "");
    if (cerrado || !esPrivada(ip)) return socket.destroy();
    preparar(socket, false, ip);
  });
  let respaldo = false;
  servidor.on("error", (e: Error & { code?: string }) => {
    if (e.code === "EADDRINUSE" && !respaldo) {
      respaldo = true; // otro servidor de cámaras en este mismo notebook: se usa un puerto libre
      servidor.listen(0, "0.0.0.0");
    } else registro(`no pude abrir el puerto de enlace: ${e.message}`);
  });
  servidor.on("listening", () => anunciar());
  servidor.listen(puerto, "0.0.0.0");
  const puertoTcp = () => {
    const a = servidor.address();
    return a && typeof a === "object" ? a.port : 0;
  };

  // --- anuncio: difusión UDP cada 2 s ---
  let udp: SocketUdp | null = null;
  function anunciar(destino?: RemoteInfo) {
    const tcp = puertoTcp();
    if (!udp || !tcp || cerrado) return;
    const datos = JSON.stringify({ app: "vigila2", id, nombre, tcp, ...(destino ? { r: 1 } : {}) });
    const nada = () => {};
    if (destino) udp.send(datos, destino.port, destino.address, nada);
    else for (const d of difusiones()) udp.send(datos, puerto, d, nada);
  }
  function alAnuncio(datos: Buffer, de: RemoteInfo) {
    if (datos.length > 600 || !esPrivada(de.address)) return;
    let a: { app?: unknown; id?: unknown; nombre?: unknown; tcp?: unknown; r?: unknown };
    try {
      a = JSON.parse(datos.toString("utf8"));
    } catch {
      return;
    }
    if (a?.app !== "vigila2" || typeof a.id !== "string" || !ID.test(a.id) || a.id === id) return;
    if (typeof a.tcp !== "number" || !Number.isInteger(a.tcp) || a.tcp < 1 || a.tcp > 65535) return;
    const ahora = Date.now();
    const nuevo = !vistos.has(a.id);
    const v = vistos.get(a.id) ?? { nombre: "", direccion: "", tcp: 0, primero: ahora, t: 0, intento: 0, respuesta: 0 };
    v.nombre = corto(a.nombre);
    v.direccion = de.address;
    v.tcp = a.tcp;
    v.t = ahora;
    vistos.set(a.id, v);
    // respuesta directa: llega aunque el firewall del otro bloquee la difusión entrante
    if (!a.r && ahora - v.respuesta > 2000) {
      v.respuesta = ahora;
      anunciar(de);
    }
    // conecta primero el de id menor; el otro espera 3 s por si el primero no logra entrar
    const espera = id < a.id ? 0 : 3000;
    if (!enlaces.has(a.id) && ahora - v.primero >= espera && ahora - v.intento > 4000) {
      v.intento = ahora;
      conectar(de.address, a.tcp);
    }
    if (nuevo) cambio();
  }
  if (!opciones.sinAnuncio) {
    const s = createSocket({ type: "udp4", reuseAddr: true });
    udp = s;
    s.on("error", (e) => {
      registro(`sin anuncio en la WiFi (${e.message}): los notebooks se enlazan a mano, por IP`);
      udp = null;
      try {
        s.close();
      } catch {
        // ya estaba cerrado
      }
    });
    s.on("message", alAnuncio);
    s.bind(puerto, () => {
      try {
        s.setBroadcast(true);
      } catch {
        // sin difusión solo queda el enlace a mano
      }
      anunciar();
    });
  }

  const reloj = setInterval(() => {
    anunciar();
    const ahora = Date.now();
    const pulso = JSON.stringify({ t: "ping" }) + "\n";
    for (const l of todos) {
      if (ahora - l.t > 12_000) l.socket.destroy(); // mudo: el par se apagó o salió de la WiFi
      else if (l.id) escribir(l, pulso);
    }
    let fuera = false;
    for (const [par, v] of vistos) if (ahora - v.t > 10_000) fuera = vistos.delete(par) || fuera;
    if (fuera) cambio();
  }, 2000);

  return {
    id,
    nombre,
    puertoTcp,
    publicar(tipo, datos) {
      if (cerrado || enlaces.size === 0) return;
      const m: Mensaje = { t: "ev", o: id, on: nombre, n: ++secuencia, k: tipo, d: datos };
      if (tipo === "orden") m.i = randomBytes(6).toString("hex");
      difundir(m, null);
    },
    pares() {
      const p = new Map<string, Par>();
      for (const [par, v] of vistos) p.set(par, { id: par, nombre: v.nombre, direccion: v.direccion, enlazado: false });
      for (const [par, l] of enlaces) p.set(par, { id: par, nombre: l.nombre, direccion: l.direccion, enlazado: true });
      return [...p.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
    },
    enlazar(direccion, alFallar) {
      const m = /^\s*(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?\s*$/.exec(direccion);
      const p = m?.[2] ? Number(m[2]) : puerto;
      if (!m || !esPrivada(m[1]) || p < 1024 || p > 65535) return "Escribe la IP del otro notebook en esta WiFi, por ejemplo 192.168.1.20";
      if (intentando.has(`${m[1]}:${p}`)) return null;
      conectar(m[1], p, alFallar);
      return null;
    },
    cerrar() {
      cerrado = true;
      clearInterval(reloj);
      try {
        udp?.close();
      } catch {
        // ya estaba cerrado
      }
      udp = null;
      servidor.close();
      for (const l of todos) l.socket.destroy();
    },
  };
}
