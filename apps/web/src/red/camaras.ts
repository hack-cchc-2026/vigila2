// Red de cámaras en la misma WiFi: cada integrante abre ?emisor en su celular o notebook,
// elige su punto del mapa y manda cuadros ya analizados (YOLO corre en su equipo; las personas
// salen difuminadas antes de salir del teléfono). El servidor de Vite (npm run camaras) los
// reenvía a quien mira el mapa. Sin ese servidor (build, Vercel) la red queda apagada.
import { useEffect, useState } from "react";
import type { ZonaId } from "../libera/datos";
import vocabulario from "./vocabulario-obra.json";

export type CamaraId = "acA" | "acB" | "bod" | "p2" | "acc";

export interface PuntoCamara {
  id: CamaraId;
  zona: ZonaId;
  titulo: string;
  /** Qué se espera ver ahí (nombres del vocabulario de la obra). */
  espera: string[];
}

/** Los 5 puntos del mapa, uno por integrante. */
export const PUNTOS: PuntoCamara[] = [
  { id: "acA", zona: "acA", titulo: "Acopio A · cemento", espera: ["Saco de cemento", "Pallet", "Carretilla"] },
  { id: "acB", zona: "acB", titulo: "Acopio B · fierro", espera: ["Fierro A630S", "Moldaje", "Pallet"] },
  { id: "bod", zona: "bod", titulo: "Bodega · materiales", espera: ["Cerámica / porcelanato", "Tineta de pintura", "Lana mineral", "Caja", "Puerta", "Ventana PVC"] },
  { id: "p2", zona: "p2", titulo: "Piso 2 · tabiquería", espera: ["Plancha yeso-cartón", "Montante volcometal", "Lana mineral", "Escalera"] },
  { id: "acc", zona: "acc", titulo: "Acceso · camiones", espera: ["Camión", "Camión mixer"] },
];

/** Un material por nombre (el vocabulario repite nombres con varias frases para el modelo). */
export const MATERIALES = vocabulario.filter((v, i) => !("persona" in v && v.persona) && vocabulario.findIndex((w) => w.nombre === v.nombre) === i);
export const material = (nombre: string) => MATERIALES.find((m) => m.nombre === nombre);

/** Lo que manda una cámara cada vez que analiza un cuadro. */
export interface Cuadro {
  cam: CamaraId;
  /** JPEG ya anotado y con personas difuminadas */
  img: string;
  conteo: [string, number][];
  personas: number;
  ms: number;
  modelo: string;
  equipo: string;
  t: number;
  /** la pone el servidor */
  ip?: string;
}

/** Un celular o notebook con ?emisor abierto (en espera o transmitiendo). */
export interface Equipo {
  id: string;
  nombre: string;
  /** punto que transmite, o null si está en espera */
  cam: CamaraId | null;
  /** ya dio permiso de cámara antes: se puede encender sin tocar el teléfono */
  permiso: boolean;
  ip?: string;
}

export interface EstadoRed {
  /** hay servidor de cámaras (npm run camaras / npm run dev) */
  disponible: boolean;
  /** direcciones del servidor en la red local, para conectar los celulares */
  direcciones: string[];
  cuadros: Partial<Record<CamaraId, Cuadro>>;
  equipos: Equipo[];
}

const hmr = import.meta.hot;
export const redDisponible = !!hmr;

/** Emisor: manda un cuadro al servidor. */
export function enviarCuadro(c: Cuadro) {
  hmr?.send("camara:cuadro", c);
}

/** Emisor: avisa que está conectado y en qué estado (cada 3 s). */
export function saludar(e: Equipo) {
  hmr?.send("camara:hola", e);
}

/** Emisor: recibe órdenes del visor. */
export function alRecibirOrden(fn: (o: { accion: "encender" | "apagar"; cam?: CamaraId }) => void) {
  hmr?.on("camara:orden", fn);
  return () => hmr?.off?.("camara:orden", fn);
}

/** Visor: enciende la cámara de un equipo en un punto del mapa, o la apaga. */
export function encender(equipo: string, cam: CamaraId) {
  hmr?.send("camara:orden", { equipo, accion: "encender", cam });
}
export function apagar(equipo: string) {
  hmr?.send("camara:orden", { equipo, accion: "apagar" });
}

/** Visor: escucha todas las cámaras. Un punto sin cuadro en 6 s se considera sin señal. */
export function useRedCamaras(): EstadoRed & { vivo: (id: CamaraId) => boolean } {
  const [estado, setEstado] = useState<EstadoRed>({ disponible: redDisponible, direcciones: [], cuadros: {}, equipos: [] });
  const [, tic] = useState(0);

  useEffect(() => {
    if (!hmr) return;
    const alCuadro = (c: Cuadro) => setEstado((e) => ({ ...e, cuadros: { ...e.cuadros, [c.cam]: { ...c, t: Date.now() } } }));
    const alInfo = (i: { direcciones: string[] }) => setEstado((e) => ({ ...e, direcciones: i.direcciones }));
    const alEquipos = (equipos: Equipo[]) => setEstado((e) => ({ ...e, equipos }));
    hmr.on("camara:cuadro", alCuadro);
    hmr.on("camara:info", alInfo);
    hmr.on("camara:equipos", alEquipos);
    hmr.send("camara:mirar", {});
    const reloj = setInterval(() => tic((n) => n + 1), 2000);
    return () => {
      hmr.off?.("camara:cuadro", alCuadro);
      hmr.off?.("camara:info", alInfo);
      hmr.off?.("camara:equipos", alEquipos);
      hmr.send("camara:dejar", {});
      clearInterval(reloj);
    };
  }, []);

  return { ...estado, vivo: (id) => (estado.cuadros[id]?.t ?? 0) > Date.now() - 6000 };
}
