// Proceso local independiente de la Edge Function desplegada. Una sesión común para las pestañas.
import { automatica, avanzar, comando, nuevaSesion } from "./motor.ts";
import type { Accion } from "./estado.ts";

export async function crearSimulador(intervalo = 5000) {
  let sesion = await nuevaSesion();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const clientes = new Set<ReadableStreamDefaultController<Uint8Array>>();
  const mensaje = () => new TextEncoder().encode(`data: ${JSON.stringify(sesion.estado)}\n\n`);

  async function aplicar(version: string, accion: Accion | { tipo: "reloj" }) {
    if (version !== sesion.estado.version) return false;
    const nueva = await avanzar(sesion, accion);
    // Si dos pestañas responden a la vez, solo la primera puede aplicar el movimiento.
    if (version !== sesion.estado.version) return false;
    clearTimeout(reloj);
    sesion = nueva;
    const datos = mensaje();
    for (const cliente of clientes) cliente.enqueue(datos);
    if (automatica(nueva.estado.fase) && !nueva.estado.pausada) {
      reloj = setTimeout(() => aplicar(nueva.estado.version, { tipo: "reloj" }), intervalo);
    }
    return true;
  }

  return async (req: Request): Promise<Response> => {
    const origen = req.headers.get("origin");
    if (origen && !/^https?:\/\/(localhost|127\.0\.0\.1):(5173|4173)$/.test(origen)) {
      return new Response(null, { status: 403 });
    }
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin" });
    if (origen) headers.set("Access-Control-Allow-Origin", origen);
    if (new URL(req.url).pathname !== "/bodega") return new Response(null, { status: 404 });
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
  };
}

if (import.meta.main) {
  Deno.serve({ hostname: "127.0.0.1", port: 8787 }, await crearSimulador());
}
