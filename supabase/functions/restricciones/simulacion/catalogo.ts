// Simulación · catálogo ficticio: materiales por partida, textos de compromisos y avisos.
// Cantidades y proveedores inventados (Obra A es ficticia). Sin datos personales.
import type { Actividad, Programa } from "../gantt.ts";
import type { TipoRestriccion } from "../reglas.ts";
import type { Necesidad } from "../repositorio.ts";
import type { Azar } from "./azar.ts";

interface Receta {
  material: string;
  unidad: string;
  base: number;
}

const RECETAS: [RegExp, Receta[]][] = [
  [/^Obra gruesa/, [{ material: "fierro-a630-12mm", unidad: "kg", base: 3800 }, { material: "hormigon-g25", unidad: "m3", base: 160 }]],
  [/^Losa cubierta/, [{ material: "fierro-a630-12mm", unidad: "kg", base: 2500 }, { material: "hormigon-g25", unidad: "m3", base: 110 }]],
  [/^(Muros nivel|Losa cielo)/, [{ material: "fierro-a630-12mm", unidad: "kg", base: 5200 }, { material: "hormigon-g25", unidad: "m3", base: 210 }]],
  [/^Tabiquería/, [{ material: "plancha-yeso-carton-15mm", unidad: "un", base: 120 }, { material: "perfil-metalcon-60", unidad: "un", base: 380 }]],
  [/^Instalaciones embutidas/, [{ material: "tuberia-pvc-110", unidad: "m", base: 240 }, { material: "cable-thhn-12", unidad: "m", base: 900 }]],
  [/^Cielos/, [{ material: "pintura-latex", unidad: "gl", base: 85 }, { material: "plancha-yeso-carton-10mm", unidad: "un", base: 90 }]],
  [/^Ventanas/, [{ material: "ventana-aluminio", unidad: "un", base: 28 }, { material: "puerta-interior", unidad: "un", base: 22 }]],
  [/^Pisos/, [{ material: "ceramica-45x45", unidad: "m2", base: 310 }, { material: "adhesivo-ceramico", unidad: "saco", base: 120 }]],
  [/^Fachada/, [{ material: "pintura-elastomerica", unidad: "gl", base: 260 }]],
  [/^Montaje de ascensores/, [{ material: "kit-ascensor", unidad: "un", base: 2 }]],
  [/^Terminaciones subterráneos/, [{ material: "pintura-epoxica", unidad: "gl", base: 140 }]],
];

/** Cantidades exactas del seed (supabase/seed.sql): no se varían. */
const SEED: Record<string, number> = { "4.3.1:plancha-yeso-carton-15mm": 120, "3.17:fierro-a630-12mm": 3800 };

export const UNIDAD = new Map(RECETAS.flatMap(([, rs]) => rs.map((r) => [r.material, r.unidad] as const)));

export function zonaPiso(a: Actividad): string | null {
  const m = a.nombre.match(/piso (\d+)/i);
  return m ? `piso-${m[1]}` : null;
}

export const ZONAS = ["acopio-a", "acopio-b", "bodega", "grua", ...Array.from({ length: 14 }, (_, i) => `piso-${i + 1}`)];

export function generarNecesidades(p: Programa, azar: Azar): Necesidad[] {
  const out: Necesidad[] = [];
  for (const a of p.actividades) {
    const receta = RECETAS.find(([re]) => re.test(a.nombre))?.[1];
    if (!receta || !a.inicio || a.duracion === 0) continue;
    for (const r of receta) {
      out.push({
        actividad: a.edt,
        descripcion: a.nombre,
        material: r.material,
        cantidad: SEED[`${a.edt}:${r.material}`] ?? azar.variar(r.base, 0.1),
        fecha: a.inicio,
        zona_id: zonaPiso(a),
      });
    }
  }
  return out;
}

// ─── compromisos de la reunión semanal ───────────────────────────────────────

const PLANTILLAS: Record<TipoRestriccion, { texto: string[]; roles: string[]; evidencia: string }> = {
  material: {
    texto: ["Confirmar despacho de {mat} para {act}", "Orden de compra de {mat} aprobada para {act}", "Proveedor confirma fecha de entrega de {mat} ({act})"],
    roles: ["adquisiciones", "bodega", "proveedor"],
    evidencia: "oc",
  },
  informacion: {
    texto: ["Respuesta del proyectista a consulta sobre {act}", "Plano revisado y emitido para {act}", "Detalle constructivo aclarado para {act}"],
    roles: ["oficina técnica", "proyectista"],
    evidencia: "rdi",
  },
  actividad_previa: {
    texto: ["Entrega del frente anterior a {act}", "Recepción del subcontrato previo antes de {act}"],
    roles: ["jefe de terreno", "subcontrato"],
    evidencia: "foto",
  },
  equipo: {
    texto: ["Grúa torre reservada para {act}", "Montacargas operativo para {act}", "Andamio certificado disponible para {act}"],
    roles: ["jefe de terreno", "subcontrato"],
    evidencia: "certificado",
  },
  mano_de_obra: {
    texto: ["Cuadrilla del subcontrato confirmada para {act}", "Refuerzo de cuadrilla para {act}"],
    roles: ["capataz", "subcontrato"],
    evidencia: "dotacion",
  },
  permiso: {
    texto: ["Permiso municipal para {act}", "Autorización del mandante para {act}", "Corte de calle aprobado para despacho de {act}"],
    roles: ["jefe de obra", "mandante"],
    evidencia: "permiso",
  },
  espacio: {
    texto: ["Liberar acopio y frente para {act}", "Coordinar interferencia de subcontratos en {act}"],
    roles: ["jefe de terreno"],
    evidencia: "foto",
  },
  calidad: {
    texto: ["Protocolo de recepción firmado por ITO antes de {act}", "Ensayo de laboratorio aprobado para {act}"],
    roles: ["calidad", "ito"],
    evidencia: "protocolo",
  },
  seguridad: {
    texto: ["AST e inducción de trabajo en altura para {act}", "Barandas y líneas de vida instaladas para {act}"],
    roles: ["prevención"],
    evidencia: "ast",
  },
};

export function evidenciaDe(tipo: TipoRestriccion): string {
  return PLANTILLAS[tipo].evidencia;
}

export function compromiso(tipo: TipoRestriccion, a: Actividad, materiales: string[], n: number, azar: Azar) {
  const pl = PLANTILLAS[tipo];
  const act = `${a.edt} ${a.nombre}`;
  const texto = azar.elegir(pl.texto).replace("{act}", act).replace("{mat}", materiales.length ? azar.elegir(materiales) : "material");
  return {
    actividad: a.edt,
    tipo,
    descripcion: `[C-${String(n).padStart(4, "0")}] ${texto}`,
    responsable: azar.elegir(pl.roles),
  };
}

// ─── avisos de terreno ───────────────────────────────────────────────────────

const AVISOS: { que: string; tipo: TipoRestriccion; peligro: boolean; rol: string }[] = [
  { que: "Baranda perimetral suelta", tipo: "seguridad", peligro: true, rol: "prevención" },
  { que: "Llegó fierro de otro diámetro", tipo: "material", peligro: false, rol: "bodega" },
  { que: "Plancha de yeso-cartón mojada en acopio", tipo: "material", peligro: false, rol: "bodega" },
  { que: "Shaft con medida distinta al plano", tipo: "informacion", peligro: false, rol: "oficina técnica" },
  { que: "Montacargas detenido por falla", tipo: "equipo", peligro: false, rol: "jefe de terreno" },
  { que: "Fisura en muro recién descimbrado", tipo: "calidad", peligro: false, rol: "calidad" },
  { que: "Escombros bloquean el acceso al frente", tipo: "espacio", peligro: false, rol: "jefe de terreno" },
  { que: "Enchufe provisorio sin tapa", tipo: "seguridad", peligro: true, rol: "prevención" },
];

export function aviso(azar: Azar) {
  return azar.elegir(AVISOS);
}
