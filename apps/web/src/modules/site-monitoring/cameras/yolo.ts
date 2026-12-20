// YOLO en el navegador con onnxruntime-web (WASM). Dos modelos:
//  - "obra": YOLO-World con el vocabulario de materiales del presupuesto de la Obra A
//            (public/models/site-detector.onnx + .json, se genera con scripts/export-site-detector.py)
//  - "coco": YOLOv8n genérico, 80 clases (public/models/yolov8n.onnx). Siempre está.
// Privacidad: la clase "persona" nunca se cuenta ni se identifica; su recuadro se difumina en la imagen.
import * as ort from "onnxruntime-web/wasm";

// En build se sirve desde public/ort (scripts/copy-ort.ts). En desarrollo Vite no deja importar
// archivos de public desde el código, así que se toma directo de node_modules.
ort.env.wasm.wasmPaths = import.meta.env.DEV ? "/node_modules/onnxruntime-web/dist/" : "/ort/";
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
const LADO = 640;

export interface Modelo {
  id: "coco" | "obra";
  nombre: string;
  url: string;
  clases: string[];
  /** índice de la clase persona (se difumina y no se cuenta) */
  persona: number;
  umbral: number;
}

export const COCO: Modelo = { id: "coco", nombre: "Genérico · YOLOv8n COCO", url: "/models/yolov8n.onnx", clases: CLASES, persona: 0, umbral: 0.35 };

let obra: Promise<Modelo | null> | null = null;
/** El modelo de materiales de la obra, si está generado en public/modelos. */
export function modeloObra(): Promise<Modelo | null> {
  obra ??= fetch("/models/site-detector.json")
    .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : null))
    .then((m: { clases: string[]; persona: number } | null) =>
      m ? { id: "obra" as const, nombre: "Materiales de la obra · YOLO-World", url: "/models/site-detector.onnx", clases: m.clases, persona: m.persona, umbral: 0.12 } : null,
    )
    .catch(() => null);
  return obra;
}
/** El mejor modelo disponible: el de la obra si existe, si no el genérico. */
export async function mejorModelo(): Promise<Modelo> {
  return (await modeloObra()) ?? COCO;
}

export interface Deteccion {
  clase: number;
  nombre: string;
  score: number;
  persona: boolean;
  /** x, y, ancho, alto en píxeles de la imagen original */
  caja: [number, number, number, number];
}

const sesiones = new Map<string, Promise<ort.InferenceSession>>();
export function cargarModelo(m: Modelo = COCO): Promise<ort.InferenceSession> {
  let s = sesiones.get(m.url);
  if (!s) {
    s = ort.InferenceSession.create(m.url, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    sesiones.set(m.url, s);
    // una carga fallida no queda pegada: el siguiente intento vuelve a bajar el modelo
    s.catch(() => sesiones.delete(m.url));
  }
  return s;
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

/** Detecta objetos en un cuadro. Salida: [1, 4 + clases, 8400] = caja (cx, cy, w, h) + puntaje por clase. */
export async function detectar(fuente: CanvasImageSource, w: number, h: number, m: Modelo = COCO, umbral = m.umbral): Promise<Deteccion[]> {
  const s = await cargarModelo(m);
  const { tensor, escala, dx, dy } = preparar(fuente, w, h);
  const salida = (await s.run({ [s.inputNames[0]]: tensor }))[s.outputNames[0]];
  const d = salida.data as Float32Array;
  const nc = salida.dims[1] - 4;
  const anclas = salida.dims[2];
  const candidatas: Deteccion[] = [];
  for (let i = 0; i < anclas; i++) {
    let mejor = 0, clase = -1;
    for (let c = 0; c < nc; c++) {
      const v = d[(4 + c) * anclas + i];
      if (v > mejor) { mejor = v; clase = c; }
    }
    if (mejor < umbral) continue;
    const cx = d[i], cy = d[anclas + i], bw = d[2 * anclas + i], bh = d[3 * anclas + i];
    const x = (cx - bw / 2 - dx) / escala, y = (cy - bh / 2 - dy) / escala;
    candidatas.push({ clase, nombre: m.clases[clase] ?? `clase ${clase}`, score: mejor, persona: clase === m.persona, caja: [x, y, bw / escala, bh / escala] });
  }
  candidatas.sort((a, b) => b.score - a.score);
  const finales: Deteccion[] = [];
  for (const c of candidatas) {
    // varias frases del vocabulario pueden dar el mismo material: se suprime por nombre
    if (finales.every((f) => f.nombre !== c.nombre || iou(f.caja, c.caja) < 0.45)) finales.push(c);
  }
  return finales;
}

const mosaico = document.createElement("canvas");

/** Dibuja el cuadro con las detecciones: personas difuminadas, el resto con su caja y etiqueta. */
export function dibujar(destino: HTMLCanvasElement, fuente: CanvasImageSource, w: number, h: number, dets: Deteccion[]) {
  destino.width = w;
  destino.height = h;
  const g = destino.getContext("2d")!;
  g.drawImage(fuente, 0, 0, w, h);
  const grosor = Math.max(2, Math.round(w / 320));
  g.font = `600 ${Math.max(12, Math.round(w / 55))}px "Raleway Variable", Raleway, sans-serif`;
  for (const det of dets) {
    const [x, y, bw, bh] = det.caja;
    if (det.persona) {
      // Mosaico propio (6 bloques de ancho): no usa ctx.filter, que Safari no aplica.
      const px = Math.max(0, Math.floor(x)), py = Math.max(0, Math.floor(y));
      const pw = Math.min(w - px, Math.ceil(bw)), ph = Math.min(h - py, Math.ceil(bh));
      if (pw < 1 || ph < 1) continue;
      mosaico.width = 6;
      mosaico.height = Math.max(1, Math.min(14, Math.round((6 * ph) / pw)));
      const gm = mosaico.getContext("2d")!;
      gm.imageSmoothingEnabled = true;
      gm.drawImage(destino, px, py, pw, ph, 0, 0, mosaico.width, mosaico.height);
      g.save();
      g.imageSmoothingEnabled = false;
      g.drawImage(mosaico, 0, 0, mosaico.width, mosaico.height, px, py, pw, ph);
      g.restore();
      g.fillStyle = "rgba(11,18,32,.45)";
      g.fillRect(px, py, pw, ph);
      continue;
    }
    g.strokeStyle = "#772BED";
    g.lineWidth = grosor;
    g.strokeRect(x, y, bw, bh);
    const texto = `${det.nombre} ${Math.round(det.score * 100)}%`;
    const tw = g.measureText(texto).width + 10;
    const th = Math.max(18, Math.round(w / 40));
    g.fillStyle = "#772BED";
    g.fillRect(x, Math.max(0, y - th), tw, th);
    g.fillStyle = "#FFFFFF";
    g.fillText(texto, x + 5, Math.max(th - 5, y - 5));
  }
}

/** Conteo por clase, sin personas. */
export function contar(dets: Deteccion[]): [string, number][] {
  const c = new Map<string, number>();
  for (const d of dets) if (!d.persona) c.set(d.nombre, (c.get(d.nombre) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]);
}
export const esPersona = (d: Deteccion) => d.persona;
