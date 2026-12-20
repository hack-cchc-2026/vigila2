import { useEffect, useState } from "react";
import type { Accion, EstadoSimulado } from "../../../../../supabase/functions/_shared/modules/inventory/simulation/state";
import type { Step } from "../../demo/scenarios/libera";

const url = "http://127.0.0.1:8787/inventory";
export const admiteSimulacion = ["localhost", "127.0.0.1"].includes(location.hostname);

// El navegador solo observa y envía decisiones. No avanza el reloj ni calcula el pedido.
export function useSimulacionBodega(activa: boolean) {
  const [estado, setEstado] = useState<EstadoSimulado | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!activa) return;
    const canal = new EventSource(url);
    canal.onmessage = (evento) => {
      setEstado(JSON.parse(evento.data));
      setError("");
    };
    canal.onerror = () => {
      setEstado(null);
      setError("Sin conexión al simulador local. Reintentando…");
    };
    return () => {
      canal.close();
      setEstado(null);
      setError("");
    };
  }, [activa]);

  async function enviar(accion: Accion) {
    if (!estado || enviando) return;
    setEnviando(true);
    try {
      const r = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: estado.version, accion }), signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) setError(r.status === 409 ? "El saldo cambió. Revisa la última actualización." : "Revisa la cantidad y vuelve a intentar.");
    } catch {
      setError("No se pudo verificar la acción. Comprueba el historial antes de repetirla.");
    } finally {
      setEnviando(false);
    }
  }
  return { estado, enviando, enviar, error };
}

export function indicador(e: EstadoSimulado | null) {
  const estado = !e || e.observada || e.borrador ? "revisar" : e.faltan ? "riesgo" : "cubierto";
  const mensaje = !e ? "Conectando con Bodega…" : e.observada ? `Verificar salida de ${e.observada} sacos`
    : e.borrador ? `Borrador por ${e.borrador} sacos` : e.porRecibir ? `Por recibir: ${e.porRecibir} sacos`
    : e.faltan ? `Faltan ${e.faltan} sacos` : "Material suficiente para la losa";
  return { estado, mensaje } as const;
}

export function escenaBodega(e: EstadoSimulado): Step {
  const { mensaje } = indicador(e);
  const recepcion = ["descarga", "parcial", "cubierta"].includes(e.fase);
  return {
    chip: "Simulación", title: "Bodega · Losa P4", observation: "", action: mensaje,
    // Limitar la geometría si se registra un despacho excepcionalmente grande.
    stock: Math.min(e.stock, 120),
    zones: ["bod", "acA", "p4"], bubble: ["acA", mensaje],
    pins: [["p4", e.faltan ? `Faltan ${e.faltan}` : "Material cubierto", mensaje, e.faltan ? "r" : "g"]],
    flows: recepcion ? [["acc", "acA", "Guía confirmada", "#4adea6"]]
      : e.observada ? [["acA", "bod", "Por verificar", "#ffc05a"]]
      : e.borrador ? [["bod", "ofi", "Para firma", "#ffc05a"]] : [],
  };
}

export function resumenSimulado(e: EstadoSimulado | null) {
  if (!e) return "Esperando los datos de Bodega.";
  return `Simulación de cemento: ${e.stock} en acopio, ${e.reservado} reservados. ` +
    `${e.disponible} disponibles para ${e.necesita}. ${indicador(e).mensaje}.`;
}
