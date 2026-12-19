// YOLOv8n (COCO, 80 clases) en el navegador con onnxruntime-web (WASM). Modelo: public/modelos/yolov8n.onnx.
// Privacidad: la clase "persona" nunca se cuenta ni se identifica; su recuadro se difumina en la imagen.
import * as ort from "onnxruntime-web/wasm";

ort.env.wasm.wasmPaths = "/ort/";
ort.env.wasm.numThreads = typeof crossOriginIsolated !== "undefined" && crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;

export const CLASES = [
  "persona", "bicicleta", "auto", "moto", "avión", "bus", "tren", "camión", "bote", "semáforo",
  "grifo", "señal pare", "parquímetro", "banca", "pájaro", "gato", "perro", "caballo", "oveja", "vaca",
  "elefante", "oso", "cebra", "jirafa", "mochila", "paraguas", "bolso", "corbata", "maleta", "frisbee",
  "esquís", "snowboard", "pelota", "volantín", "bate", "guante", "skate", "tabla surf", "raqueta", "botella",
  "copa", "taza", "tenedor", "cuchillo", "cuchara", "bol", "plátano", "manzana", "sándwich", "naranja",
  "brócoli", "zanahoria", "hot dog", "pizza", "dona", "torta", "silla", "sofá", "planta", "cama",
  "mesa", "baño", "tele", "notebook", "mouse", "control", "teclado", "celular", "microondas", "horno",
  "tostador", "lavaplatos", "refrigerador", "libro", "reloj", "florero", "tijeras", "peluche", "secador", "cepillo",
];
const PERSONA = 0;
const LADO = 640;

export interface Deteccion {
  clase: number;
  nombre: string;
  score: number;
  /** x, y, ancho, alto en píxeles de la imagen original */
  caja: [number, number, number, number];
}

let sesion: Promise<ort.InferenceSession> | null = null;
export function cargarModelo(): Promise<ort.InferenceSession> {
  sesion ??= ort.InferenceSession.create("/modelos/yolov8n.onnx", { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  return sesion;
}

const lienzo = document.createElement("canvas");
lienzo.width = lienzo.height = LADO;
const ctx = lienzo.getContext("2d", { willReadFrequently: true })!;

/** Letterbox a 640×640 y tensor CHW normalizado. */
function preparar(fuente: CanvasImageSource, w: number, h: number) {
  const escala = Math.min(LADO / w, LADO / h);
  const nw = Math.round(w * escala), nh = Math.round(h * escala);
  const dx = (LADO - nw) / 2, dy = (LADO - nh) / 2;
  ctx.fillStyle = "#727272";
  ctx.fillRect(0, 0, LADO, LADO);
  ctx.drawImage(fuente, dx, dy, nw, nh);
  const { data } = ctx.getImageData(0, 0, LADO, LADO);
  const n = LADO * LADO;
  const chw = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    chw[i] = data[i * 4] / 255;
    chw[n + i] = data[i * 4 + 1] / 255;
    chw[2 * n + i] = data[i * 4 + 2] / 255;
  }
  return { tensor: new ort.Tensor("float32", chw, [1, 3, LADO, LADO]), escala, dx, dy };
}

function iou(a: Deteccion["caja"], b: Deteccion["caja"]) {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a[2] * a[3] + b[2] * b[3] - inter || 1);
}

/** Detecta objetos en un cuadro. Salida del modelo: [1, 84, 8400] = 4 de caja (cx, cy, w, h) + 80 clases. */
export async function detectar(fuente: CanvasImageSource, w: number, h: number, umbral = 0.35): Promise<Deteccion[]> {
  const s = await cargarModelo();
  const { tensor, escala, dx, dy } = preparar(fuente, w, h);
  const salida = (await s.run({ [s.inputNames[0]]: tensor }))[s.outputNames[0]];
  const d = salida.data as Float32Array;
  const anclas = salida.dims[2];
  const candidatas: Deteccion[] = [];
  for (let i = 0; i < anclas; i++) {
    let mejor = 0, clase = -1;
    for (let c = 0; c < 80; c++) {
      const v = d[(4 + c) * anclas + i];
      if (v > mejor) { mejor = v; clase = c; }
    }
    if (mejor < umbral) continue;
    const cx = d[i], cy = d[anclas + i], bw = d[2 * anclas + i], bh = d[3 * anclas + i];
    const x = (cx - bw / 2 - dx) / escala, y = (cy - bh / 2 - dy) / escala;
    candidatas.push({ clase, nombre: CLASES[clase], score: mejor, caja: [x, y, bw / escala, bh / escala] });
  }
  candidatas.sort((a, b) => b.score - a.score);
  const finales: Deteccion[] = [];
  for (const c of candidatas) {
    if (finales.every((f) => f.clase !== c.clase || iou(f.caja, c.caja) < 0.45)) finales.push(c);
  }
  return finales;
}

/** Dibuja el cuadro con las detecciones: personas difuminadas, el resto con su caja y etiqueta. */
export function dibujar(destino: HTMLCanvasElement, fuente: CanvasImageSource, w: number, h: number, dets: Deteccion[]) {
  destino.width = w;
  destino.height = h;
  const g = destino.getContext("2d")!;
  g.drawImage(fuente, 0, 0, w, h);
  const grosor = Math.max(2, Math.round(w / 320));
  g.font = `600 ${Math.max(12, Math.round(w / 55))}px Segoe UI, sans-serif`;
  for (const det of dets) {
    const [x, y, bw, bh] = det.caja;
    if (det.clase === PERSONA) {
      g.save();
      g.beginPath();
      g.rect(x, y, bw, bh);
      g.clip();
      g.filter = `blur(${Math.max(12, Math.round(bw / 6))}px)`;
      g.drawImage(fuente, 0, 0, w, h);
      g.restore();
      g.fillStyle = "rgba(11,18,32,.55)";
      g.fillRect(x, y, bw, bh);
      continue;
    }
    g.strokeStyle = "#F2A623";
    g.lineWidth = grosor;
    g.strokeRect(x, y, bw, bh);
    const texto = `${det.nombre} ${Math.round(det.score * 100)}%`;
    const tw = g.measureText(texto).width + 10;
    const th = Math.max(18, Math.round(w / 40));
    g.fillStyle = "#F2A623";
    g.fillRect(x, Math.max(0, y - th), tw, th);
    g.fillStyle = "#0B1220";
    g.fillText(texto, x + 5, Math.max(th - 5, y - 5));
  }
}

/** Conteo por clase, sin personas. */
export function contar(dets: Deteccion[]) {
  const c = new Map<string, number>();
  for (const d of dets) if (d.clase !== PERSONA) c.set(d.nombre, (c.get(d.nombre) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]);
}
export const esPersona = (d: Deteccion) => d.clase === PERSONA;
