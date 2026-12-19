import { deepEqual, equal, match } from "node:assert/strict";
import { proyectar } from "../domain/shortages.ts";
import type { Movimiento } from "../domain/movements.ts";
import { demo } from "../infrastructure/demo.ts";

const guia: Movimiento = {
  id: "m1",
  origen: "guia",
  cantidad: 12,
  evidence: ["guia:G1"],
  material: demo.inventario[0].material,
  zone_id: "acopio-a",
  confirmado: true,
  confirmadoEn: "2027-12-15T12:05:00Z",
  creado: "2027-12-15T12:00:00Z",
};

Deno.test("una guía de 12 reduce el faltante de 20 a 8, incluso si se repite el evento", () => {
  const r = proyectar({ ...demo, movimientos: [guia, guia] }, {});
  equal(r.proyecciones[0].disponible, 112);
  equal(r.proyecciones[0].faltan, 8);
  deepEqual(r.evidence, ["inventario:acopio-a", "movimientos:m1", "guia:G1", "necesidades:4.3.1"]);
  equal(demo.inventario[0].stock, 130);
});

Deno.test("no cuenta promesas, salidas sospechosas, movimientos sin respaldo o ya consolidados", () => {
  const r = proyectar({
    ...demo,
    movimientos: [
      { ...guia, id: "p", origen: "manual" },
      { ...guia, id: "c", origen: "camara", cantidad: -30, confirmado: false, confirmadoEn: null },
      { ...guia, id: "s", evidence: [] },
      { ...guia, confirmadoEn: demo.inventario[0].actualizado },
    ],
  }, {});
  equal(r.proyecciones[0].faltan, 20);
});

Deno.test("usa la confirmación y no la creación para el corte del stock oficial", () => {
  const r = proyectar({
    ...demo,
    movimientos: [{
      ...guia,
      creado: "2027-12-15T07:00:00Z",
      confirmadoEn: "2027-12-15T12:05:00Z",
    }],
  }, {});
  equal(r.proyecciones[0].faltan, 8);
});

Deno.test("pide conciliación si una fila histórica no tiene fecha de confirmación", () => {
  const r = proyectar({ ...demo, movimientos: [{ ...guia, confirmadoEn: null }] }, {});
  equal(r.proyecciones.length, 0);
  match(r.preguntas[0], /históricos/);
});

Deno.test("dos movimientos distintos para la misma guía requieren conciliación", () => {
  const r = proyectar({ ...demo, movimientos: [guia, { ...guia, id: "m2" }] }, {});
  equal(r.proyecciones.length, 0);
  match(r.preguntas[0], /repetidos/);
});

Deno.test("distingue el acopio de origen del frente de destino y no mezcla unidades", () => {
  const fila = demo.inventario[0];
  const otra = { ...fila, id: "b", zone_id: "acopio-b", unidad: "kg" };
  const datos = { ...demo, inventario: [fila, otra] };
  match(proyectar(datos, {}).preguntas[0], /unidad/);
  const r = proyectar(datos, { acopioId: "acopio-a" });
  equal(r.proyecciones[0].destino, "piso-3");
  equal(r.proyecciones[0].faltan, 20);
});

Deno.test("las necesidades anteriores consumen el saldo incluso al filtrar la segunda actividad", () => {
  const n = demo.necesidades[0];
  const anterior = { ...n, id: "a", actividad: "4.3.0", cantidad: 40, fecha: "2027-12-14" };
  const datos = { ...demo, necesidades: [n, anterior] };
  const r = proyectar(datos, { actividad: "4.3.1" });
  equal(r.proyecciones[0].disponible, 60);
  equal(r.proyecciones[0].faltan, 60);
  const corte = proyectar(datos, { fecha: "2027-12-14" });
  equal(corte.proyecciones.length, 1);
  equal(corte.proyecciones[0].faltan, 0);
});
