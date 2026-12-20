// three.js scene of the Libera site: volumes, traffic lights, pins, flows and the agent bubble.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { SIGNAL_COLORS, STEPS, SITE, ZONES, center, type Step, type Zone3D, type ZoneId } from "../../demo/scenarios/libera";

const BRAND_HEX = "#362AEE"; // brand primary: agent, highlights and its paths
const AMBER = new THREE.Color(BRAND_HEX);
const NAVY = "#8F99BD";

function label(html: string, className: string): CSS2DObject {
  const el = document.createElement("div");
  el.className = className;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

interface RenderedZone {
  zone: Zone3D;
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  label: CSS2DObject;
}

export interface SiteScene {
  show: (step: Step, agents?: string[]) => void;
  /** Selects a zone (or none) and focuses it. */
  select: (id: ZoneId | null) => void;
  dispose: () => void;
}

export function createScene(
  container: HTMLElement,
  onSelectZone: (id: ZoneId) => void = () => {},
): SiteScene {
  // --- render: transparent WebGL (the PredictiveArc background shows through) + HTML label layer ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = "canvas-3d";
  container.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.domElement.className = "labels-3d";
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#EEEEF5", 120, 220);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 500);
  camera.position.set(38, 58, 78);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = 1.38;
  controls.minDistance = 25;
  controls.maxDistance = 160;
  controls.target.set(4, 3, 2);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener("start", () => (controls.autoRotate = false));

  scene.add(new THREE.HemisphereLight("#ffffff", "#C9C8DA", 1.1));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(-30, 70, 40);
  scene.add(sun);

  // --- ground ---
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(SITE.w, 0.4, SITE.d),
    new THREE.MeshStandardMaterial({ color: "#E4E3EF", transparent: true, opacity: 0.92, roughness: 1 }),
  );
  ground.position.y = -0.2;
  scene.add(ground);
  const fence: number[] = [];
  for (let x = 0; x <= SITE.w; x += 5) fence.push(x - SITE.w / 2, 0.01, -SITE.d / 2, x - SITE.w / 2, 0.01, SITE.d / 2);
  for (let z = 0; z <= SITE.d; z += 5) fence.push(-SITE.w / 2, 0.01, z - SITE.d / 2, SITE.w / 2, 0.01, z - SITE.d / 2);
  const fenceGeometry = new THREE.BufferGeometry();
  fenceGeometry.setAttribute("position", new THREE.Float32BufferAttribute(fence, 3));
  scene.add(new THREE.LineSegments(fenceGeometry, new THREE.LineBasicMaterial({ color: "#CFCDE0" })));
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(SITE.w, 0.4, SITE.d)),
    new THREE.LineBasicMaterial({ color: "#A9A6C6" }),
  );
  border.position.y = -0.2;
  scene.add(border);

  // --- volume of each zone ---
  const renderedZones = new Map<ZoneId, RenderedZone>();
  const pos = (z: Zone3D) => new THREE.Vector3(z.x + z.w / 2 - SITE.w / 2, z.y0, z.z + z.d / 2 - SITE.d / 2);

  const box = (w: number, h: number, d: number, color: string, opacity = 1) => {
    const mat = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity: opacity, roughness: 0.7, metalness: 0.1, emissive: AMBER, emissiveIntensity: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = h / 2;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: "#565B86" }));
    edges.position.y = h / 2;
    return { mesh, edges, mat };
  };

  // tower floor 1 (not a zone, it only adds height)
  {
    const t = ZONES.find((z) => z.id === "p2")!;
    const { mesh, edges } = box(t.w, 3, t.d, "#7D87A6", 0.85);
    const g = new THREE.Group();
    g.add(mesh, edges);
    g.position.copy(pos(t)).setY(0);
    scene.add(g);
  }

  for (const z of ZONES) {
    const g = new THREE.Group();
    g.position.copy(pos(z));
    const materials: THREE.MeshStandardMaterial[] = [];

    if (z.type === "tower") {
      const { mesh, edges, mat } = box(z.w, z.h, z.d, z.id === "p4" ? "#8C96B0" : NAVY, z.id === "p4" ? 1 : 0.55);
      g.add(mesh, edges);
      materials.push(mat);
      if (z.id === "p4") {
        // slab edge formwork
        const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(z.w, 1, z.d)), new THREE.LineBasicMaterial({ color: BRAND_HEX }));
        border.position.y = 0.5;
        g.add(border);
      }
    } else if (z.type === "scaffold") {
      const mat = new THREE.MeshStandardMaterial({ color: "#6B7394", wireframe: true, emissive: AMBER, emissiveIntensity: 0 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(z.w, z.h, z.d, 20, 6, 1), mat);
      m.position.y = z.h / 2;
      g.add(m);
      materials.push(mat);
    } else if (z.type === "container") {
      const { mesh, edges, mat } = box(z.w * 0.9, z.h, z.d * 0.8, "#8A94B8");
      g.add(mesh, edges);
      materials.push(mat);
    } else if (z.type === "stockpile") {
      const { mesh, edges, mat } = box(z.w, 0.08, z.d, "#C6C5DA");
      g.add(mesh, edges);
      materials.push(mat);
      g.userData.stack = new THREE.Group(); // bags or rebar, depending on the step
      g.add(g.userData.stack);
    } else if (z.type === "yard") {
      const { mesh, mat } = box(z.w, 0.06, z.d, "#E8D5AE", 0.9);
      g.add(mesh);
      materials.push(mat);
    } else if (z.type === "entrance") {
      const mat = new THREE.MeshStandardMaterial({ color: "#6B7394", emissive: AMBER, emissiveIntensity: 0 });
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, z.h, 0.3), mat);
        p.position.set(0, z.h / 2, (s * z.d) / 2.4);
        g.add(p);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, z.d * 0.85), new THREE.MeshStandardMaterial({ color: BRAND_HEX }));
      bar.position.y = 1.1;
      g.add(bar);
      materials.push(mat);
    }

    const et = label(`<b>${z.name}</b>${z.sub ? `<span>${z.sub}</span>` : ""}`, "zone-label");
    // in the tower each floor puts its label at a different point of the west face, so they do not overlap
    const towerZ: Record<string, number> = { p2: z.d / 2 - 2, p3: 0, p4: -z.d / 2 + 3 };
    if (z.type === "tower") et.position.set(-z.w / 2 - 2.5, z.h / 2, towerZ[z.id]);
    else if (z.type === "scaffold") et.position.set(0, z.h + 1, 0);
    else et.position.set(0, z.h + 0.8, 0);
    g.add(et);

    g.userData.zone = z.id;
    et.element.addEventListener("click", () => onSelectZone(z.id));
    scene.add(g);
    renderedZones.set(z.id, { zone: z, group: g, materials, label: et });
  }

  // --- dynamic layer (rebuilt on every step) ---
  let dynamic = new THREE.Group();
  scene.add(dynamic);
  let activeZones = new Set<ZoneId>();
  let travelers: { curve: THREE.QuadraticBezierCurve3; point: THREE.Mesh; phase: number }[] = [];
  const target = new THREE.Vector3().copy(controls.target);

  // --- the agent: a sphere that flies to the zone where it acts, with lines to the active zones ---
  const agent = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 20), new THREE.MeshBasicMaterial({ color: BRAND_HEX }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.8, 32, 20), new THREE.MeshBasicMaterial({ color: BRAND_HEX, transparent: true, opacity: 0.22, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: BRAND_HEX }));
  ring.rotation.x = Math.PI / 2.3;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.6, 1, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: BRAND_HEX, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
  );
  const etAgent = label("", "agent-label");
  etAgent.position.set(0, 2.9, 0);
  agent.add(core, halo, ring, etAgent);
  scene.add(agent, beam);
  const agentTarget = new THREE.Vector3(0, 12, 0);
  agent.position.copy(agentTarget);
  let links: { line: THREE.Line; to: THREE.Vector3 }[] = [];
  let selected: ZoneId | null = null;

  const clearLayer = (g: THREE.Object3D) => {
    g.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
  };

  const bags = (count: number, z: Zone3D, color: string, bars = false) => {
    const stack = renderedZones.get(z.id)!.group.userData.stack as THREE.Group;
    clearLayer(stack);
    stack.clear();
    const geo = bars ? new THREE.BoxGeometry(z.w * 0.8, 0.12, 0.12) : new THREE.BoxGeometry(0.9, 0.35, 0.6);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const perRow = bars ? 1 : 8;
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(geo, mat);
      if (bars) s.position.set(0, 0.15 + (i % 4) * 0.14, -z.d / 2 + 1.2 + Math.floor(i / 4) * 0.5);
      else {
        const row = Math.floor(i / perRow) % 5, layer = Math.floor(i / (perRow * 5));
        s.position.set(-z.w / 2 + 1.4 + (i % perRow) * 1.3, 0.25 + layer * 0.37, -z.d / 2 + 1.3 + row * 1.25);
      }
      stack.add(s);
    }
  };
  bags(24, ZONES.find((z) => z.id === "acB")!, "#7C8A99", true);

  function show(step: Step, activeAgents: string[] = []) {
    clearLayer(dynamic);
    scene.remove(dynamic);
    dynamic = new THREE.Group();
    scene.add(dynamic);
    travelers = [];
    activeZones = new Set(step.zones);

    for (const [id, v] of renderedZones) v.label.element.classList.toggle("is-active", activeZones.has(id));

    // cement bags in stockpile A: 1 block ≈ 2 bags
    bags(Math.round(step.stock / 2), ZONES.find((z) => z.id === "acA")!, "#B9A57F");

    // traffic light of each front (as in Libera): color of the zone pin, green if there is none
    for (const id of ["p4", "p3", "p2", "fach"] as ZoneId[]) {
      const z = renderedZones.get(id)!.zone;
      const pin = step.pins.find((p) => p[0] === id);
      const color = pin ? SIGNAL_COLORS[pin[3]] : SIGNAL_COLORS.g;
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshBasicMaterial({ color }));
      const [cx, cy, cz] = center(z);
      light.position.set(cx + z.w / 2 - 1, cy + 0.6, id === "fach" ? cz - 0.4 : cz - z.d / 2 + 1);
      light.userData.late = color === SIGNAL_COLORS.r || color === SIGNAL_COLORS.c;
      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }));
      light.add(halo);
      dynamic.add(light);
    }

    // constraint pins: a pole with a ball and its text
    step.pins.forEach(([id, shortLabel, description, s], i) => {
      const z = renderedZones.get(id)!.zone;
      const [cx, cy, cz] = center(z);
      const height = 3.5 + (i % 2) * 1.2;
      const base = new THREE.Vector3(cx - z.w / 4 + i * 1.5, cy, cz + (id === "fach" ? 0 : z.d / 4));
      const color = SIGNAL_COLORS[s];
      const pole = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([base, base.clone().setY(cy + height)]),
        new THREE.LineBasicMaterial({ color }),
      );
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color }));
      ball.position.copy(base).setY(cy + height);
      const et = label(`<i style="background:${color}"></i>${shortLabel}`, "pin-label");
      et.element.title = description;
      et.position.set(0, 0.9, 0);
      ball.add(et);
      dynamic.add(pole, ball);
    });

    // flows: arcs between zones with a travelling dot
    for (const [a, b, text, color] of step.flows ?? []) {
      const pa = new THREE.Vector3(...center(renderedZones.get(a)!.zone));
      const pb = new THREE.Vector3(...center(renderedZones.get(b)!.zone));
      const midpoint = pa.clone().lerp(pb, 0.5);
      midpoint.y = Math.max(pa.y, pb.y) + pa.distanceTo(pb) * 0.35 + 2;
      const curve = new THREE.QuadraticBezierCurve3(pa, midpoint, pb);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 60, 0.12, 8, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
      );
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color: "#362AEE" }));
      const et = label(text, "flow-label");
      et.element.style.borderColor = color;
      et.position.copy(curve.getPoint(0.5)).add(new THREE.Vector3(0, 1.2, 0));
      dynamic.add(tube, point, et);
      travelers.push({ curve, point, phase: Math.random() });
    }

    // markers: crews and trucks in their zone
    (step.markers ?? []).forEach(([id, text, color], i) => {
      const [cx, cy, cz] = center(renderedZones.get(id)!.zone);
      const et = label(text, "marker-label");
      et.element.style.background = color;
      et.position.set(cx + 3, cy + 0.6 + i * 0.1, cz + 2 + i * 1.5);
      dynamic.add(et);
    });

    // the agent bubble
    const [bid, bubbleText] = step.bubble;
    const [bx, by, bz] = center(renderedZones.get(bid)!.zone);
    const bubble = label(`<small>Libera</small>${bubbleText}`, "bubble-label");
    bubble.position.set(bx, by + 7, bz);
    dynamic.add(bubble);
    target.set(bx * 0.6, Math.min(by, 6), bz * 0.6);

    // the agent flies over the bubble zone and draws lines to the active zones
    agentTarget.set(bx + 9, by + 13, bz - 4);
    etAgent.element.innerHTML = `<b>Agent</b>${activeAgents.map((a) => `<span>${a}</span>`).join("")}`;
    links = step.zones.map((id) => {
      const to = new THREE.Vector3(...center(renderedZones.get(id)!.zone));
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([agentTarget.clone(), to]),
        new THREE.LineDashedMaterial({ color: BRAND_HEX, dashSize: 0.8, gapSize: 0.5, transparent: true, opacity: 0.75 }),
      );
      dynamic.add(line);
      return { line, to };
    });
  }

  // --- size and animation ---
  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    renderer.setSize(width, height, false);
    labels.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    // the right panel covers ~390 px: shift the view center to the left
    const offset = width > 900 ? 195 : 0;
    camera.setViewOffset(width, height, offset, 0, width, height);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const raycaster = new THREE.Raycaster();
  let down: { x: number; y: number } | null = null;
  const onPointerDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
  const onPointerUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    for (const hit of raycaster.intersectObjects([...renderedZones.values()].map((v) => v.group), true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.zone) o = o.parent;
      if (o) return onSelectZone(o.userData.zone as ZoneId);
    }
  };
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointerup", onPointerUp);

  function select(id: ZoneId | null) {
    selected = id;
    for (const [zid, v] of renderedZones) v.label.element.classList.toggle("selected", zid === id);
    if (id) {
      const [x, y, z] = center(renderedZones.get(id)!.zone);
      target.set(x * 0.8, Math.min(y, 6), z * 0.8);
      controls.autoRotate = false;
    }
  }

  const clock = new THREE.Clock();
  let raf = 0;
  const animate = () => {
    const t = clock.getElapsedTime();
    controls.target.lerp(target, 0.03);
    controls.update();
    const pulse = (Math.sin(t * 3) + 1) / 2;
    for (const [id, v] of renderedZones) for (const m of v.materials) m.emissiveIntensity = id === selected ? 0.55 : activeZones.has(id) ? 0.15 + pulse * 0.35 : 0;
    for (const v of travelers) v.point.position.copy(v.curve.getPoint((t * 0.35 + v.phase) % 1));
    dynamic.children.forEach((o) => {
      if (o.userData.late) o.scale.setScalar(1 + pulse * 0.35);
    });
    agent.position.lerp(agentTarget, 0.04);
    agent.position.y += Math.sin(t * 2) * 0.01;
    ring.rotation.z = t * 1.2;
    halo.scale.setScalar(1 + pulse * 0.25);
    beam.position.set(agent.position.x, agent.position.y / 2, agent.position.z);
    beam.scale.set(1, agent.position.y, 1);
    for (const e of links) {
      e.line.geometry.setFromPoints([agent.position.clone(), e.to]);
      e.line.computeLineDistances();
    }
    renderer.render(scene, camera);
    labels.render(scene, camera);
    raf = requestAnimationFrame(animate);
  };
  show(STEPS[0]);
  animate();

  return {
    show,
    select,
    dispose: () => {
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      clearLayer(scene);
      renderer.dispose();
      renderer.domElement.remove();
      labels.domElement.remove();
    },
  };
}
