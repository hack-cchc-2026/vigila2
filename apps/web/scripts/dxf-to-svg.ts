// DXF (metros) → SVG para el mapa 2D del Vigía.
// Uso: node apps/web/scripts/dxf-to-svg.ts <entrada.dxf> <salida.svg> [--con-marco]
// Sin dependencias. Lee LINE, LWPOLYLINE, CIRCLE, ARC y TEXT; cada capa queda como <g class="capa-...">.
// Por defecto deja fuera el rótulo (A-MARCO) y las cotas (capa 0) para que el mapa sea solo la planta.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const conMarco = args.includes("--con-marco");
const [entrada, salida] = args.filter((a) => !a.startsWith("--"));
const FUERA = new Set<string>(conMarco ? [] : ["A-MARCO", "0"]);
if (!entrada || !salida) {
  console.error("Uso: node dxf-to-svg.ts <entrada.dxf> <salida.svg> [--con-marco]");
  process.exit(1);
}

type Entidad = { tipo: string; capa: string; g: [number, string][] };
type Punto = [number, number];
type Prim = { capa: string } & (
  | { t: "line"; x1: number; y1: number; x2: number; y2: number }
  | { t: "poly"; pts: Punto[]; cerrada: boolean }
  | { t: "circle"; x: number; y: number; r: number }
  | { t: "arc"; x: number; y: number; r: number; a0: number; a1: number }
  | { t: "text"; x: number; y: number; h: number; s: string }
);

// --- leer pares (código, valor) de la sección ENTITIES ---
const lineas = readFileSync(entrada, "utf8").split(/\r?\n/);
const pares: [string, string][] = [];
for (let i = 0; i + 1 < lineas.length; i += 2) pares.push([lineas[i].trim(), lineas[i + 1].trim()]);

const ini = pares.findIndex(([c, v], k) => c === "2" && v === "ENTITIES" && pares[k - 1]?.[1] === "SECTION");
const entidades: Entidad[] = [];
let actual: Entidad | null = null;
for (let k = ini + 1; k < pares.length; k++) {
  const [c, v] = pares[k];
  if (c === "0") {
    if (actual && !FUERA.has(actual.capa)) entidades.push(actual);
    if (v === "ENDSEC") break;
    actual = { tipo: v, capa: "0", g: [] };
  } else if (actual) {
    if (c === "8") actual.capa = v;
    actual.g.push([Number(c), v]);
  }
}

const num = (e: Entidad, c: number): number => Number(e.g.find(([k]) => k === c)?.[1] ?? 0);
const txt = (e: Entidad, c: number): string => e.g.find(([k]) => k === c)?.[1] ?? "";

// --- convertir a primitivas en metros ---
const prims: Prim[] = [];
for (const e of entidades) {
  const capa = e.capa;
  if (e.tipo === "LINE") {
    prims.push({ capa, t: "line", x1: num(e, 10), y1: num(e, 20), x2: num(e, 11), y2: num(e, 21) });
  } else if (e.tipo === "LWPOLYLINE") {
    const xs = e.g.filter(([k]) => k === 10).map(([, v]) => Number(v));
    const ys = e.g.filter(([k]) => k === 20).map(([, v]) => Number(v));
    const cerrada = (num(e, 70) & 1) === 1;
    prims.push({ capa, t: "poly", pts: xs.map((x, i): Punto => [x, ys[i]]), cerrada });
  } else if (e.tipo === "CIRCLE") {
    prims.push({ capa, t: "circle", x: num(e, 10), y: num(e, 20), r: num(e, 40) });
  } else if (e.tipo === "ARC") {
    prims.push({ capa, t: "arc", x: num(e, 10), y: num(e, 20), r: num(e, 40), a0: num(e, 50), a1: num(e, 51) });
  } else if (e.tipo === "TEXT") {
    prims.push({ capa, t: "text", x: num(e, 10), y: num(e, 20), h: num(e, 40) || 0.3, s: txt(e, 1) });
  }
}

// --- límites (para el viewBox) ---
const xs: number[] = [], ys: number[] = [];
for (const p of prims) {
  if (p.t === "line") xs.push(p.x1, p.x2), ys.push(p.y1, p.y2);
  else if (p.t === "poly") p.pts.forEach(([x, y]) => (xs.push(x), ys.push(y)));
  else if (p.t === "circle" || p.t === "arc") xs.push(p.x - p.r, p.x + p.r), ys.push(p.y - p.r, p.y + p.r);
  else if (p.t === "text") xs.push(p.x), ys.push(p.y);
}
const pad = 1;
const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad;
const minY = Math.min(...ys) - pad, maxY = Math.max(...ys) + pad;
// El SVG tiene Y hacia abajo: Y_svg = maxY - y_dxf. Así 1 unidad SVG = 1 metro.
const X = (x: number) => +(x - minX).toFixed(3);
const Y = (y: number) => +(maxY - y).toFixed(3);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const porCapa = new Map<string, string[]>();
const add = (capa: string, s: string) => {
  const lista = porCapa.get(capa) ?? [];
  lista.push(s);
  porCapa.set(capa, lista);
};

for (const p of prims) {
  if (p.t === "line") add(p.capa, `<line x1="${X(p.x1)}" y1="${Y(p.y1)}" x2="${X(p.x2)}" y2="${Y(p.y2)}"/>`);
  else if (p.t === "poly") {
    const d = p.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
    add(p.capa, p.cerrada ? `<polygon points="${d}"/>` : `<polyline points="${d}"/>`);
  } else if (p.t === "circle") add(p.capa, `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r}"/>`);
  else if (p.t === "arc") {
    // DXF: ángulos en grados, antihorario. Con Y invertida el barrido queda horario (sweep=0).
    const rad = (a: number) => (a * Math.PI) / 180;
    const sx = p.x + p.r * Math.cos(rad(p.a0)), sy = p.y + p.r * Math.sin(rad(p.a0));
    const ex = p.x + p.r * Math.cos(rad(p.a1)), ey = p.y + p.r * Math.sin(rad(p.a1));
    const barrido = ((p.a1 - p.a0) % 360 + 360) % 360;
    add(p.capa, `<path d="M${X(sx)},${Y(sy)} A${p.r},${p.r} 0 ${barrido > 180 ? 1 : 0} 0 ${X(ex)},${Y(ey)}"/>`);
  } else if (p.t === "text") {
    add(p.capa, `<text x="${X(p.x)}" y="${Y(p.y)}" font-size="${p.h}">${esc(p.s)}</text>`);
  }
}

const ancho = +(maxX - minX).toFixed(3), alto = +(maxY - minY).toFixed(3);
const slug = (c: string) => "capa-" + c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const estilo = `
  .capa-a-muro-ha{fill:#57534E;stroke:#1C1917;stroke-width:.04}
  .capa-a-tabique{fill:none;stroke:#78716C;stroke-width:.06}
  .capa-a-nucleo{fill:#E7E5E4;stroke:#44403C;stroke-width:.05}
  .capa-a-ejes{fill:none;stroke:#DC2626;stroke-width:.02;stroke-dasharray:.4 .2;opacity:.45}
  .capa-a-ventana{stroke:#0EA5E9;stroke-width:.04}
  .capa-a-puerta{fill:none;stroke:#A8A29E;stroke-width:.03}
  .capa-a-marco{fill:none;stroke:#D6D3D1;stroke-width:.03}
  .capa-0{display:none}
  text{fill:#44403C;stroke:none;font-family:Segoe UI,Arial,sans-serif}
  .capa-a-ejes text{fill:#DC2626}`;

const grupos = [...porCapa].map(([c, els]) => `  <g class="${slug(c)}" data-capa="${esc(c)}">\n    ${els.join("\n    ")}\n  </g>`).join("\n");
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generado desde ${esc(entrada.split(/[\\/]/).pop() ?? entrada)} por apps/web/scripts/dxf-to-svg.ts. 1 unidad = 1 m. Origen DXF: (${minX.toFixed(2)}, ${minY.toFixed(2)}) -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" data-origen-x="${minX.toFixed(3)}" data-origen-y="${maxY.toFixed(3)}">
<style>${estilo}
</style>
${grupos}
</svg>
`;
mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, svg);
console.log(`OK ${salida} · ${prims.length} elementos · ${ancho} × ${alto} m · capas: ${[...porCapa.keys()].join(", ")}`);
