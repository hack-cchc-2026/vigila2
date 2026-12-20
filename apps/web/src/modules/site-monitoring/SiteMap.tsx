// Mapa 2D de la faena: planta tipo (desde el DXF) + acopios, bodega y grúa, coloreados por estado.
// Coordenadas: metros de obra (origen eje 1 / eje A, y hacia el norte). En el SVG, y_svg = -y.
import { Camera, CircleHelp } from "lucide-react";
import type { Estado, Pregunta, Zona } from "../../shared/site-data";
import { DEPTOS } from "../../shared/site-data";

export const COLOR: Record<Estado, string> = { verde: "#16A34A", amarillo: "#EAB308", rojo: "#DC2626" };

const pts = (p: [number, number][]) => p.map(([x, y]) => `${x},${-y}`).join(" ");
const centro = (p: [number, number][]) => {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, -(Math.min(...ys) + Math.max(...ys)) / 2] as const;
};

// planta tipo: en el SVG generado, el eje 1 está en x=4.4 y el eje A en y=24.1 (ver scripts/dxf-to-svg.ts)
const PLANTA = { href: "/drawings/site-a-typical-floor.svg", x: -4.4, y: -24.1, w: 50.3, h: 30 };

export function Mapa({ zonas, piso, preguntas }: { zonas: Zona[]; piso: number; preguntas: Pregunta[] }) {
  const zonaPiso = zonas.find((z) => z.tipo === "piso" && z.piso === piso);
  const exteriores = zonas.filter((z) => z.tipo !== "piso" && z.tipo !== "frente");
  const frentes = zonas.filter((z) => z.tipo === "frente" && z.piso === piso);
  const conPregunta = new Set(preguntas.filter((p) => !p.respuesta).map((p) => p.zone_id));

  return (
    <svg className="mapa" viewBox="-5 -22.5 45 32" role="img" aria-label={`Mapa de la obra, piso ${piso}`}>
      <defs>
        <clipPath id="recorte-planta">
          <rect x={-4.4} y={-22.5} width={44} height={24} />
        </clipPath>
      </defs>

      {/* terreno */}
      <rect x={-5} y={1.2} width={45} height={8.3} fill="#EFEDE6" />
      <text x={-4.6} y={2.4} className="rotulo-suave">FAENA · SUR</text>

      {/* planta tipo desde el DXF */}
      <image href={PLANTA.href} x={PLANTA.x} y={PLANTA.y} width={PLANTA.w} height={PLANTA.h} clipPath="url(#recorte-planta)" />

      {/* estado del piso seleccionado sobre todo el edificio */}
      {zonaPiso && (
        <polygon points={pts(zonaPiso.poligono)} fill={COLOR[zonaPiso.estado]} fillOpacity={0.16}
          stroke={COLOR[zonaPiso.estado]} strokeWidth={0.25} className={conPregunta.has(zonaPiso.id) ? "latido" : ""} />
      )}

      {/* frentes (deptos) con estado propio, si el contrato los trae */}
      {frentes.map((z) => (
        <polygon key={z.id} points={pts(z.poligono)} fill={COLOR[z.estado]} fillOpacity={0.3} stroke={COLOR[z.estado]} strokeWidth={0.12} />
      ))}
      {DEPTOS.map((d) => {
        const [cx, cy] = centro(d.poligono);
        return <text key={d.id} x={cx} y={cy + 0.4} className="depto">{d.id.replace("X", String(piso))}</text>;
      })}

      {/* acopios, bodega, grúa */}
      {exteriores.map((z) => {
        const [cx, cy] = centro(z.poligono);
        const pregunta = conPregunta.has(z.id);
        return (
          <g key={z.id} className={pregunta ? "latido" : ""}>
            <polygon points={pts(z.poligono)} fill={COLOR[z.estado]} fillOpacity={0.22} stroke={COLOR[z.estado]} strokeWidth={0.18} />
            <text x={cx} y={z.tipo === "faena" ? cy + 2.1 : cy - 0.2} className="zona">{z.nombre.split(" · ")[0]}</text>
            {z.nombre.includes(" · ") && <text x={cx} y={cy + 0.9} className="zona-sub">{z.nombre.split(" · ")[1]}</text>}
            {z.tipo === "acopio" && <Camera x={cx + 2.6} y={cy - 2.5} className="icono" />}
            {pregunta && <CircleHelp x={cx - 4.5} y={cy - 2.5} className="icono pregunta" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Corte del edificio (desde el DXF) con un semáforo por piso. Clic en un piso para verlo en el mapa. */
export function Corte({ zonas, piso, elegir }: { zonas: Zona[]; piso: number; elegir: (n: number) => void }) {
  // en el SVG del corte: muros en x 4–22, losa del piso 1 en y=41.7, piso a piso 2,55 m
  const banda = (n: number) => ({ x: 4.1, y: 41.7 - n * 2.55, width: 17.8, height: 2.55 });
  return (
    <svg className="corte" viewBox="3 4.5 20 43.5" role="img" aria-label="Corte del edificio con estado por piso">
      <image href="/drawings/site-a-section.svg" x={0} y={0} width={38.4} height={50.4} />
      {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => {
        const z = zonas.find((q) => q.tipo === "piso" && q.piso === n);
        const color = z ? COLOR[z.estado] : "#A8A29E";
        return (
          <g key={n}>
          <rect {...banda(n)} fill={color} fillOpacity={n === piso ? 0.55 : 0.2}
            stroke={n === piso ? "#1C1917" : "none"} strokeWidth={0.2} className="piso" onClick={() => elegir(n)}>
            <title>{z?.nombre ?? `Piso ${n}`}</title>
          </rect>
          <text x={13} y={banda(n).y + 1.75} className="piso-n" onClick={() => elegir(n)}>{n}</text>
          </g>
        );
      })}
    </svg>
  );
}
