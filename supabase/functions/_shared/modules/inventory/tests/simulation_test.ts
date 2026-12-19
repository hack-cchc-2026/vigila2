import { deepEqual, equal, throws } from "node:assert/strict";
import { avanzar, nuevaSesion } from "../simulation/engine.ts";
import { crearSimulador } from "../simulation/server.ts";
import type { Accion } from "../simulation/state.ts";

const reloj = { tipo: "reloj" } as const;
async function detectar(reserva = 0) {
  const revision = await nuevaSesion(reserva);
  const descarga = await avanzar(revision, reloj);
  return avanzar(descarga, reloj);
}

Deno.test("la cámara no descuenta; la firma no recibe; las guías parciales no duplican pedidos", async () => {
  const salida = await detectar();
  equal(salida.estado.disponible, 60);
  equal(salida.estado.observada, 15);
  throws(() => avanzar(salida, reloj));
  const pedido = await avanzar(salida, { tipo: "confirmar", cantidad: 15 });
  equal(pedido.estado.borrador, 35);
  throws(() => avanzar(pedido, reloj));
  const firma = await avanzar(pedido, { tipo: "aprobar" });
  equal(firma.estado.disponible, 45);
  equal(firma.estado.porRecibir, 35);
  const parcial = await avanzar(firma, reloj);
  equal(parcial.estado.porRecibir, 23);
  equal(parcial.estado.borrador, null);
  const fin = await avanzar(parcial, reloj);
  deepEqual(fin.estado.historial.map((evento) => evento.faltan), [60, 20, 20, 35, 35, 23, 0]);
  equal(fin.estado.fase, "cubierta");
  equal(fin.estado.disponible, 80);
  equal(fin.estado.evidence.includes("guia:SIM-4"), true);
});

Deno.test("con reservas, corrección de conteo y otra guía el borrador se recalcula", async () => {
  const salida = await detectar(8);
  equal(salida.estado.disponible, 52);
  throws(() => avanzar(salida, { tipo: "confirmar", cantidad: 53 }));
  const pedido = await avanzar(salida, { tipo: "confirmar", cantidad: 4 });
  equal(pedido.estado.borrador, 32);
  const parcial = await avanzar(pedido, { tipo: "recibir", cantidad: 30 });
  equal(parcial.estado.borrador, 2);
  const firma = await avanzar(parcial, { tipo: "aprobar" });
  const fin = await avanzar(firma, reloj);
  deepEqual([fin.estado.stock, fin.estado.reservado, fin.estado.disponible], [88, 8, 80]);
  const cubierta = await avanzar(pedido, { tipo: "recibir", cantidad: 32 });
  equal(cubierta.estado.borrador, null);
  throws(() => avanzar(cubierta, { tipo: "aprobar" }));
});

Deno.test("descartar y rechazar no alteran el stock ni disparan un despacho", async () => {
  const pedido = await avanzar(await detectar(), { tipo: "descartar" });
  equal(pedido.estado.borrador, 20);
  const rechazo = await avanzar(pedido, { tipo: "rechazar" });
  equal(rechazo.estado.disponible, 60);
  equal(rechazo.estado.porRecibir, 0);
  throws(() => avanzar(rechazo, reloj));
  const inicio = await avanzar(rechazo, { tipo: "reiniciar" });
  equal(inicio.datos.movimientos.length, 0);
  equal(inicio.estado.fase, "lista");
});

Deno.test("servidor: una sola aplicación entre pestañas, pausa, validación y reinicio", async () => {
  const atender = await crearSimulador(60000);
  const url = "http://127.0.0.1:8787/inventory";
  const leer = async () => (await atender(new Request(url))).json();
  const enviar = async (version: string, accion: Accion) =>
    (await atender(
      new Request(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version, accion }),
      }),
    )).status;
  const inicio = await leer();
  equal(await enviar(inicio.version, { tipo: "iniciar", reserva: -1 }), 400);
  const iniciar = () => enviar(inicio.version, { tipo: "iniciar", reserva: 10 });
  deepEqual((await Promise.all([iniciar(), iniciar()])).sort(), [204, 409]);
  equal(await enviar((await leer()).version, { tipo: "pausar" }), 204);
  const pausa = await leer();
  equal(pausa.pausada, true);
  equal(pausa.disponible, 10);
  equal(await enviar(pausa.version, { tipo: "reanudar" }), 204);
  equal(await enviar((await leer()).version, { tipo: "reiniciar" }), 204);
  equal((await leer()).fase, "lista");
});
