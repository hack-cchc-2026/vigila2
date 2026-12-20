// 2D site map: typical floor (from the DXF) + stockpiles, warehouse and crane, colored by status.
// Coordinates: site meters (origin at axis 1 / axis A, y pointing north). In the SVG, y_svg = -y.
import { CircleHelp } from "lucide-react";
import type { Status, Question, Zone } from "../../shared/site-data";
import { APARTMENTS } from "../../shared/site-data";

export const COLOR: Record<Status, string> = { green: "#16A34A", yellow: "#EAB308", red: "#DC2626" };

const pts = (p: [number, number][]) => p.map(([x, y]) => `${x},${-y}`).join(" ");
const center = (p: [number, number][]) => {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, -(Math.min(...ys) + Math.max(...ys)) / 2] as const;
};

// typical floor: in the generated SVG, axis 1 is at x=4.4 and axis A at y=24.1 (see scripts/dxf-to-svg.ts)
const FLOOR_PLAN = { href: "/drawings/site-a-typical-floor.svg", x: -4.4, y: -24.1, w: 50.3, h: 30 };

export function SiteMap({ zones, floor, questions }: { zones: Zone[]; floor: number; questions: Question[] }) {
  const floorZone = zones.find((z) => z.type === "floor" && z.floor === floor);
  const outdoorZones = zones.filter((z) => z.type !== "floor" && z.type !== "front");
  const fronts = zones.filter((z) => z.type === "front" && z.floor === floor);
  const withQuestion = new Set(questions.filter((p) => !p.answer).map((p) => p.zone_id));

  return (
    <svg className="site-map" viewBox="-5 -22.5 45 32" role="img" aria-label={`Mapa de la obra, piso ${floor}`}>
      <defs>
        <clipPath id="recorte-planta">
          <rect x={-4.4} y={-22.5} width={44} height={24} />
        </clipPath>
      </defs>

      {/* ground */}
      <rect x={-5} y={1.2} width={45} height={8.3} fill="#EFEDE6" />
      <text x={-4.6} y={2.4} className="muted-label">FAENA · SUR</text>

      {/* typical floor from the DXF */}
      <image href={FLOOR_PLAN.href} x={FLOOR_PLAN.x} y={FLOOR_PLAN.y} width={FLOOR_PLAN.w} height={FLOOR_PLAN.h} clipPath="url(#recorte-planta)" />

      {/* status of the selected floor over the whole building */}
      {floorZone && (
        <polygon points={pts(floorZone.polygon)} fill={COLOR[floorZone.status]} fillOpacity={0.16}
          stroke={COLOR[floorZone.status]} strokeWidth={0.25} className={withQuestion.has(floorZone.id) ? "heartbeat" : ""} />
      )}

      {/* fronts (apartments) with their own status, if the contract provides them */}
      {fronts.map((z) => (
        <polygon key={z.id} points={pts(z.polygon)} fill={COLOR[z.status]} fillOpacity={0.3} stroke={COLOR[z.status]} strokeWidth={0.12} />
      ))}
      {APARTMENTS.map((d) => {
        const [cx, cy] = center(d.polygon);
        return <text key={d.id} x={cx} y={cy + 0.4} className="apartment">{d.id.replace("X", String(floor))}</text>;
      })}

      {/* stockpiles, warehouse, crane */}
      {outdoorZones.map((z) => {
        const [cx, cy] = center(z.polygon);
        const question = withQuestion.has(z.id);
        return (
          <g key={z.id} className={question ? "heartbeat" : ""}>
            <polygon points={pts(z.polygon)} fill={COLOR[z.status]} fillOpacity={0.22} stroke={COLOR[z.status]} strokeWidth={0.18} />
            <text x={cx} y={z.type === "work" ? cy + 2.1 : cy - 0.2} className="zone-label-2d">{z.name.split(" · ")[0]}</text>
            {z.name.includes(" · ") && <text x={cx} y={cy + 0.9} className="zone-subtitle">{z.name.split(" · ")[1]}</text>}
            {question && <CircleHelp x={cx - 4.5} y={cy - 2.5} size={1.4} className="map-icon question" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Building section (from the DXF) with one traffic light per floor. Click a floor to see it on the map. */
export function BuildingSection({ zones, floor, select }: { zones: Zone[]; floor: number; select: (n: number) => void }) {
  // in the section SVG: walls at x 4–22, floor 1 slab at y=41.7, 2.55 m floor to floor
  const band = (n: number) => ({ x: 4.1, y: 41.7 - n * 2.55, width: 17.8, height: 2.55 });
  return (
    <svg className="section-view" viewBox="3 4.5 20 43.5" role="img" aria-label="Corte del edificio con estado por piso">
      <image href="/drawings/site-a-section.svg" x={0} y={0} width={38.4} height={50.4} />
      {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => {
        const z = zones.find((q) => q.type === "floor" && q.floor === n);
        const color = z ? COLOR[z.status] : "#A8A29E";
        return (
          <g key={n}>
          <rect {...band(n)} fill={color} fillOpacity={n === floor ? 0.55 : 0.2}
            stroke={n === floor ? "#1C1917" : "none"} strokeWidth={0.2} className="floor-shape" onClick={() => select(n)}>
            <title>{z?.name ?? `Piso ${n}`}</title>
          </rect>
          <text x={13} y={band(n).y + 1.75} className="floor-number" onClick={() => select(n)}>{n}</text>
          </g>
        );
      })}
    </svg>
  );
}
