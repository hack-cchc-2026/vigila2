// Proceso local independiente de la Edge Function desplegada. Una sesión común para las pestañas.
import { automatica, avanzar, comando, nuevaSesion } from "./engine.ts";
import { configurarEnlace, consultarCapataz, type Enlace, referenciaDe, respuestaCapataz } from "./whatsapp.ts";

export async function crearSimulador(intervalo = 5000) {
  return (await crearServicios(intervalo)).panel;
}

export async function crearServicios(intervalo = 5000, enlace?: Enlace) {
  let sesion = await nuevaSesion();
  if (enlace) sesion.estado.whatsapp = "activo";
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const clientes = new Set<ReadableStreamDefaultController<Uint8Array>>();
  const mensaje = () => new TextEncoder().encode(`data: ${JSON.stringify(sesion.estado)}\n\n`);

  function publicar() {
    const datos = mensaje();
    for (const cliente of clientes) cliente.enqueue(datos);
  }

  async function preguntar(canal: Enlace, version: string, cantidad: number) {
    const enviado = await consultarCapataz(canal, version, cantidad).catch(() => false);
    if (sesion.estado.version !== version) return;
    sesion.estado.whatsapp = enviado ? "pendiente" : "error";
    publicar();
  }

  async function aplicar(version: string, accion: Parameters<typeof avanzar>[1]) {
    if (version !== sesion.estado.version) return false;
    const nueva = await avanzar(sesion, accion);
    // Si dos pestañas responden a la vez, solo la primera puede aplicar el movimiento.
    if (version !== sesion.estado.version) return false;
    clearTimeout(reloj);
    sesion = nueva;
    if (enlace && nueva.estado.fase === "lista") nueva.estado.whatsapp = "activo";
    if (enlace && nueva.estado.fase === "salida") {
      nueva.estado.whatsapp = "enviando";
      void preguntar(enlace, nueva.estado.version, nueva.estado.observada);
    }
    publicar();
    if (automatica(nueva.estado.fase) && !nueva.estado.pausada) {
      reloj = setTimeout(() => aplicar(nueva.estado.version, { tipo: "reloj" }), intervalo);
    }
    return true;
  }

  // Puerto independiente: desde WhatsApp no se puede leer la sesión, reiniciar ni firmar.
  async function recibirWhatsApp(req: Request): Promise<Response> {
    if (new URL(req.url).pathname !== "/inventory/whatsapp") return new Response(null, { status: 404 });
    if (req.method !== "POST") return new Response(null, { status: 405 });
    if (!enlace || req.headers.get("x-inventory-token") !== enlace.token) return new Response(null, { status: 403 });
    const respuesta = respuestaCapataz.safeParse(await req.json().catch(() => null));
    if (!respuesta.success) return new Response(null, { status: 422 });
    const { version, fase, whatsapp } = sesion.estado;
    if (fase !== "salida" || whatsapp !== "pendiente" || referenciaDe(version) !== respuesta.data.referencia) {
      return new Response(null, { status: 409 });
    }
    try {
      const ok = await aplicar(version, respuesta.data);
      return new Response(null, { status: ok ? 204 : 409 });
    } catch {
      return new Response(null, { status: 422 });
    }
  }

  async function panel(req: Request): Promise<Response> {
    const origen = req.headers.get("origin");
    if (origen && !/^https?:\/\/(localhost|127\.0\.0\.1):(5173|4173)$/.test(origen)) {
      return new Response(null, { status: 403 });
    }
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin" });
    if (origen) headers.set("Access-Control-Allow-Origin", origen);
    if (new URL(req.url).pathname !== "/inventory") return new Response(null, { status: 404 });
    if (req.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      return new Response(null, { status: 204, headers });
    }
    if (req.method === "GET") {
      if (!req.headers.get("accept")?.includes("text/event-stream")) {
        return Response.json(sesion.estado, { headers });
      }
      headers.set("Content-Type", "text/event-stream");
      let cliente: ReadableStreamDefaultController<Uint8Array>;
      const flujo = new ReadableStream<Uint8Array>({
        start(control) {
          cliente = control;
          clientes.add(control);
          control.enqueue(mensaje());
        },
        cancel() {
          clientes.delete(cliente);
        },
      });
      return new Response(flujo, { headers });
    }
    if (req.method !== "POST") return new Response(null, { status: 405, headers });
    if (!req.headers.get("content-type")?.startsWith("application/json")) {
      return new Response(null, { status: 415, headers });
    }
    const entrada = comando.safeParse(await req.json().catch(() => null));
    if (!entrada.success) return new Response(null, { status: 400, headers });
    try {
      const ok = await aplicar(entrada.data.version, entrada.data.accion);
      return new Response(null, { status: ok ? 204 : 409, headers });
    } catch {
      return new Response(null, { status: 422, headers });
    }
  }
  return { panel, recibirWhatsApp };
}

if (import.meta.main) {
  const enlace = Deno.args.includes("--whatsapp") ? configurarEnlace() : undefined;
  const { panel, recibirWhatsApp } = await crearServicios(5000, enlace);
  Deno.serve({ hostname: "127.0.0.1", port: 8787 }, panel);
  if (enlace) Deno.serve({ hostname: "127.0.0.1", port: 8788 }, recibirWhatsApp);
}
