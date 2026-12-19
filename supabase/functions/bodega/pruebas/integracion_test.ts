import { deepEqual, equal } from "node:assert/strict";
import { resolver } from "../aplicacion/resolver.ts";
import { demo } from "../infraestructura/demo.ts";
import { leerBodega } from "../infraestructura/repositorio.ts";

const base = { agente: "bodega" as const, casoId: "prueba" };

Deno.test("guía recibida: consulta las tres tablas mediante el cliente real en modo de lectura", async () => {
  const tablas = {
    ...demo,
    movimientos: [{
      id: "g",
      material: demo.inventario[0].material,
      zona_id: "acopio-a",
      origen: "guia",
      cantidad: 12,
      confirmado: true,
      evidencia: ["guia:1"],
      creado: "2027-12-15T12:00:00Z",
    }],
  };
  Deno.env.set("SUPABASE_URL", "https://supabase.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "simulada");
  const original = globalThis.fetch;
  const solicitudes: string[] = [];
  globalThis.fetch = (url, init) => {
    const req = new Request(url, init);
    const tabla = new URL(req.url).pathname.split("/").pop() as keyof typeof tablas;
    solicitudes.push(`${req.method} ${tabla}`);
    return Promise.resolve(Response.json(tablas[tabla], { headers: { "Content-Range": "0-0/1" } }));
  };
  try {
    const r = await resolver(
      { ...base, pedido: "guia_recibida", contexto: { movimientoId: "g" } },
      leerBodega,
    );
    deepEqual(solicitudes.sort(), ["GET inventario", "GET movimientos", "GET necesidades"]);
    equal(r.datos.faltan, 8);
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test("Claude elige una herramienta; su redacción no puede cambiar los números", async () => {
  Deno.env.set("ANTHROPIC_API_KEY", "simulada");
  const original = globalThis.fetch;
  let llamadas = 0;
  globalThis.fetch = () => {
    const herramienta = ++llamadas === 1;
    const content = herramienta
      ? [{
        type: "tool_use",
        id: "t1",
        name: "proyectar_faltantes",
        input: { actividad: "4.3.1", material: null },
      }]
      : [{ type: "text", text: "Faltan 9999." }];
    return Promise.resolve(Response.json({
      id: "msg_demo",
      type: "message",
      role: "assistant",
      model: "simulado",
      content,
      stop_reason: herramienta ? "tool_use" : "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  };
  try {
    const r = await resolver({
      ...base,
      pedido: "consulta",
      contexto: { pregunta: "¿Alcanza para el piso 3?" },
    }, () => Promise.resolve(demo));
    equal(llamadas, 2);
    equal(r.datos.faltan, 20);
    equal(r.resumen.includes("9999"), false);
    equal(r.requierePersona, false);
  } finally {
    globalThis.fetch = original;
  }
});
