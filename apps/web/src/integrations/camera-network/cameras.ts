// Red de cámaras en la misma WiFi: cada celular (?sender) o notebook (desde el mapa) elige su punto
// y manda cuadros ya analizados (YOLO corre en su equipo; las personas salen difuminadas antes de
// salir de él). El servidor de Vite (npm run camaras) los reenvía a quien mira el mapa, también en
// los otros notebooks de la WiFi. Sin ese servidor (build, Vercel) cada equipo solo ve su propia cámara.
import { useEffect, useState } from "react";
import type { ZonaId } from "../../demo/scenarios/libera";
import vocabulario from "./site-vocabulary.json";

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
  /** notebook por el que llega, si no es este */
  sede?: string;
}

/** Un celular o notebook con la cámara disponible (en espera o transmitiendo). */
export interface Equipo {
  id: string;
  nombre: string;
  /** punto que transmite, o null si está en espera */
  cam: CamaraId | null;
  /** ya dio permiso de cámara antes: se puede encender sin tocar el equipo */
  permiso: boolean;
  ip?: string;
  /** notebook al que está conectado, si no es este */
  sede?: string;
}

/** Otro notebook de la WiFi que corre npm run camaras. */
export interface Notebook {
  id: string;
  nombre: string;
  direccion: string;
  enlazado: boolean;
  equipos: number;
}

export interface EstadoRed {
  /** hay servidor de cámaras (npm run camaras / npm run dev) */
  disponible: boolean;
  /** el servidor está abierto a la WiFi (npm run camaras): entran celulares y se enlaza con otros notebooks */
  abierta: boolean;
  /** nombre de este notebook en la red */
  notebook: string;
  notebooks: Notebook[];
  /** direcciones del servidor en la red local, para conectar los celulares */
  direcciones: string[];
  cuadros: Partial<Record<CamaraId, Cuadro>>;
  equipos: Equipo[];
  /** respuesta al último enlace a mano */
  errorEnlace: string | null;
}

const hmr = import.meta.hot;
export const redDisponible = !!hmr;

const IMAGEN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
/** Quien mira en esta misma página: ve su propia cámara al instante, también sin servidor. */
const propios = new Set<(c: Cuadro) => void>();

/** Emisor: manda un cuadro al servidor y a quien mira en esta misma página. */
export function enviarCuadro(c: Cuadro) {
  hmr?.send("camara:cuadro", c);
  for (const fn of propios) fn({ ...c, ip: "este equipo" });
}

/** Emisor: avisa que está disponible y en qué estado (cada 3 s). */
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
/** Visor: enlaza este notebook con otro de la WiFi, por IP (cuando no se encuentran solos). */
export function enlazar(direccion: string) {
  hmr?.send("camara:enlazar", { direccion });
}

/** Visor: escucha todas las cámaras. Un punto sin cuadro en 6 s se considera sin señal. */
export function useRedCamaras(): EstadoRed & { vivo: (id: CamaraId) => boolean } {
  const [estado, setEstado] = useState<EstadoRed>({ disponible: redDisponible, abierta: false, notebook: "", notebooks: [], direcciones: [], cuadros: {}, equipos: [], errorEnlace: null });
  const [, tic] = useState(0);

  useEffect(() => {
    const alCuadro = (c: Cuadro) => {
      if (!c || typeof c.img !== "string" || !IMAGEN.test(c.img)) return; // solo imágenes incrustadas: nada de direcciones externas
      setEstado((e) => ({ ...e, cuadros: { ...e.cuadros, [c.cam]: { ...c, t: Date.now() } } }));
    };
    const alInfo = (i: Pick<EstadoRed, "abierta" | "notebook" | "notebooks" | "direcciones">) => setEstado((e) => ({ ...e, abierta: !!i.abierta, notebook: i.notebook ?? "", notebooks: i.notebooks ?? [], direcciones: i.direcciones ?? [] }));
    const alEquipos = (equipos: Equipo[]) => setEstado((e) => ({ ...e, equipos }));
    const alEnlace = (r: { error?: string | null }) => setEstado((e) => ({ ...e, errorEnlace: r.error ?? null }));
    propios.add(alCuadro);
    const reloj = setInterval(() => tic((n) => n + 1), 2000);
    if (hmr) {
      hmr.on("camara:cuadro", alCuadro);
      hmr.on("camara:info", alInfo);
      hmr.on("camara:equipos", alEquipos);
      hmr.on("camara:enlace", alEnlace);
      hmr.send("camara:mirar", {});
    }
    return () => {
      propios.delete(alCuadro);
      clearInterval(reloj);
      if (!hmr) return;
      hmr.off?.("camara:cuadro", alCuadro);
      hmr.off?.("camara:info", alInfo);
      hmr.off?.("camara:equipos", alEquipos);
      hmr.off?.("camara:enlace", alEnlace);
      hmr.send("camara:dejar", {});
    };
  }, []);

  return { ...estado, vivo: (id) => (estado.cuadros[id]?.t ?? 0) > Date.now() - 6000 };
}
