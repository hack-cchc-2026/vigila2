import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { crearEntornoFicticio } from "../src/modules/site-monitoring/map-3d/site-environment.ts";

test("crea una capa ficticia reusable en coordenadas este, elevación, -norte", () => {
  const entorno = crearEntornoFicticio();
  assert.equal(entorno.nombre, "Contexto ficticio · Mirador Los Aromos");
  assert.match(entorno.procedencia, /ficticio/i);
  assert.ok(entorno.grupo instanceof THREE.Group);
  assert.equal(entorno.grupo.userData.ficticio, true);
  assert.ok(entorno.anclas.acceso instanceof THREE.Vector3);
  assert.ok(entorno.anclas.bodega instanceof THREE.Vector3);
  assert.ok(entorno.anclas.acopio instanceof THREE.Vector3);
  assert.ok(entorno.anclas.acceso.z > 0, "entrada desde el sur: -norte positivo");
  assert.ok(entorno.anclas.acopio.z < 0, "patio al norte: -norte negativo");

  const cajas = new THREE.Box3().setFromObject(entorno.grupo);
  assert.ok(cajas.min.x <= -18 && cajas.max.x >= 52);
  assert.ok(cajas.min.z <= -35 && cajas.max.z >= 28);
  assert.ok(cajas.max.y < 8);
  assert.ok(entorno.presupuesto.mallas <= 40);
  assert.ok(entorno.presupuesto.llamadasDibujo <= 40);
  assert.ok(entorno.presupuesto.triangulos <= 1000);
  entorno.destruir();
});

test("deja libre la huella de torre y no agrega una losa de terreno opaca", () => {
  const { grupo, destruir } = crearEntornoFicticio();
  const obstaculos: THREE.Mesh[] = [];
  grupo.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const caja = new THREE.Box3().setFromObject(obj);
    const dentroTorre = caja.min.x < 34 && caja.max.x > 0 && caja.min.z < 0 && caja.max.z > -18;
    if (obj.name === "Ruta ficticia") assert.ok(caja.max.x <= 0 || caja.min.x >= 34 || caja.min.z >= 0 || caja.max.z <= -18, `Ruta solapa: ${caja.min.toArray()} - ${caja.max.toArray()}`);
    assert.equal(dentroTorre, false, `${obj.name || obj.type} invade la torre`);
    if (obj.geometry.type === "BoxGeometry") obstaculos.push(obj);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) if (mat.transparent) assert.ok(mat.opacity < 1);
  });
  assert.ok(obstaculos.length > 0);
  destruir();
});

test("destruir libera recursos y el host puede ocultar la capa completa", () => {
  const entorno = crearEntornoFicticio();
  entorno.grupo.visible = false;
  assert.equal(entorno.grupo.visible, false);
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiales = new Set<THREE.Material>();
  entorno.grupo.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;
    geometrias.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materiales.add(mat);
  });
  const liberadas: (THREE.BufferGeometry | THREE.Material)[] = [];
  for (const recurso of [...geometrias, ...materiales]) recurso.addEventListener("dispose", () => liberadas.push(recurso));
  entorno.destruir();
  assert.equal(new Set(liberadas).size, geometrias.size + materiales.size);
});
