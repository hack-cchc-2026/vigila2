import * as THREE from "three";
import { DEPTOS, EJES_Y } from "../../../shared/site-data";
import type { ModeloMirador } from "./model";

export type UbicacionMirador = { nivel: number; sector: string; posicion: THREE.Vector3; etiqueta: string };
export function ubicacionesMirador(): UbicacionMirador[] {
  const depto = DEPTOS.find((d) => d.id === "X01")!;
  const [a, b] = depto.poligono;
  return [1, 3].map((nivel) => ({ nivel, sector: "Sector X01 · eje C", posicion: new THREE.Vector3((a[0] + b[0]) / 2, nivel === 1 ? 0 : 5.10, -EJES_Y.C), etiqueta: `P${nivel} · Sector X01 · eje C` }));
}
export function prepararCorte(modelo: ModeloMirador, plano: THREE.Plane | null): void {
  modelo.raiz.traverse((obj) => { const m = obj as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => { mat.clippingPlanes = plano ? [plano] : null; mat.needsUpdate = true; }); });
}
export function planoCorte(eje: "horizontal" | "vertical", posicion: number): THREE.Plane {
  return new THREE.Plane(eje === "horizontal" ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(-1, 0, 0), posicion);
}
export function encuadrarEscena(camera: THREE.PerspectiveCamera, controls: { target: THREE.Vector3; update: () => void }, modelo: ModeloMirador): void {
  const caja = new THREE.Box3().setFromObject(modelo.raiz); caja.expandByPoint(new THREE.Vector3(-18, 0, -35)); caja.expandByPoint(new THREE.Vector3(52, 3, 33));
  const centro = caja.getCenter(new THREE.Vector3()), radio = caja.getBoundingSphere(new THREE.Sphere()).radius;
  controls.target.copy(centro); camera.position.copy(centro).add(new THREE.Vector3(radio * 1.15, radio * .85, radio * 1.45)); camera.near = .1; camera.far = radio * 8; camera.updateProjectionMatrix(); controls.update();
}
