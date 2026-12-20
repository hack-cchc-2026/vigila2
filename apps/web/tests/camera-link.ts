// Prueba del enlace entre notebooks (plugins/camera-link.ts) en un solo equipo, sin Vite ni navegador.
// Uso (Node 22.18 o superior, que lee TypeScript directo):  node apps/web/tests/camera-link.ts
// Arma A — B — C en línea (A y C no se conectan entre sí, como dos notebooks con el firewall cerrado)
// y comprueba que lo de A llega a C a través de B, sin repetidos, y que una orden llega una sola vez.
import { crearEnlace, esPrivada, type TipoEnlace } from "../plugins/camera-link.ts";

type Nombre = "A" | "B" | "C";
type Recibido = { tipo: TipoEnlace; datos: unknown; de: string };

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const hasta = async (cond: () => unknown, ms = 4000) => {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (cond()) return true;
    await espera(50);
  }
  return false;
};
let fallos = 0;
const comprobar = (ok: boolean, texto: string) => {
  console.log(`${ok ? "  ok  " : " FALLA"} ${texto}`);
  if (!ok) fallos++;
};

const recibido: Record<Nombre, Recibido[]> = { A: [], B: [], C: [] };
const nodo = (nombre: Nombre) => crearEnlace({ nombre, puerto: 0, sinAnuncio: true, alRecibir: (tipo, datos, origen) => recibido[nombre].push({ tipo, datos, de: origen.nombre }) });
const A = nodo("A"), B = nodo("B"), C = nodo("C");
await hasta(() => A.puertoTcp() && B.puertoTcp() && C.puertoTcp());

comprobar(esPrivada("10.67.21.5") && esPrivada("192.168.1.20") && esPrivada("172.20.0.3") && !esPrivada("8.8.8.8") && !esPrivada("172.32.0.1") && !esPrivada("hola"), "solo acepta direcciones de red privada");
comprobar(A.enlazar("8.8.8.8") !== null && A.enlazar("no es una ip") !== null, "rechaza enlazar con una dirección pública o mal escrita");

// A → B y C → B, y además B → A a la vez (enlace doble: debe quedar uno solo)
A.enlazar(`127.0.0.1:${B.puertoTcp()}`);
B.enlazar(`127.0.0.1:${A.puertoTcp()}`);
C.enlazar(`127.0.0.1:${B.puertoTcp()}`);
comprobar(await hasta(() => A.pares().filter((p) => p.enlazado).length === 1 && B.pares().filter((p) => p.enlazado).length === 2 && C.pares().filter((p) => p.enlazado).length === 1), "A — B — C enlazados (A:1, B:2, C:1)");
await espera(600); // deja que se cierre el enlace doble A/B
comprobar(A.pares().filter((p) => p.enlazado).length === 1 && B.pares().filter((p) => p.enlazado).length === 2, "el enlace doble entre A y B quedó en uno solo, y sigue vivo");

A.publicar("equipos", { lista: [{ id: "a1", nombre: "Android · a1", cam: "acA" }] });
A.publicar("cuadro", { cam: "acA", img: "data:image/jpeg;base64,AAAA" });
comprobar(await hasta(() => recibido.C.length === 2), "lo que publica A llega a C a través de B");
comprobar(recibido.B.length === 2 && recibido.C.every((m) => m.de === "A") && recibido.A.length === 0, "cada uno lo recibe una sola vez, con el nombre de A, y A no recibe lo suyo");

C.publicar("orden", { equipo: "a1", accion: "encender", cam: "acB" });
comprobar(await hasta(() => recibido.A.some((m) => m.tipo === "orden")), "una orden de C llega a A");
await espera(300);
comprobar(recibido.A.filter((m) => m.tipo === "orden").length === 1 && (recibido.A[0].datos as { cam?: string }).cam === "acB", "la orden llega una sola vez y completa");

// un notebook se apaga
C.cerrar();
comprobar(await hasta(() => B.pares().filter((p) => p.enlazado).length === 1), "al cerrarse C, B lo saca de la lista");

A.cerrar();
B.cerrar();
console.log(fallos ? `\n${fallos} comprobación(es) fallaron` : "\nTodo bien: 9 comprobaciones");
process.exit(fallos ? 1 : 0);
