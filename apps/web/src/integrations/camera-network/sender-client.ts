// La cámara de ESTE equipo transmitiendo a un punto del mapa.
// Vive fuera de React: sigue encendida aunque se cierre la ventana de la cámara o se cambie de
// pestaña, y su miniatura queda en el mapa. Se apaga con apagarLocal() (o desde otro notebook).
// YOLO se carga recién al encender, para no pesar en el arranque de la app.
import { useSyncExternalStore } from "react";
import { alRecibirOrden, enviarCuadro, PUNTOS, redDisponible, saludar, type CamaraId } from "./cameras";

const ANCHO_ENVIO = 480; // px de la miniatura que viaja por la red
const INTERVALO = 900; // ms mínimos entre cuadros enviados

export interface CamaraLocal {
  /** punto del mapa elegido para esta cámara */
  cam: CamaraId | null;
  fase: "apagada" | "permiso" | "cargando" | "transmitiendo" | "error";
  mensaje: string;
  /** modelo genérico (más rápido) en vez del de materiales de la obra */
  rapido: boolean;
  modelo: "obra" | "coco" | null;
  ms: number;
  enviados: number;
  conteo: [string, number][];
  personas: number;
}

function tipoEquipo() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Equipo";
}
/** Id estable de este equipo (no identifica a la persona: es un número al azar guardado en el navegador). */
export function idEquipo() {
  let id = localStorage.getItem("vigila2-equipo");
  if (!id) localStorage.setItem("vigila2-equipo", (id = crypto.randomUUID().slice(0, 4)));
  return id;
}
export const NOMBRE = `${tipoEquipo()} · ${idEquipo()}`;
const yaDioPermiso = () => localStorage.getItem("vigila2-permiso") === "si";

let estado: CamaraLocal = { cam: null, fase: "apagada", mensaje: "", rapido: false, modelo: null, ms: 0, enviados: 0, conteo: [], personas: 0 };
const oyentes = new Set<() => void>();
const suscribir = (fn: () => void) => {
  oyentes.add(fn);
  return () => void oyentes.delete(fn);
};
const activa = (e: CamaraLocal) => e.fase === "permiso" || e.fase === "cargando" || e.fase === "transmitiendo";

function cambiar(parcial: Partial<CamaraLocal>) {
  const antes = estado;
  estado = { ...estado, ...parcial };
  for (const fn of oyentes) fn();
  if (antes.cam !== estado.cam || activa(antes) !== activa(estado)) hola(); // el mapa lo ve al tiro
}
export const useCamaraLocal = () => useSyncExternalStore(suscribir, () => estado);

// --- presencia en la red: este equipo aparece en «Equipos en la WiFi» y obedece al mapa ---
let anuncio: ReturnType<typeof setInterval> | null = null;
let sinOrdenes: (() => void) | null = null;
function hola() {
  if (anuncio) saludar({ id: idEquipo(), nombre: NOMBRE, cam: activa(estado) ? estado.cam : null, permiso: yaDioPermiso() });
}
/**
 * Desde ahora este equipo se ofrece como cámara: aparece en la lista y otro notebook puede
 * encenderla, moverla o apagarla. Lo llama la página ?sender al abrirse y el mapa la primera
 * vez que la persona enciende su cámara: nunca antes de que ella lo pida.
 */
export function anunciarse() {
  if (anuncio || !redDisponible) return;
  anuncio = setInterval(hola, 3000);
  hola();
  sinOrdenes = alRecibirOrden((o) => {
    if (o.accion === "apagar") apagarLocal();
    else if (PUNTOS.some((p) => p.id === o.cam)) void encenderLocal(o.cam!);
  });
}

// --- cámara y análisis ---
let turno = 0; // cada encendido tiene su número; un bucle viejo se detiene al cambiar
let flujo: MediaStream | null = null;
let bloqueo: { release: () => Promise<void> } | null = null;
let video: HTMLVideoElement | null = null;
/** El último cuadro anotado, a tamaño completo y con las personas difuminadas. */
export const lienzoLocal = document.createElement("canvas");
const chico = document.createElement("canvas");
/** El cuadro que se analiza: se tapa a las personas sobre esta misma foto, no sobre el video que siguió avanzando. */
const foto = document.createElement("canvas");

function elVideo() {
  if (!video) {
    video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    // dentro del documento y casi invisible: algunos navegadores no entregan cuadros de un video suelto u oculto
    video.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(video);
  }
  return video;
}
function soltar() {
  flujo?.getTracks().forEach((t) => t.stop());
  flujo = null;
  if (video) video.srcObject = null;
  bloqueo?.release().catch(() => {});
  bloqueo = null;
}

/** Enciende la cámara de este equipo en un punto del mapa. Si ya transmite, solo cambia de punto o de modelo. */
export async function encenderLocal(cam: CamaraId, rapido = estado.rapido): Promise<void> {
  anunciarse();
  if (activa(estado)) return cambiar({ cam, rapido });
  const yo = ++turno;
  cambiar({ cam, rapido, fase: "permiso", mensaje: "Pidiendo permiso para la cámara…", ms: 0, enviados: 0, conteo: [], personas: 0 });
  try {
    let f: MediaStream;
    try {
      f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
    } catch {
      if (yo === turno) cambiar({ fase: "error", mensaje: window.isSecureContext ? "No hay cámara o no diste permiso." : "La cámara necesita HTTPS: abre la dirección https:// que muestra el mapa." });
      return;
    }
    if (yo !== turno) return f.getTracks().forEach((t) => t.stop());
    localStorage.setItem("vigila2-permiso", "si");
    flujo = f;
    f.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (yo !== turno) return;
      turno++;
      soltar();
      cambiar({ fase: "error", mensaje: "La cámara se desconectó." });
    });
    const v = elVideo();
    v.srcObject = f;
    await v.play();
    if (yo !== turno) return;
    cambiar({ fase: "cargando", mensaje: "Cargando el modelo de materiales…" });
    const yolo = await import("../../modules/site-monitoring/cameras/yolo");
    const elegir = async (r: boolean) => (r ? yolo.COCO : await yolo.mejorModelo());
    let conRapido = estado.rapido;
    let m = await elegir(conRapido);
    await yolo.cargarModelo(m);
    if (yo !== turno) return;
    bloqueo = (await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof bloqueo> } }).wakeLock?.request("screen").catch(() => null)) ?? null;
    if (yo !== turno) return soltar();
    cambiar({ fase: "transmitiendo", mensaje: "Transmitiendo", modelo: m.id });
    let enviados = 0;
    while (yo === turno) {
      const inicio = performance.now();
      if (v.readyState >= 2 && v.videoWidth) {
        if (conRapido !== estado.rapido) {
          conRapido = estado.rapido;
          m = await elegir(conRapido);
          cambiar({ modelo: m.id });
        }
        const fw = v.videoWidth, fh = v.videoHeight;
        foto.width = fw;
        foto.height = fh;
        foto.getContext("2d")!.drawImage(v, 0, 0, fw, fh);
        const dets = await yolo.detectar(foto, fw, fh, m);
        const punto = estado.cam;
        if (yo !== turno || !punto) break;
        const ms = Math.round(performance.now() - inicio);
        yolo.dibujar(lienzoLocal, foto, fw, fh, dets);
        // la miniatura que viaja sale del lienzo ya anotado: nunca del video sin difuminar
        chico.width = ANCHO_ENVIO;
        chico.height = Math.round((fh * ANCHO_ENVIO) / fw);
        chico.getContext("2d")!.drawImage(lienzoLocal, 0, 0, chico.width, chico.height);
        const conteo = yolo.contar(dets);
        // las personas no se cuentan: solo se avisa que hay alguien en el cuadro (1) o no (0)
        const personas = dets.some(yolo.esPersona) ? 1 : 0;
        enviarCuadro({ cam: punto, img: chico.toDataURL("image/jpeg", 0.6), conteo, personas, ms, modelo: m.id, equipo: tipoEquipo(), t: Date.now() });
        cambiar({ ms, enviados: ++enviados, conteo, personas });
      }
      await new Promise((ok) => setTimeout(ok, Math.max(60, INTERVALO - (performance.now() - inicio))));
    }
  } catch (e) {
    if (yo !== turno) return;
    turno++;
    soltar();
    cambiar({ fase: "error", mensaje: `Error: ${e instanceof Error ? e.message : e}` });
  }
}

/** Apaga la cámara de este equipo (queda en espera en la lista). */
export function apagarLocal() {
  turno++;
  soltar();
  cambiar({ cam: null, fase: "apagada", mensaje: "", ms: 0, conteo: [], personas: 0 });
}

// al editar este archivo en desarrollo, la cámara no debe quedar encendida y huérfana
import.meta.hot?.dispose(() => {
  turno++;
  soltar();
  if (anuncio) clearInterval(anuncio);
  sinOrdenes?.();
  video?.remove();
});
