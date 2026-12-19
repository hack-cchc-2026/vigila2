import { z } from "npm:zod@3";
import { resolver } from "../aplicacion/resolver.ts";
import type { DatosBodega } from "../dominio/faltantes.ts";
import type { Accion, EstadoSimulado, Fase } from "./estado.ts";
import type { RespuestaCapataz } from "./whatsapp.ts";

// Datos ficticios del acopio de Libera. No hay cliente de base de datos ni escrituras oficiales.
const material = "cemento-25kg";
const inicial = 20;
const observada = 15;
const entrada = z.number().int().positive().max(10000);
const reservaInicial = z.number().int().min(0).max(inicial);
export const comando = z.object({
  version: z.string().uuid(),
  accion: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("iniciar"), reserva: reservaInicial }),
    z.object({ tipo: z.literal("confirmar"), cantidad: entrada }),
    z.object({ tipo: z.literal("recibir"), cantidad: entrada }),
    z.object({ tipo: z.enum(["descartar", "aprobar", "rechazar", "pausar", "reanudar", "reiniciar"]) }),
  ]),
});

const calculo = z.object({
  disponible: z.number().nonnegative(),
  necesita: z.number().positive(),
  faltan: z.number().nonnegative(),
  borradores: z.array(z.object({ cantidad: z.number().positive() })).max(1),
});
export type Sesion = { datos: DatosBodega; estado: EstadoSimulado };
export const automatica = (fase: Fase) => ["revision", "descarga", "despacho", "parcial"].includes(fase);

async function evaluar(
  datos: DatosBodega,
  fase: Fase,
  texto: string,
  historial: EstadoSimulado["historial"],
  porRecibir = 0,
): Promise<Sesion> {
  // El agente decide cuánto falta y cuánto proponer; el reloj solo aporta eventos.
  const resultado = await resolver({
    agente: "bodega",
    casoId: "simulacion-losa-p4",
    pedido: fase === "pedido" ? "preparar_pedido" : "proyectar_faltantes",
    contexto: { material, actividad: "losa-p4" },
  }, () => Promise.resolve(datos));
  const { disponible, necesita, faltan, borradores } = calculo.parse(resultado.datos);
  const borrador = resultado.requierePersona ? borradores[0]?.cantidad ?? null : null;
  if (fase === "pedido" && faltan > 0 && borrador !== faltan) throw new Error("Borrador inconsistente");
  const reservado = datos.inventario[0].reservado;
  return {
    datos,
    estado: {
      version: crypto.randomUUID(),
      fase: faltan === 0 ? "cubierta" : fase,
      pausada: false,
      stock: disponible + reservado,
      reservado,
      disponible,
      necesita,
      faltan,
      observada: fase === "salida" ? observada : 0,
      borrador,
      porRecibir,
      historial: [...historial, { texto, disponible, faltan }],
      evidencia: resultado.evidencia,
    },
  };
}

export function nuevaSesion(reserva?: number): Promise<Sesion> {
  const datos: DatosBodega = {
    inventario: [{
      id: "sim-acopio-a",
      zona_id: "acopio-a",
      material,
      unidad: "sacos",
      stock: inicial,
      reservado: reserva ?? 0,
      actualizado: "2027-12-15T08:00:00-03:00",
    }],
    necesidades: [{
      id: "sim-losa",
      actividad: "losa-p4",
      descripcion: "Hormigonado losa P4",
      zona_id: "piso-4",
      material,
      cantidad: 80,
      fecha: "2027-12-16",
    }],
    movimientos: [],
  };
  return evaluar(datos, reserva === undefined ? "lista" : "revision", "Revisión del inventario", []);
}

// Transición sobre una copia: una orden inválida nunca deja un movimiento a medio aplicar.
export function avanzar(sesion: Sesion, accion: Accion | RespuestaCapataz | { tipo: "reloj" }): Promise<Sesion> {
  const { estado: e } = sesion;
  const datos = structuredClone(sesion.datos);
  const pasar = (fase: Fase, texto: string, pendiente = 0) =>
    evaluar(datos, fase, texto, e.historial, pendiente);
  function registrar(cantidad: number, respaldo: string[] = []) {
    const n = datos.movimientos.length + 1;
    const origen = cantidad > 0 ? "guia" : "vale";
    datos.movimientos.push({
      id: `sim-${n}`,
      material,
      zona_id: "acopio-a",
      origen,
      confirmado: true,
      cantidad,
      evidencia: [`${origen}:SIM-${n}`, ...respaldo],
      creado: new Date(Date.parse(datos.inventario[0].actualizado) + n * 60000).toISOString(),
    });
  }

  if (accion.tipo === "reiniciar") return nuevaSesion();
  if (accion.tipo === "iniciar" && e.fase === "lista") {
    return nuevaSesion(reservaInicial.parse(accion.reserva));
  }
  if (automatica(e.fase) && accion.tipo === (e.pausada ? "reanudar" : "pausar")) {
    return Promise.resolve({ datos, estado: { ...e, pausada: !e.pausada, version: crypto.randomUUID() } });
  }
  if (accion.tipo === "reloj" && !e.pausada) {
    if (e.fase === "revision") {
      registrar(40);
      return pasar("descarga", "Guía de entrada · +40 sacos");
    }
    if (e.fase === "descarga") return pasar("salida", `Cámara · posible salida de ${observada} sacos`);
    if (e.fase === "despacho" || e.fase === "parcial") {
      const llega = e.fase === "despacho" ? Math.min(12, e.porRecibir) : e.porRecibir;
      registrar(llega);
      const resto = e.porRecibir - llega;
      return pasar(
        resto ? "parcial" : "cubierta",
        `Guía ${resto ? "parcial" : "final"} · +${llega} sacos`,
        resto,
      );
    }
  }
  if (e.fase === "salida") {
    if (accion.tipo === "descartar") {
      const canal = "referencia" in accion ? `WhatsApp ${accion.referencia} · ` : "";
      return pasar("pedido", `${canal}Salida descartada · sin descuento`);
    }
    if (accion.tipo === "confirmar" && entrada.parse(accion.cantidad) <= e.disponible) {
      if ("referencia" in accion) {
        registrar(-accion.cantidad, [`whatsapp:${accion.referencia}:${accion.destino}`]);
        return pasar("pedido", `Capataz por WhatsApp · −${accion.cantidad} sacos a ${accion.destino}`);
      }
      registrar(-accion.cantidad);
      return pasar("pedido", `Vale confirmado · −${accion.cantidad} sacos`);
    }
  }
  if (e.fase === "pedido" && e.borrador !== null) {
    if (accion.tipo === "recibir") {
      registrar(entrada.parse(accion.cantidad));
      return pasar("pedido", `Guía adicional · +${accion.cantidad} sacos`);
    }
    if (accion.tipo === "aprobar") {
      return pasar("despacho", `Firma simulada · ${e.borrador} sacos`, e.borrador);
    }
    if (accion.tipo === "rechazar") return pasar("rechazada", "Pedido rechazado · sin despacho");
  }
  throw new Error("La acción no corresponde al estado actual de Bodega");
}
