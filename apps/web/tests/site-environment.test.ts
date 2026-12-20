import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createDemoEnvironment } from "../src/app/site-map/site-environment.ts";

test("crea una capa ficticia reusable en coordenadas este, elevación, -norte", () => {
  const environment = createDemoEnvironment();
  assert.equal(environment.name, "Contexto ficticio · Mirador Los Aromos");
  assert.match(environment.source, /ficticio/i);
  assert.ok(environment.group instanceof THREE.Group);
  assert.equal(environment.group.userData.fictional, true);
  assert.ok(environment.anchors.entrance instanceof THREE.Vector3);
  assert.ok(environment.anchors.warehouse instanceof THREE.Vector3);
  assert.ok(environment.anchors.stockpile instanceof THREE.Vector3);
  assert.ok(environment.anchors.entrance.z > 0, "entrada desde el sur: -norte positivo");
  assert.ok(environment.anchors.stockpile.z < 0, "patio al norte: -norte negativo");

  const bounds = new THREE.Box3().setFromObject(environment.group);
  assert.ok(bounds.min.x <= -18 && bounds.max.x >= 52);
  assert.ok(bounds.min.z <= -35 && bounds.max.z >= 28);
  assert.ok(bounds.max.y < 8);
  assert.ok(environment.budget.meshes <= 40);
  assert.ok(environment.budget.drawCalls <= 40);
  assert.ok(environment.budget.triangles <= 1000);
  environment.dispose();
});

test("deja libre la huella de torre y no agrega una losa de terreno opaca", () => {
  const { group, dispose } = createDemoEnvironment();
  const obstacles: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const box = new THREE.Box3().setFromObject(obj);
    const insideTower = box.min.x < 34 && box.max.x > 0 && box.min.z < 0 && box.max.z > -18;
    if (obj.name === "Ruta ficticia") assert.ok(box.max.x <= 0 || box.min.x >= 34 || box.min.z >= 0 || box.max.z <= -18, `Ruta solapa: ${box.min.toArray()} - ${box.max.toArray()}`);
    assert.equal(insideTower, false, `${obj.name || obj.type} invade la torre`);
    if (obj.geometry.type === "BoxGeometry") obstacles.push(obj);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) if (mat.transparent) assert.ok(mat.opacity < 1);
  });
  assert.ok(obstacles.length > 0);
  dispose();
});

test("destruir libera recursos y el host puede ocultar la capa completa", () => {
  const environment = createDemoEnvironment();
  environment.group.visible = false;
  assert.equal(environment.group.visible, false);
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  environment.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) return;
    geometries.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat);
  });
  const released: (THREE.BufferGeometry | THREE.Material)[] = [];
  for (const resource of [...geometries, ...materials]) resource.addEventListener("dispose", () => released.push(resource));
  environment.dispose();
  assert.equal(new Set(released).size, geometries.size + materials.size);
});
