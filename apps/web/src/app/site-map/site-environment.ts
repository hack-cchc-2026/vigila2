import * as THREE from "three";

/** Capa visual sintética; coordenadas locales: x este, y elevación, z = -norte. */
export interface EntornoFicticio {
  nombre: string;
  procedencia: string;
  grupo: THREE.Group;
  anclas: { acceso: THREE.Vector3; bodega: THREE.Vector3; acopio: THREE.Vector3 };
  presupuesto: { mallas: number; llamadasDibujo: number; triangulos: number };
  destruir: () => void;
}

export function crearEntornoFicticio(): EntornoFicticio {
  const grupo = new THREE.Group();
  grupo.name = "Contexto ficticio · Mirador Los Aromos";
  grupo.userData = { ficticio: true, procedencia: "Contexto ficticio de geometría sintética local; no georreferenciado ni derivado de datos oficiales." };

  const materiales = {
    borde: new THREE.LineBasicMaterial({ color: "#d7ad62" }),
    camino: new THREE.MeshBasicMaterial({ color: "#66696c" }),
    acera: new THREE.MeshBasicMaterial({ color: "#a3a09a" }),
    parcela: new THREE.MeshBasicMaterial({ color: "#75856b", transparent: true, opacity: 0.28, depthWrite: false }),
    bodega: new THREE.MeshBasicMaterial({ color: "#bd8758" }),
    techo: new THREE.MeshBasicMaterial({ color: "#76583f" }),
    acopio: new THREE.MeshBasicMaterial({ color: "#d1b979" }),
    arbol: new THREE.MeshBasicMaterial({ color: "#718b6b" }),
    tronco: new THREE.MeshBasicMaterial({ color: "#80654d" }),
    marca: new THREE.MeshBasicMaterial({ color: "#f1c56d" }),
  };
  const geometria = new Set<THREE.BufferGeometry>();
  const agregar = (objeto: THREE.Object3D) => grupo.add(objeto);
  const caja = (nombre: string, x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geometria.add(geo);
    const malla = new THREE.Mesh(geo, material);
    malla.name = nombre;
    malla.position.set(x + w / 2, y + h / 2, z + d / 2);
    agregar(malla);
    return malla;
  };
  const linea = (nombre: string, coords: number[]) => {
    const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: coords.length / 3 }, (_, i) => new THREE.Vector3(coords[i * 3], coords[i * 3 + 1], coords[i * 3 + 2])));
    geometria.add(geo);
    const obj = new THREE.Line(geo, materiales.borde);
    obj.name = nombre;
    agregar(obj);
  };

  // Perímetro de referencia sintético, con claro al sur para el portón; nada cubre el subsuelo.
  linea("Perímetro ficticio", [-18, .08, 25, -5, .08, 25]);
  linea("Perímetro ficticio", [5, .08, 25, 52, .08, 25, 52, .08, -35, -18, .08, -35, -18, .08, 25]);
  caja("Camino ficticio", -30, .01, 28, 90, .04, 8, materiales.camino);
  caja("Acera ficticia", -30, .05, 25, 90, .05, 2, materiales.acera);
  caja("Acceso ficticio", -2.5, .08, 22, 5, .06, 9, materiales.marca);
  // Ruta al patio desde el portón, trazada con segmentos de poco espesor.
  caja("Ruta ficticia", -.9, .07, 22, 1.8, .04, 4, materiales.acera);
  caja("Ruta ficticia", -.9, .07, -20, 13, .04, 1.8, materiales.acera);
  caja("Parcela ficticia", -16, .02, -32, 14, .04, 10, materiales.parcela);
  caja("Parcela ficticia", 37, .02, -31, 12, .04, 12, materiales.parcela);
  caja("Parcela ficticia", 39, .02, 13, 10, .04, 8, materiales.parcela);
  caja("Bodega ficticia", 39, .06, -29, 8, 2.6, 5, materiales.bodega);
  caja("Techo bodega ficticia", 38.7, 2.66, -29.3, 8.6, .22, 5.6, materiales.techo);
  caja("Acopio ficticio", 39, .07, -22, 6, .12, 5, materiales.acopio);
  // Cuatro árboles esquemáticos, con geometría reutilizada por tipo.
  const troncoGeo = new THREE.CylinderGeometry(.18, .24, 1.6, 5);
  const copaGeo = new THREE.IcosahedronGeometry(1);
  geometria.add(troncoGeo);
  geometria.add(copaGeo);
  for (const [x, z] of [[-12, -24], [47, -22], [45, 7], [-13, 12]]) {
    for (const [geo, material, alto] of [[troncoGeo, materiales.tronco, .8], [copaGeo, materiales.arbol, 1.8]] as const) {
      const arbol = new THREE.Mesh(geo, material);
      arbol.name = "Árbol esquemático ficticio";
      arbol.position.set(x, alto, z);
      arbol.scale.setScalar(geo === copaGeo ? 1 : .5);
      agregar(arbol);
    }
  }

  let destruido = false;
  return {
    nombre: grupo.name,
    procedencia: grupo.userData.procedencia,
    grupo,
    anclas: { acceso: new THREE.Vector3(0, 0, 25), bodega: new THREE.Vector3(43, 0, -26.5), acopio: new THREE.Vector3(42, 0, -19.5) },
    presupuesto: (() => {
      let mallas = 0, llamadasDibujo = 0, triangulos = 0;
      grupo.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh && !(obj as THREE.Line).isLine) return;
        llamadasDibujo++;
        if ((obj as THREE.Mesh).isMesh) mallas++;
        const geo = (obj as THREE.Mesh).geometry;
        if (geo) triangulos += (geo.index?.count ?? geo.attributes.position?.count ?? 0) / 3;
      });
      return { mallas, llamadasDibujo, triangulos };
    })(),
    destruir: () => {
      if (destruido) return;
      destruido = true;
      geometria.forEach((geo) => geo.dispose());
      Object.values(materiales).forEach((material) => material.dispose());
      grupo.clear();
    },
  };
}
