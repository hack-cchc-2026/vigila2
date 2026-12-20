import { useEffect, useState } from "react";
import { supabase } from "../../shared/site-data";
import { BodegaObra } from "./SiteInventory";
import type { EstadoBodega } from "./availability";
import { PEDIDO_CEMENTO } from "../../demo/scenarios/libera";
import "./inventory.css";

function IconoBodega() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4" />
    </svg>
  );
}

type Props = { b: EstadoBodega; consumido?: boolean; confirmar: () => void; abrir?: () => void };

export function PanelBodega({ b, consumido, confirmar, abrir }: Props) {
  const [obra, setObra] = useState(false);
  const [alerta, setAlerta] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!anon) return;
    const control = new AbortController();
    void fetch("/functions/v1/inventory", {
      method: "POST",
      signal: control.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}`, apikey: anon },
      body: JSON.stringify({
        agent: "inventory",
        caseId: crypto.randomUUID(),
        request: "forecast_shortages",
        context: {},
      }),
    }).then(async (respuesta) => {
      if (!respuesta.ok) return;
      const body = await respuesta.json() as { data?: { proyecciones?: Array<{ descripcion?: string; faltan?: number; unidad?: string }> } };
      const faltante = body.data?.proyecciones?.find((p) => (p.faltan ?? 0) > 0);
      if (faltante?.descripcion && faltante.faltan) {
        setAlerta(`Bodega: faltan ${faltante.faltan} ${faltante.unidad ?? ""} para ${faltante.descripcion}.`);
      }
    }).catch(() => undefined);
    return () => control.abort();
  }, []);
  const verObra = !abrir && obra;
  const estado = b.pendiente ? `Faltarían ${b.faltan} sacos` : b.faltan ? `Faltan ${b.faltan} sacos` : "Meta cubierta";
  const titulo = (
    <span className="bod-fila">
      <span className="bod-titulo"><IconoBodega /> Bodega <small>{verObra ? "Obra" : "Demo"}</small></span>
      {abrir && <span className="bod-enlace">Detalle <span aria-hidden="true">→</span></span>}
    </span>
  );
  const saldo = (
    <>
      <span className="bod-fila">
        <span>{consumido ? "Losa P4 · consumo" : "Cemento · Acopio A"}</span>
        <b>{b.pendiente ? "≈ " : ""}{consumido ? PEDIDO_CEMENTO : b.proyectado} / {PEDIDO_CEMENTO} sacos</b>
      </span>
      <span className="bod-barra" aria-hidden="true">
        <span style={{ width: `${b.porcentaje}%` }} />
        {b.pendiente > 0 && <i style={{ left: `${b.porcentaje}%`, width: `${100 * b.pendiente / PEDIDO_CEMENTO}%` }} />}
      </span>
      <span key={b.mensaje} className="bod-estado" role="status">
        {!abrir && !b.pendiente && b.faltan ? "Abastecimiento en riesgo" : b.mensaje}
      </span>
    </>
  );

  return (
    <div className={`bod-panel bod-${b.estado}`}>
      {abrir ? (
        <button className="bod-abrir" onClick={abrir} aria-label={`Ver detalle de Bodega. ${b.resumen}`}>
          {titulo}{saldo}
          {alerta && <span className="dui-alert dui-alert-warning" role="alert">{alerta}</span>}
        </button>
      ) : (
        <>
          {titulo}
          {alerta && <p className="dui-alert dui-alert-warning" role="alert">{alerta}</p>}
          {supabase && (
            <div className="bod-fuentes">
              <button aria-pressed={!obra} onClick={() => setObra(false)}>Historia 3D</button>
              <button aria-pressed={obra} onClick={() => setObra(true)}>Consultar obra</button>
            </div>
          )}
          {obra ? <BodegaObra /> : (
            <>
              <div className="bod-detalle">
                <div className="bod-dial" aria-hidden="true">
                  <svg viewBox="0 0 88 88">
                    <circle cx="44" cy="44" r="37" />
                    <circle cx="44" cy="44" r="37" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - b.porcentaje} />
                  </svg>
                  <b>{b.porcentaje}%</b>
                </div>
                <div>
                  <span>Losa P4 · Jueves</span>
                  <strong>{consumido ? "Losa terminada" : estado}</strong>
                  <span>{b.pendiente ? "Proyección de cámara" : "Cemento de 25 kg"}</span>
                </div>
              </div>
              {saldo}
              <dl>
                <div><dt>Saldo confirmado</dt><dd>{b.confirmado} sacos</dd></div>
                {b.pendiente > 0 && <>
                  <div><dt>Salida observada</dt><dd>−{b.pendiente} sacos</dd></div>
                  <div><dt>Saldo proyectado</dt><dd>{b.proyectado} sacos</dd></div>
                </>}
              </dl>
            </>
          )}
        </>
      )}
      {b.pendiente > 0 && !verObra && (
        <button className="bod-confirmar" onClick={confirmar}>Confirmar salida de {b.pendiente} sacos · Demo</button>
      )}
    </div>
  );
}
