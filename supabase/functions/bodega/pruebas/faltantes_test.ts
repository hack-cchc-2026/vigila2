import { deepEqual, equal, match } from "node:assert/strict";
import { Resultado } from "../../_shared/contrato.ts";
import { resolver } from "../aplicacion/resolver.ts";
import { demo } from "../infraestructura/demo.ts";

const mision = {
  casoId: "demo-1",
  agente: "bodega" as const,
  pedido: "faltante_previsto",
  contexto: {},
};
const leer = () => Promise.resolve(demo);

Deno.test("contrato del orquestador: 130 − 30 disponibles para 120; faltan 20", async () => {
  const r = Resultado.parse({ ...mision, ...await resolver(mision, leer) });
  equal(r.datos.disponible, 100);
  equal(r.datos.faltan, 20);
  equal(r.requierePersona, false);
  deepEqual(r.evidencia, ["inventario:acopio-a", "necesidades:4.3.1"]);
});

Deno.test("solo el borrador con faltante pide firma; nunca compra", async () => {
  const pedido = { ...mision, pedido: "preparar_pedido" };
  const r = await resolver(pedido, leer);
  equal(r.requierePersona, true);
  deepEqual(r.datos.borradores, [{
    estado: "borrador",
    material: demo.necesidades[0].material,
    unidad: "un",
    cantidad: 20,
    actividad: "4.3.1",
    fecha: "2027-12-15",
  }]);
  const cubierto = await resolver(pedido, () =>
    Promise.resolve({
      ...demo,
      inventario: [{ ...demo.inventario[0], stock: 150 }],
    }));
  equal(cubierto.requierePersona, false);
  deepEqual(cubierto.datos.borradores, []);
});

Deno.test("al faltar cubicación se consulta a la OT, sin inventar ni proponer", async () => {
  const r = await resolver({ ...mision, pedido: "preparar_pedido" }, () =>
    Promise.resolve({
      ...demo,
      necesidades: [{ ...demo.necesidades[0], cantidad: null }],
    }));
  match(r.resumen, /Oficina técnica/);
  equal(r.datos.faltan, undefined);
  equal(r.requierePersona, false);
});

Deno.test("una foto o una cantidad en el evento no sustituye el movimiento confirmado", async () => {
  const contexto = { cantidad: 999, confirmado: true };
  const r = await resolver({ ...mision, pedido: "documento_escaneado", contexto }, leer);
  equal(r.datos.estado, "por_confirmar");
  equal(r.datos.disponible, undefined);
});

Deno.test("salida confirmada de 5 aumenta la brecha, sin usar la cantidad del mensaje", async () => {
  const contexto = { movimientoId: "vale", cantidad: 999 };
  const r = await resolver({ ...mision, pedido: "salida_confirmada", contexto }, () =>
    Promise.resolve({
      ...demo,
      movimientos: [{
        id: "vale",
        material: demo.inventario[0].material,
        zona_id: "acopio-a",
        cantidad: -5,
        confirmado: true,
        evidencia: ["vale:1"],
        origen: "vale",
        creado: "2027-12-15T12:00:00Z",
      }],
    }));
  equal(r.datos.disponible, 95);
  equal(r.datos.faltan, 25);
});

Deno.test("una falla de base no se reemplaza por cifras de demo ni expone el error", async () => {
  const r = await resolver(mision, () => Promise.reject(new Error("detalle privado")));
  equal(r.datos.estado, "sin_datos");
  equal(r.resumen.includes("privado"), false);
  equal(r.datos.faltan, undefined);
});
