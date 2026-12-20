import { useEffect, useState, type CSSProperties } from "react";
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
    <span className="flex flex-wrap items-center justify-between gap-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
        <IconoBodega /> Bodega <small className="dui-badge dui-badge-neutral dui-badge-xs">{verObra ? "Obra" : "Demo"}</small>
      </span>
      {abrir && <span className="text-xs text-base-content">Detalle <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-[3px] group-hover:text-primary">→</span></span>}
    </span>
  );
  const saldo = (
    <>
      <span className="flex flex-wrap items-center justify-between gap-1.5">
        <span>{consumido ? "Losa P4 · consumo" : "Cemento · Acopio A"}</span>
        <b>{b.pendiente ? "≈ " : ""}{consumido ? PEDIDO_CEMENTO : b.proyectado} / {PEDIDO_CEMENTO} sacos</b>
      </span>
      <span className="relative block" aria-hidden="true">
        <progress className="dui-progress block w-full text-(--bod)" value={b.porcentaje} max={100} />
        {b.pendiente > 0 && <i className="bod-pendiente" style={{ left: `${b.porcentaje}%`, width: `${100 * b.pendiente / PEDIDO_CEMENTO}%` }} />}
      </span>
      <span key={b.mensaje} className="bod-entra flex items-center gap-1.5 text-xs font-bold text-(--bod)" role="status">
        <span className="dui-status bg-current!" aria-hidden="true" />
        {!abrir && !b.pendiente && b.faltan ? "Abastecimiento en riesgo" : b.mensaje}
      </span>
    </>
  );

  return (
    <div className={`bod-panel bod-${b.estado} dui-card dui-card-border flex-none gap-2.5 border-base-300 bg-base-100 px-3.5 py-3 text-[13px] text-base-content/70 tabular-nums [&_b]:text-base-content ${abrir ? "transition-colors hover:border-primary focus-within:border-primary" : ""}`}>
      {abrir ? (
        <button className="dui-btn dui-btn-ghost group h-auto w-full flex-col items-stretch gap-2 border-0! bg-transparent! p-0 text-left text-[13px] font-normal shadow-none!" onClick={abrir} aria-label={`Ver detalle de Bodega. ${b.resumen}`}>
          {titulo}{saldo}
          {alerta && <span className="dui-alert dui-alert-warning" role="alert">{alerta}</span>}
        </button>
      ) : (
        <>
          {titulo}
          {alerta && <p className="dui-alert dui-alert-warning" role="alert">{alerta}</p>}
          {supabase && (
            <div className="dui-join w-full">
              <button className={`dui-btn dui-btn-sm dui-join-item flex-1 ${!obra ? "dui-btn-active" : ""}`} aria-pressed={!obra} onClick={() => setObra(false)}>Historia 3D</button>
              <button className={`dui-btn dui-btn-sm dui-join-item flex-1 ${obra ? "dui-btn-active" : ""}`} aria-pressed={obra} onClick={() => setObra(true)}>Consultar obra</button>
            </div>
          )}
          {obra ? <BodegaObra /> : (
            <>
              <div className="bod-entra flex items-center gap-3.5">
                <div className="dui-radial-progress flex-none text-(--bod) shadow-[inset_0_0_0_6px_var(--color-base-300)]" style={{ "--dui-value": b.porcentaje, "--dui-size": "5.25rem", "--dui-thickness": "6px" } as CSSProperties} aria-hidden="true">
                  <b className="text-lg font-extrabold">{b.porcentaje}%</b>
                </div>
                <div>
                  <span>Losa P4 · Jueves</span>
                  <strong className="my-0.5 block text-lg text-base-content">{consumido ? "Losa terminada" : estado}</strong>
                  <span>{b.pendiente ? "Proyección de cámara" : "Cemento de 25 kg"}</span>
                </div>
              </div>
              {saldo}
              <ul className="dui-list m-0 p-0">
                <li className="dui-list-row px-0 py-1.5"><span className="dui-list-col-grow">Saldo confirmado</span><b>{b.confirmado} sacos</b></li>
                {b.pendiente > 0 && <>
                  <li className="dui-list-row px-0 py-1.5"><span className="dui-list-col-grow">Salida observada</span><b>−{b.pendiente} sacos</b></li>
                  <li className="dui-list-row px-0 py-1.5"><span className="dui-list-col-grow">Saldo proyectado</span><b>{b.proyectado} sacos</b></li>
                </>}
              </ul>
            </>
          )}
        </>
      )}
      {b.pendiente > 0 && !verObra && (
        <button className="dui-btn dui-btn-primary dui-btn-sm" onClick={confirmar}>Confirmar salida de {b.pendiente} sacos · Demo</button>
      )}
    </div>
  );
}
