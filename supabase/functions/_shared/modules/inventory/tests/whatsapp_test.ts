import { deepEqual, equal, match, ok } from "node:assert/strict";
import type { Accion, EstadoSimulado } from "../simulation/state.ts";
import { crearServicios } from "../simulation/server.ts";
import { referenciaDe } from "../simulation/whatsapp.ts";

// Ejecuta la misma entrada de Matías, sin abrir puertos ni contactar a Kapso.
type Atender = (req: Request) => Promise<Response>;
async function cargarWhatsApp() {
  const original = Deno.serve;
  let atender!: Atender;
  try {
    Reflect.set(Deno, "serve", (handler: Atender) => { atender = handler; });
    const mod = await import("../../../integrations/whatsapp/handler.ts");
    mod.serveWhatsApp();
    return atender;
  } finally {
    Deno.serve = original;
  }
}

Deno.test("Bodega ↔ agente WhatsApp con Kapso simulado", async (t) => {
  const whatsapp = await cargarWhatsApp();
  const token = crypto.randomUUID();
  const url = new URL("https://agente.invalid/functions/v1/whatsapp");
  const retorno = "https://simulador.invalid/inventory/whatsapp";
  const capataz = "1".repeat(10);
  const entorno = {
    INVENTORY_FOREMAN: capataz, INVENTORY_LINK_TOKEN: token, INVENTORY_REPLY_URL: retorno,
    KAPSO_WEBHOOK_SECRET: crypto.randomUUID(), KAPSO_API_KEY: "prueba", KAPSO_PHONE_NUMBER_ID: "prueba",
    SUPABASE_URL: "",
  };
  const originales = new Map<string, string | undefined>();
  for (const [clave, valor] of Object.entries(entorno)) {
    originales.set(clave, Deno.env.get(clave));
    Deno.env.set(clave, valor);
  }
  const { panel, recibirWhatsApp } = await crearServicios(1, { url, token });
  const local = "http://127.0.0.1:8787/inventory";
  const leer = async (): Promise<EstadoSimulado> => (await panel(new Request(local))).json();
  const enviar = async (accion: Accion, version: string) => {
    const r = await panel(new Request(local, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ version, accion }),
    }));
    return r.status;
  };
  const mensajes: { to: string; text: { body: string } }[] = [];
  const original = globalThis.fetch;
  let fallo: "kapso" | "agente anterior" | undefined;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    if (req.url === url.href && fallo === "agente anterior") {
      return Response.json({
        caseId: (await req.json()).caseId, agent: "whatsapp", summary: "Demo", data: { texto: "Piso 2" },
      });
    }
    if (req.url === url.href) return whatsapp(req);
    if (req.url === retorno) return recibirWhatsApp(req);
    if (new URL(req.url).hostname !== "api.kapso.ai") throw new Error("Destino inesperado");
    if (fallo === "kapso") return new Response(null, { status: 503 });
    mensajes.push(await req.json());
    return Response.json({ messages: [{ id: "simulado" }] });
  };

  async function iniciar() {
    const actual = await leer();
    if (actual.fase !== "lista") equal(await enviar({ tipo: "reiniciar" }, actual.version), 204);
    const inicio = await leer();
    equal(inicio.whatsapp, "activo");
    const sse = await panel(new Request(local, { headers: { accept: "text/event-stream" } }));
    const lector = sse.body!.getReader();
    try {
      equal(await enviar({ tipo: "iniciar", reserva: 10 }, inicio.version), 204);
      // lista → revisión → descarga → enviando → pendiente/error
      let estado = inicio;
      for (let i = 0; i < 5; i++) {
        const { value } = await lector.read();
        estado = JSON.parse(new TextDecoder().decode(value).slice(6));
      }
      equal(estado.fase, "salida");
      equal(estado.disponible, 50);
      equal(estado.whatsapp, fallo ? "error" : "pendiente");
      return estado;
    } finally {
      await lector.cancel();
    }
  }

  const codificar = (s: string) => new TextEncoder().encode(s);
  const clave = await crypto.subtle.importKey("raw", codificar(entorno.KAPSO_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  async function responder(body: string, from = capataz, valida = true) {
    const crudo = JSON.stringify({ message: { from, type: "text", text: { body } } });
    const bytes = await crypto.subtle.sign("HMAC", clave, codificar(crudo));
    const firma = Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join("");
    return whatsapp(new Request(url, {
      method: "POST", body: crudo, headers: { "x-webhook-signature": valida ? firma : "inválida" },
    }));
  }

  try {
    await t.step("solo se puede enviar y devolver la misión por el canal autorizado", async () => {
      const r = await whatsapp(new Request(url, {
        method: "POST", body: JSON.stringify({
          caseId: crypto.randomUUID(), agent: "whatsapp", request: "verify_simulated_exit", context: { cantidad: 15 },
        }),
      }));
      equal(r.status, 403);
      equal(mensajes.length, 0);
      equal((await recibirWhatsApp(new Request(local))).status, 404);
      equal((await recibirWhatsApp(new Request(retorno, { method: "POST" }))).status, 403);
      const firma = new Request(retorno, {
        method: "POST", headers: { "x-inventory-token": token }, body: JSON.stringify({ tipo: "aprobar" }),
      });
      equal((await recibirWhatsApp(firma)).status, 422);
    });
    await t.step("pregunta real del agente, firma, remitente, referencia, límites y recálculo único", async () => {
      const salida = await iniciar();
      const ref = referenciaDe(salida.version);
      equal(mensajes.length, 1);
      equal(mensajes[0].to, capataz);
      ok(mensajes[0].text.body.includes(`${ref} 15 P2`));
      equal((await responder(`${ref} 15 P3`, capataz, false)).status, 401);
      await responder(`${ref} 15 P3`, "2".repeat(10));
      await responder(`${ref === "DEADBEEF" ? "FEEDFACE" : "DEADBEEF"} NO`);
      await responder(`${ref} 0 P3`);
      await responder(`${ref} 51 P3`);
      equal((await leer()).version, salida.version);
      await Promise.all([responder(`${ref} 15 P3`), responder(`${ref} 15 P3`)]);
      const pedido = await leer();
      deepEqual([pedido.fase, pedido.disponible, pedido.borrador, pedido.porRecibir], ["pedido", 35, 45, 0]);
      ok(pedido.evidence.includes(`whatsapp:${ref}:P3`));
      equal(await enviar({ tipo: "descartar" }, salida.version), 409);
      await responder("¿cómo vamos?");
      match(mensajes.at(-1)!.text.body, /Así vamos/);
    });
    await t.step("reinicio invalida la referencia y NO no descuenta", async () => {
      const anterior = await iniciar();
      const nueva = await iniciar();
      await responder(`${referenciaDe(anterior.version)} 15 P2`);
      equal((await leer()).version, nueva.version);
      await responder(`${referenciaDe(nueva.version)} NO`);
      const pedido = await leer();
      deepEqual([pedido.disponible, pedido.borrador], [50, 30]);
    });
    await t.step("el capataz puede corregir la cantidad observada", async () => {
      const salida = await iniciar();
      await responder(`${referenciaDe(salida.version)} 7 P2`);
      const pedido = await leer();
      deepEqual([pedido.disponible, pedido.borrador], [43, 37]);
    });
    await t.step("el ejemplo del agente anterior no es un envío ni una confirmación", async () => {
      fallo = "agente anterior";
      const salida = await iniciar();
      await responder(`${referenciaDe(salida.version)} 15 P3`);
      equal((await leer()).version, salida.version);
    });
    await t.step("si Kapso falla sigue disponible la confirmación manual", async () => {
      fallo = "kapso";
      const salida = await iniciar();
      equal(await enviar({ tipo: "confirmar", cantidad: 5 }, salida.version), 204);
      equal((await leer()).borrador, 35);
    });
  } finally {
    globalThis.fetch = original;
    for (const [clave, valor] of originales) {
      if (valor === undefined) Deno.env.delete(clave);
      else Deno.env.set(clave, valor);
    }
  }
});
