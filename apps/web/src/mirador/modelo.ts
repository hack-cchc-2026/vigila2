import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface Tarea { uid: number; etiqueta: string; inicio: string; fin: string; niveles: string[]; clases: string[] }
export interface Etapas { fuente: string; tipo: string; tareas: Tarea[] }
export interface ModeloMirador { raiz: THREE.Group; etapas: Etapas; destruir: () => void }
export const URL_MODELO = `${import.meta.env.BASE_URL}modelos/mirador-los-aromos/mirador-los-aromos.glb`;
export const URL_ETAPAS = `${import.meta.env.BASE_URL}modelos/mirador-los-aromos/etapas.json`;

export async function cargarModelo(fetcher: typeof fetch = fetch): Promise<ModeloMirador> {
  const [etapasResp, gltf] = await Promise.all([
    fetcher(URL_ETAPAS).then((r) => { if (!r.ok) throw new Error(`No se pudo cargar el plan (${r.status})`); return r.json() as Promise<Etapas>; }),
    new GLTFLoader().loadAsync(URL_MODELO),
  ]).catch((error: unknown) => { throw error instanceof Error ? error : new Error("No se pudo cargar el GLB"); });
  const materiales = new Set<THREE.Material>();
  const geometrias = new Set<THREE.BufferGeometry>();
  gltf.scene.traverse((obj) => {
    const malla = obj as THREE.Mesh;
    if (!malla.isMesh) return;
    geometrias.add(malla.geometry);
    const originales = Array.isArray(malla.material) ? malla.material : [malla.material];
    const extras = malla.userData as { nivel?: string; clase?: string };
    malla.userData.nivel = extras.nivel ?? "";
    malla.userData.clase = extras.clase ?? "";
    const copias = originales.map((material) => { const copia = material.clone(); copia.clippingPlanes = null; materiales.add(copia); return copia; });
    malla.material = Array.isArray(malla.material) ? copias : copias[0];
  });
  let disposed = false;
  return { raiz: gltf.scene, etapas: etapasResp, destruir: () => { if (disposed) return; disposed = true; geometrias.forEach((g) => g.dispose()); materiales.forEach((m) => m.dispose()); } };
}

export function mostrarPlanificado(raiz: THREE.Group, etapas: Etapas, fecha: string): void {
  const corte = new Date(`${fecha}T23:59:59`).getTime();
  const coincidencia = new Set<string>();
  for (const tarea of etapas.tareas) {
    // Aparece al cierre del día de fin planificado (inclusive); no es avance real.
    if (new Date(tarea.fin).getTime() > corte) continue;
    for (const nivel of tarea.niveles) for (const clase of tarea.clases) coincidencia.add(`${nivel}|${clase}`);
  }
  raiz.traverse((obj) => { const { nivel, clase } = obj.userData as { nivel?: string; clase?: string }; if (nivel && clase) obj.visible = coincidencia.has(`${nivel}|${clase}`); });
}
