// Escena three.js de la faena de Libera: volúmenes, semáforos, pines, flujos y la burbuja del agente.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { COLOR_SEMAFORO, PASOS, SITIO, ZONAS, centro, type Paso, type Zona3D, type ZonaId } from "../../../demo/scenarios/libera";

const MARCA_HEX = "#362AEE"; // brand primary: agent, highlights and its paths
const AMBAR = new THREE.Color(MARCA_HEX);
const NAVY = "#8F99BD";

function etiqueta(html: string, clase: string): CSS2DObject {
  const el = document.createElement("div");
  el.className = clase;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

interface ZonaViva {
  zona: Zona3D;
  grupo: THREE.Group;
  materiales: THREE.MeshStandardMaterial[];
  etiqueta: CSS2DObject;
}

export interface Escena {
  mostrar: (paso: Paso, agentes?: string[]) => void;
  /** Marca una zona como elegida (o ninguna) y la enfoca. */
  elegir: (id: ZonaId | null) => void;
  /** Miniaturas en vivo de las cámaras de la red, sobre su punto del mapa. */
  camaras: (lista: MiniCamara[]) => void;
  destruir: () => void;
}

export interface MiniCamara {
  id: string;
  zona: ZonaId;
  titulo: string;
  img?: string;
  vivo: boolean;
  texto: string;
}

export function crearEscena(
  contenedor: HTMLElement,
  alElegirZona: (id: ZonaId) => void = () => {},
  alElegirCamara: (id: string) => void = () => {},
): Escena {
  // --- render: WebGL transparente (se ve el fondo PredictiveArc) + capa de etiquetas HTML ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = "lienzo-3d";
  contenedor.appendChild(renderer.domElement);

  const etiquetas = new CSS2DRenderer();
  etiquetas.domElement.className = "etiquetas-3d";
  contenedor.appendChild(etiquetas.domElement);

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog("#EEEEF5", 120, 220);
  const camara = new THREE.PerspectiveCamera(42, 1, 0.5, 500);
  camara.position.set(38, 58, 78);

  const controles = new OrbitControls(camara, renderer.domElement);
  controles.enableDamping = true;
  controles.maxPolarAngle = 1.38;
  controles.minDistance = 25;
  controles.maxDistance = 160;
  controles.target.set(4, 3, 2);
  controles.autoRotate = true;
  controles.autoRotateSpeed = 0.35;
  controles.addEventListener("start", () => (controles.autoRotate = false));

  escena.add(new THREE.HemisphereLight("#ffffff", "#C9C8DA", 1.1));
  const sol = new THREE.DirectionalLight("#ffffff", 1.6);
  sol.position.set(-30, 70, 40);
  escena.add(sol);

  // --- terreno ---
  const terreno = new THREE.Mesh(
    new THREE.BoxGeometry(SITIO.w, 0.4, SITIO.d),
    new THREE.MeshStandardMaterial({ color: "#E4E3EF", transparent: true, opacity: 0.92, roughness: 1 }),
  );
  terreno.position.y = -0.2;
  escena.add(terreno);
  const reja: number[] = [];
  for (let x = 0; x <= SITIO.w; x += 5) reja.push(x - SITIO.w / 2, 0.01, -SITIO.d / 2, x - SITIO.w / 2, 0.01, SITIO.d / 2);
  for (let z = 0; z <= SITIO.d; z += 5) reja.push(-SITIO.w / 2, 0.01, z - SITIO.d / 2, SITIO.w / 2, 0.01, z - SITIO.d / 2);
  const gReja = new THREE.BufferGeometry();
  gReja.setAttribute("position", new THREE.Float32BufferAttribute(reja, 3));
  escena.add(new THREE.LineSegments(gReja, new THREE.LineBasicMaterial({ color: "#CFCDE0" })));
  const borde = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(SITIO.w, 0.4, SITIO.d)),
    new THREE.LineBasicMaterial({ color: "#A9A6C6" }),
  );
  borde.position.y = -0.2;
  escena.add(borde);

  // --- volúmenes de cada zona ---
  const vivas = new Map<ZonaId, ZonaViva>();
  const pos = (z: Zona3D) => new THREE.Vector3(z.x + z.w / 2 - SITIO.w / 2, z.y0, z.z + z.d / 2 - SITIO.d / 2);

  const caja = (w: number, h: number, d: number, color: string, opacidad = 1) => {
    const mat = new THREE.MeshStandardMaterial({ color, transparent: opacidad < 1, opacity: opacidad, roughness: 0.7, metalness: 0.1, emissive: AMBAR, emissiveIntensity: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = h / 2;
    const aristas = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: "#565B86" }));
    aristas.position.y = h / 2;
    return { mesh, aristas, mat };
  };

  // piso 1 de la torre (no es zona, solo da altura)
  {
    const t = ZONAS.find((z) => z.id === "p2")!;
    const { mesh, aristas } = caja(t.w, 3, t.d, "#7D87A6", 0.85);
    const g = new THREE.Group();
    g.add(mesh, aristas);
    g.position.copy(pos(t)).setY(0);
    escena.add(g);
  }

  for (const z of ZONAS) {
    const g = new THREE.Group();
    g.position.copy(pos(z));
    const materiales: THREE.MeshStandardMaterial[] = [];

    if (z.tipo === "torre") {
      const { mesh, aristas, mat } = caja(z.w, z.h, z.d, z.id === "p4" ? "#8C96B0" : NAVY, z.id === "p4" ? 1 : 0.55);
      g.add(mesh, aristas);
      materiales.push(mat);
      if (z.id === "p4") {
        // moldaje perimetral de la losa
        const borde = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(z.w, 1, z.d)), new THREE.LineBasicMaterial({ color: MARCA_HEX }));
        borde.position.y = 0.5;
        g.add(borde);
      }
    } else if (z.tipo === "andamio") {
      const mat = new THREE.MeshStandardMaterial({ color: "#6B7394", wireframe: true, emissive: AMBAR, emissiveIntensity: 0 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(z.w, z.h, z.d, 20, 6, 1), mat);
      m.position.y = z.h / 2;
      g.add(m);
      materiales.push(mat);
    } else if (z.tipo === "contenedor") {
      const { mesh, aristas, mat } = caja(z.w * 0.9, z.h, z.d * 0.8, "#8A94B8");
      g.add(mesh, aristas);
      materiales.push(mat);
    } else if (z.tipo === "acopio") {
      const { mesh, aristas, mat } = caja(z.w, 0.08, z.d, "#C6C5DA");
      g.add(mesh, aristas);
      materiales.push(mat);
      g.userData.pila = new THREE.Group(); // sacos o barras, según el paso
      g.add(g.userData.pila);
    } else if (z.tipo === "camara") {
      const mat = new THREE.MeshStandardMaterial({ color: "#6B7394", emissive: AMBAR, emissiveIntensity: 0 });
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, z.h), mat);
      poste.position.y = z.h / 2;
      const cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), mat);
      cabeza.position.set(0, z.h, 0);
      // cono de visión hacia los acopios A y B (solo material, nunca personas)
      const cono = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, z.h, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: MARCA_HEX, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }),
      );
      cono.position.set(0, z.h / 2, 5);
      cono.rotation.x = -0.55;
      g.add(poste, cabeza, cono);
      materiales.push(mat);
    } else if (z.tipo === "patio") {
      const { mesh, mat } = caja(z.w, 0.06, z.d, "#E8D5AE", 0.9);
      g.add(mesh);
      materiales.push(mat);
    } else if (z.tipo === "acceso") {
      const mat = new THREE.MeshStandardMaterial({ color: "#6B7394", emissive: AMBAR, emissiveIntensity: 0 });
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, z.h, 0.3), mat);
        p.position.set(0, z.h / 2, (s * z.d) / 2.4);
        g.add(p);
      }
      const barra = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, z.d * 0.85), new THREE.MeshStandardMaterial({ color: MARCA_HEX }));
      barra.position.y = 1.1;
      g.add(barra);
      materiales.push(mat);
    }

    const et = etiqueta(`<b>${z.nombre}</b>${z.sub ? `<span>${z.sub}</span>` : ""}`, "etq-zona");
    // en la torre cada piso pone su etiqueta en otro punto de la cara oeste, para que no se encimen
    const zTorre: Record<string, number> = { p2: z.d / 2 - 2, p3: 0, p4: -z.d / 2 + 3 };
    if (z.tipo === "torre") et.position.set(-z.w / 2 - 2.5, z.h / 2, zTorre[z.id]);
    else if (z.tipo === "andamio") et.position.set(0, z.h + 1, 0);
    else et.position.set(0, z.h + 0.8, 0);
    g.add(et);

    g.userData.zona = z.id;
    et.element.addEventListener("click", () => alElegirZona(z.id));
    escena.add(g);
    vivas.set(z.id, { zona: z, grupo: g, materiales, etiqueta: et });
  }

  // --- capa dinámica (se rehace en cada paso) ---
  let dinamica = new THREE.Group();
  escena.add(dinamica);
  let activas = new Set<ZonaId>();
  let viajeros: { curva: THREE.QuadraticBezierCurve3; punto: THREE.Mesh; fase: number }[] = [];
  const objetivo = new THREE.Vector3().copy(controles.target);

  // --- el agente: una esfera que vuela a la zona donde actúa, con líneas a las zonas activas ---
  const agente = new THREE.Group();
  const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 20), new THREE.MeshBasicMaterial({ color: MARCA_HEX }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.8, 32, 20), new THREE.MeshBasicMaterial({ color: MARCA_HEX, transparent: true, opacity: 0.22, depthWrite: false }));
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: MARCA_HEX }));
  anillo.rotation.x = Math.PI / 2.3;
  const haz = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.6, 1, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: MARCA_HEX, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
  );
  const etAgent = etiqueta("", "etq-agente");
  etAgent.position.set(0, 2.9, 0);
  agente.add(nucleo, halo, anillo, etAgent);
  escena.add(agente, haz);
  const destinoAgent = new THREE.Vector3(0, 12, 0);
  agente.position.copy(destinoAgent);
  let enlaces: { linea: THREE.Line; hasta: THREE.Vector3 }[] = [];
  let elegida: ZonaId | null = null;

  const limpiar = (g: THREE.Object3D) => {
    g.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
  };

  const sacos = (cuantos: number, z: Zona3D, color: string, barras = false) => {
    const pila = vivas.get(z.id)!.grupo.userData.pila as THREE.Group;
    limpiar(pila);
    pila.clear();
    const geo = barras ? new THREE.BoxGeometry(z.w * 0.8, 0.12, 0.12) : new THREE.BoxGeometry(0.9, 0.35, 0.6);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const porFila = barras ? 1 : 8;
    for (let i = 0; i < cuantos; i++) {
      const s = new THREE.Mesh(geo, mat);
      if (barras) s.position.set(0, 0.15 + (i % 4) * 0.14, -z.d / 2 + 1.2 + Math.floor(i / 4) * 0.5);
      else {
        const fila = Math.floor(i / porFila) % 5, capa = Math.floor(i / (porFila * 5));
        s.position.set(-z.w / 2 + 1.4 + (i % porFila) * 1.3, 0.25 + capa * 0.37, -z.d / 2 + 1.3 + fila * 1.25);
      }
      pila.add(s);
    }
  };
  sacos(24, ZONAS.find((z) => z.id === "acB")!, "#7C8A99", true);

  function mostrar(paso: Paso, agentesActivos: string[] = []) {
    limpiar(dinamica);
    escena.remove(dinamica);
    dinamica = new THREE.Group();
    escena.add(dinamica);
    viajeros = [];
    activas = new Set(paso.zonas);

    for (const [id, v] of vivas) v.etiqueta.element.classList.toggle("activa", activas.has(id));

    // sacos de cemento en el acopio A: 1 bloque ≈ 2 sacos
    sacos(Math.round(paso.stock / 2), ZONAS.find((z) => z.id === "acA")!, "#B9A57F");

    // semáforo de cada frente (como en Libera): color del pin de esa zona, verde si no hay
    for (const id of ["p4", "p3", "p2", "fach"] as ZonaId[]) {
      const z = vivas.get(id)!.zona;
      const pin = paso.pines.find((p) => p[0] === id);
      const color = pin ? COLOR_SEMAFORO[pin[3]] : COLOR_SEMAFORO.g;
      const luz = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshBasicMaterial({ color }));
      const [cx, cy, cz] = centro(z);
      luz.position.set(cx + z.w / 2 - 1, cy + 0.6, id === "fach" ? cz - 0.4 : cz - z.d / 2 + 1);
      luz.userData.late = color === COLOR_SEMAFORO.r || color === COLOR_SEMAFORO.c;
      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }));
      luz.add(halo);
      dinamica.add(luz);
    }

    // pines de restricciones: un mástil con una bola y su texto
    paso.pines.forEach(([id, corto, largo, s], i) => {
      const z = vivas.get(id)!.zona;
      const [cx, cy, cz] = centro(z);
      const alto = 3.5 + (i % 2) * 1.2;
      const base = new THREE.Vector3(cx - z.w / 4 + i * 1.5, cy, cz + (id === "fach" ? 0 : z.d / 4));
      const color = COLOR_SEMAFORO[s];
      const mastil = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([base, base.clone().setY(cy + alto)]),
        new THREE.LineBasicMaterial({ color }),
      );
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color }));
      bola.position.copy(base).setY(cy + alto);
      const et = etiqueta(`<i style="background:${color}"></i>${corto}`, "etq-pin");
      et.element.title = largo;
      et.position.set(0, 0.9, 0);
      bola.add(et);
      dinamica.add(mastil, bola);
    });

    // flujos: arcos entre zonas con un punto que viaja
    for (const [a, b, texto, color] of paso.flujos ?? []) {
      const pa = new THREE.Vector3(...centro(vivas.get(a)!.zona));
      const pb = new THREE.Vector3(...centro(vivas.get(b)!.zona));
      const medio = pa.clone().lerp(pb, 0.5);
      medio.y = Math.max(pa.y, pb.y) + pa.distanceTo(pb) * 0.35 + 2;
      const curva = new THREE.QuadraticBezierCurve3(pa, medio, pb);
      const tubo = new THREE.Mesh(
        new THREE.TubeGeometry(curva, 60, 0.12, 8, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
      );
      const punto = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color: "#362AEE" }));
      const et = etiqueta(texto, "etq-flujo");
      et.element.style.borderColor = color;
      et.position.copy(curva.getPoint(0.5)).add(new THREE.Vector3(0, 1.2, 0));
      dinamica.add(tubo, punto, et);
      viajeros.push({ curva, punto, fase: Math.random() });
    }

    // fichas: cuadrillas y camiones en su zona
    (paso.fichas ?? []).forEach(([id, texto, color], i) => {
      const [cx, cy, cz] = centro(vivas.get(id)!.zona);
      const et = etiqueta(texto, "etq-ficha");
      et.element.style.background = color;
      et.position.set(cx + 3, cy + 0.6 + i * 0.1, cz + 2 + i * 1.5);
      dinamica.add(et);
    });

    // la burbuja del agente
    const [bid, btexto] = paso.burbuja;
    const [bx, by, bz] = centro(vivas.get(bid)!.zona);
    const burbuja = etiqueta(`<small>Libera</small>${btexto}`, "etq-burbuja");
    burbuja.position.set(bx, by + 7, bz);
    dinamica.add(burbuja);
    objetivo.set(bx * 0.6, Math.min(by, 6), bz * 0.6);

    // el agente vuela sobre la zona de la burbuja y tiende líneas a las zonas activas
    destinoAgent.set(bx + 9, by + 13, bz - 4);
    etAgent.element.innerHTML = `<b>Agent</b>${agentesActivos.map((a) => `<span>${a}</span>`).join("")}`;
    enlaces = paso.zonas.map((id) => {
      const hasta = new THREE.Vector3(...centro(vivas.get(id)!.zona));
      const linea = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([destinoAgent.clone(), hasta]),
        new THREE.LineDashedMaterial({ color: MARCA_HEX, dashSize: 0.8, gapSize: 0.5, transparent: true, opacity: 0.75 }),
      );
      dinamica.add(linea);
      return { linea, hasta };
    });
  }

  // --- tamaño y animación ---
  const ajustar = () => {
    const { width, height } = contenedor.getBoundingClientRect();
    renderer.setSize(width, height, false);
    etiquetas.setSize(width, height);
    camara.aspect = width / Math.max(1, height);
    // el panel de la derecha tapa ~390 px: corro el centro de la vista a la izquierda
    const corrimiento = width > 900 ? 195 : 0;
    camara.setViewOffset(width, height, corrimiento, 0, width, height);
    camara.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(ajustar);
  ro.observe(contenedor);
  ajustar();

  const rayo = new THREE.Raycaster();
  let abajo: { x: number; y: number } | null = null;
  const alBajar = (e: PointerEvent) => (abajo = { x: e.clientX, y: e.clientY });
  const alSoltar = (e: PointerEvent) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    rayo.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camara);
    for (const hit of rayo.intersectObjects([...vivas.values()].map((v) => v.grupo), true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.zona) o = o.parent;
      if (o) return alElegirZona(o.userData.zona as ZonaId);
    }
  };
  renderer.domElement.addEventListener("pointerdown", alBajar);
  renderer.domElement.addEventListener("pointerup", alSoltar);

  function elegir(id: ZonaId | null) {
    elegida = id;
    for (const [zid, v] of vivas) v.etiqueta.element.classList.toggle("elegida", zid === id);
    if (id) {
      const [x, y, z] = centro(vivas.get(id)!.zona);
      objetivo.set(x * 0.8, Math.min(y, 6), z * 0.8);
      controles.autoRotate = false;
    }
  }

  // --- miniaturas de cámaras (CSS2D): imagen en vivo sobre su punto del mapa ---
  const minis = new Map<string, { obj: CSS2DObject; img: HTMLElement; pie: HTMLElement }>();
  function camaras(lista: MiniCamara[]) {
    for (const c of lista) {
      let m = minis.get(c.id);
      if (!m) {
        const el = document.createElement("div");
        el.className = "etq-cam";
        el.innerHTML = `<div class="mini"></div><div class="pie"><span class="punto"></span><b></b></div>`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          alElegirCamara(c.id);
        });
        const obj = new CSS2DObject(el);
        const z = vivas.get(c.zona)?.zona;
        if (z) {
          const [x, y, zz] = centro(z);
          // a un costado de la zona, arriba, para no tapar su etiqueta
          if (z.tipo === "torre") obj.position.set(x - z.w / 2 - 9, y + 1, zz + 4);
          else obj.position.set(x, y + 9, zz - 2);
        }
        escena.add(obj);
        m = { obj, img: el.querySelector(".mini")!, pie: el.querySelector(".pie b")! };
        minis.set(c.id, m);
      }
      m.obj.element.classList.toggle("vivo", c.vivo);
      m.obj.element.title = c.texto;
      m.img.style.backgroundImage = c.img ? `url(${c.img})` : "";
      m.img.textContent = c.img ? "" : "sin señal";
      m.pie.textContent = c.titulo;
    }
  }

  const reloj = new THREE.Clock();
  let raf = 0;
  const animar = () => {
    const t = reloj.getElapsedTime();
    controles.target.lerp(objetivo, 0.03);
    controles.update();
    const pulso = (Math.sin(t * 3) + 1) / 2;
    for (const [id, v] of vivas) for (const m of v.materiales) m.emissiveIntensity = id === elegida ? 0.55 : activas.has(id) ? 0.15 + pulso * 0.35 : 0;
    for (const v of viajeros) v.punto.position.copy(v.curva.getPoint((t * 0.35 + v.fase) % 1));
    dinamica.children.forEach((o) => {
      if (o.userData.late) o.scale.setScalar(1 + pulso * 0.35);
    });
    agente.position.lerp(destinoAgent, 0.04);
    agente.position.y += Math.sin(t * 2) * 0.01;
    anillo.rotation.z = t * 1.2;
    halo.scale.setScalar(1 + pulso * 0.25);
    haz.position.set(agente.position.x, agente.position.y / 2, agente.position.z);
    haz.scale.set(1, agente.position.y, 1);
    for (const e of enlaces) {
      e.linea.geometry.setFromPoints([agente.position.clone(), e.hasta]);
      e.linea.computeLineDistances();
    }
    renderer.render(escena, camara);
    etiquetas.render(escena, camara);
    raf = requestAnimationFrame(animar);
  };
  mostrar(PASOS[0]);
  animar();

  return {
    mostrar,
    elegir,
    camaras,
    destruir: () => {
      renderer.domElement.removeEventListener("pointerdown", alBajar);
      renderer.domElement.removeEventListener("pointerup", alSoltar);
      cancelAnimationFrame(raf);
      ro.disconnect();
      controles.dispose();
      limpiar(escena);
      renderer.dispose();
      renderer.domElement.remove();
      etiquetas.domElement.remove();
    },
  };
}
