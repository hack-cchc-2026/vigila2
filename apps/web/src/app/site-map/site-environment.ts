import * as THREE from "three";

/** Synthetic visual layer; local coordinates: x east, y elevation, z = -north. */
export interface DemoEnvironment {
  name: string;
  source: string;
  group: THREE.Group;
  anchors: { entrance: THREE.Vector3; warehouse: THREE.Vector3; stockpile: THREE.Vector3 };
  budget: { meshes: number; drawCalls: number; triangles: number };
  dispose: () => void;
}

export function createDemoEnvironment(): DemoEnvironment {
  const group = new THREE.Group();
  group.name = "Contexto ficticio · Mirador Los Aromos";
  group.userData = { fictional: true, source: "Contexto ficticio de geometría sintética local; no georreferenciado ni derivado de datos oficiales." };

  const materials = {
    border: new THREE.LineBasicMaterial({ color: "#d7ad62" }),
    road: new THREE.MeshBasicMaterial({ color: "#66696c" }),
    sidewalk: new THREE.MeshBasicMaterial({ color: "#a3a09a" }),
    plot: new THREE.MeshBasicMaterial({ color: "#75856b", transparent: true, opacity: 0.28, depthWrite: false }),
    warehouse: new THREE.MeshBasicMaterial({ color: "#bd8758" }),
    roof: new THREE.MeshBasicMaterial({ color: "#76583f" }),
    stockpile: new THREE.MeshBasicMaterial({ color: "#d1b979" }),
    tree: new THREE.MeshBasicMaterial({ color: "#718b6b" }),
    trunk: new THREE.MeshBasicMaterial({ color: "#80654d" }),
    marking: new THREE.MeshBasicMaterial({ color: "#f1c56d" }),
  };
  const geometry = new Set<THREE.BufferGeometry>();
  const add = (object: THREE.Object3D) => group.add(object);
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geometry.add(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
    add(mesh);
    return mesh;
  };
  const line = (name: string, coords: number[]) => {
    const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: coords.length / 3 }, (_, i) => new THREE.Vector3(coords[i * 3], coords[i * 3 + 1], coords[i * 3 + 2])));
    geometry.add(geo);
    const obj = new THREE.Line(geo, materials.border);
    obj.name = name;
    add(obj);
  };

  // Synthetic reference perimeter, open to the south for the gate; nothing covers the underground.
  line("Perímetro ficticio", [-18, .08, 25, -5, .08, 25]);
  line("Perímetro ficticio", [5, .08, 25, 52, .08, 25, 52, .08, -35, -18, .08, -35, -18, .08, 25]);
  box("Camino ficticio", -30, .01, 28, 90, .04, 8, materials.road);
  box("Acera ficticia", -30, .05, 25, 90, .05, 2, materials.sidewalk);
  box("Acceso ficticio", -2.5, .08, 22, 5, .06, 9, materials.marking);
  // Route from the gate to the yard, drawn with thin segments.
  box("Ruta ficticia", -.9, .07, 22, 1.8, .04, 4, materials.sidewalk);
  box("Ruta ficticia", -.9, .07, -20, 13, .04, 1.8, materials.sidewalk);
  box("Parcela ficticia", -16, .02, -32, 14, .04, 10, materials.plot);
  box("Parcela ficticia", 37, .02, -31, 12, .04, 12, materials.plot);
  box("Parcela ficticia", 39, .02, 13, 10, .04, 8, materials.plot);
  box("Bodega ficticia", 39, .06, -29, 8, 2.6, 5, materials.warehouse);
  box("Techo bodega ficticia", 38.7, 2.66, -29.3, 8.6, .22, 5.6, materials.roof);
  box("Acopio ficticio", 39, .07, -22, 6, .12, 5, materials.stockpile);
  // Four schematic trees, with geometry reused by type.
  const trunkGeometry = new THREE.CylinderGeometry(.18, .24, 1.6, 5);
  const crownGeometry = new THREE.IcosahedronGeometry(1);
  geometry.add(trunkGeometry);
  geometry.add(crownGeometry);
  for (const [x, z] of [[-12, -24], [47, -22], [45, 7], [-13, 12]]) {
    for (const [geo, material, height] of [[trunkGeometry, materials.trunk, .8], [crownGeometry, materials.tree, 1.8]] as const) {
      const tree = new THREE.Mesh(geo, material);
      tree.name = "Árbol esquemático ficticio";
      tree.position.set(x, height, z);
      tree.scale.setScalar(geo === crownGeometry ? 1 : .5);
      add(tree);
    }
  }

  let disposed = false;
  return {
    name: group.name,
    source: group.userData.source,
    group,
    anchors: { entrance: new THREE.Vector3(0, 0, 25), warehouse: new THREE.Vector3(43, 0, -26.5), stockpile: new THREE.Vector3(42, 0, -19.5) },
    budget: (() => {
      let meshes = 0, drawCalls = 0, triangles = 0;
      group.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh && !(obj as THREE.Line).isLine) return;
        drawCalls++;
        if ((obj as THREE.Mesh).isMesh) meshes++;
        const geo = (obj as THREE.Mesh).geometry;
        if (geo) triangles += (geo.index?.count ?? geo.attributes.position?.count ?? 0) / 3;
      });
      return { meshes, drawCalls, triangles };
    })(),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      geometry.forEach((geo) => geo.dispose());
      Object.values(materials).forEach((material) => material.dispose());
      group.clear();
    },
  };
}
