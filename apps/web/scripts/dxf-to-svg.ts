// DXF (meters) → SVG for the 2D site map.
// Usage: node apps/web/scripts/dxf-to-svg.ts <input.dxf> <output.svg> [--with-frame]
// No dependencies. Reads LINE, LWPOLYLINE, CIRCLE, ARC and TEXT; each layer becomes <g class="capa-...">.
// By default it drops the title block (A-MARCO) and the dimensions (layer 0) so the map is just the floor plan.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const includeFrame = args.includes("--with-frame") || args.includes("--con-marco"); // lang-ok: old flag still accepted
const [input, output] = args.filter((a) => !a.startsWith("--"));
const EXCLUDED = new Set<string>(includeFrame ? [] : ["A-MARCO", "0"]);
if (!input || !output) {
  console.error("Uso: node dxf-to-svg.ts <entrada.dxf> <salida.svg> [--with-frame]"); // lang-ok: message for the person
  process.exit(1);
}

type Entity = { type: string; layer: string; g: [number, string][] };
type Point = [number, number];
type Prim = { layer: string } & (
  | { t: "line"; x1: number; y1: number; x2: number; y2: number }
  | { t: "poly"; pts: Point[]; closed: boolean }
  | { t: "circle"; x: number; y: number; r: number }
  | { t: "arc"; x: number; y: number; r: number; a0: number; a1: number }
  | { t: "text"; x: number; y: number; h: number; s: string }
);

// --- read (code, value) pairs of the ENTITIES section ---
const lines = readFileSync(input, "utf8").split(/\r?\n/);
const pairs: [string, string][] = [];
for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([lines[i].trim(), lines[i + 1].trim()]);

const start = pairs.findIndex(([c, v], k) => c === "2" && v === "ENTITIES" && pairs[k - 1]?.[1] === "SECTION");
const entities: Entity[] = [];
let current: Entity | null = null;
for (let k = start + 1; k < pairs.length; k++) {
  const [c, v] = pairs[k];
  if (c === "0") {
    if (current && !EXCLUDED.has(current.layer)) entities.push(current);
    if (v === "ENDSEC") break;
    current = { type: v, layer: "0", g: [] };
  } else if (current) {
    if (c === "8") current.layer = v;
    current.g.push([Number(c), v]);
  }
}

const num = (e: Entity, c: number): number => Number(e.g.find(([k]) => k === c)?.[1] ?? 0);
const txt = (e: Entity, c: number): string => e.g.find(([k]) => k === c)?.[1] ?? "";

// --- convert to primitives in meters ---
const prims: Prim[] = [];
for (const e of entities) {
  const layer = e.layer;
  if (e.type === "LINE") {
    prims.push({ layer, t: "line", x1: num(e, 10), y1: num(e, 20), x2: num(e, 11), y2: num(e, 21) });
  } else if (e.type === "LWPOLYLINE") {
    const xs = e.g.filter(([k]) => k === 10).map(([, v]) => Number(v));
    const ys = e.g.filter(([k]) => k === 20).map(([, v]) => Number(v));
    const closed = (num(e, 70) & 1) === 1;
    prims.push({ layer, t: "poly", pts: xs.map((x, i): Point => [x, ys[i]]), closed });
  } else if (e.type === "CIRCLE") {
    prims.push({ layer, t: "circle", x: num(e, 10), y: num(e, 20), r: num(e, 40) });
  } else if (e.type === "ARC") {
    prims.push({ layer, t: "arc", x: num(e, 10), y: num(e, 20), r: num(e, 40), a0: num(e, 50), a1: num(e, 51) });
  } else if (e.type === "TEXT") {
    prims.push({ layer, t: "text", x: num(e, 10), y: num(e, 20), h: num(e, 40) || 0.3, s: txt(e, 1) });
  }
}

// --- bounds (for the viewBox) ---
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
// SVG has Y pointing down: Y_svg = maxY - y_dxf. So 1 SVG unit = 1 meter.
const X = (x: number) => +(x - minX).toFixed(3);
const Y = (y: number) => +(maxY - y).toFixed(3);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const byLayer = new Map<string, string[]>();
const add = (layer: string, s: string) => {
  const list = byLayer.get(layer) ?? [];
  list.push(s);
  byLayer.set(layer, list);
};

for (const p of prims) {
  if (p.t === "line") add(p.layer, `<line x1="${X(p.x1)}" y1="${Y(p.y1)}" x2="${X(p.x2)}" y2="${Y(p.y2)}"/>`);
  else if (p.t === "poly") {
    const d = p.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
    add(p.layer, p.closed ? `<polygon points="${d}"/>` : `<polyline points="${d}"/>`);
  } else if (p.t === "circle") add(p.layer, `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r}"/>`);
  else if (p.t === "arc") {
    // DXF: angles in degrees, counterclockwise. With Y flipped the sweep becomes clockwise (sweep=0).
    const rad = (a: number) => (a * Math.PI) / 180;
    const sx = p.x + p.r * Math.cos(rad(p.a0)), sy = p.y + p.r * Math.sin(rad(p.a0));
    const ex = p.x + p.r * Math.cos(rad(p.a1)), ey = p.y + p.r * Math.sin(rad(p.a1));
    const sweep = ((p.a1 - p.a0) % 360 + 360) % 360;
    add(p.layer, `<path d="M${X(sx)},${Y(sy)} A${p.r},${p.r} 0 ${sweep > 180 ? 1 : 0} 0 ${X(ex)},${Y(ey)}"/>`);
  } else if (p.t === "text") {
    add(p.layer, `<text x="${X(p.x)}" y="${Y(p.y)}" font-size="${p.h}">${esc(p.s)}</text>`);
  }
}

const width = +(maxX - minX).toFixed(3), height = +(maxY - minY).toFixed(3);
const slug = (c: string) => "capa-" + c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const style = `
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

const groups = [...byLayer].map(([c, els]) => `  <g class="${slug(c)}" data-capa="${esc(c)}">\n    ${els.join("\n    ")}\n  </g>`).join("\n");
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generado desde ${esc(input.split(/[\\/]/).pop() ?? input)} por apps/web/scripts/dxf-to-svg.ts. 1 unidad = 1 m. Origen DXF: (${minX.toFixed(2)}, ${minY.toFixed(2)}) -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" data-origen-x="${minX.toFixed(3)}" data-origen-y="${maxY.toFixed(3)}">
<style>${style}
</style>
${groups}
</svg>
`;
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, svg);
console.log(`OK ${output} · ${prims.length} elementos · ${width} × ${height} m · capas: ${[...byLayer.keys()].join(", ")}`);
