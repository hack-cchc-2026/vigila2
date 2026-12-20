import { useState, type CSSProperties } from "react";
import { indicador, type useSimulacionBodega } from "./simulation";
import "./simulation.css";

type Control = ReturnType<typeof useSimulacionBodega>;

function Cantidad({ etiqueta, inicial, min = 1, max, boton, aceptar }: {
  etiqueta: string; inicial?: number; min?: number; max: number; boton: string; aceptar: (n: number) => void;
}) {
  return (
    <form className="grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      aceptar(Number(new FormData(event.currentTarget).get("cantidad")));
    }}>
      <label className="grid grid-cols-[1fr_85px] items-center gap-2">{etiqueta}
        <input className="dui-input dui-input-sm w-full" type="number" name="cantidad" defaultValue={inicial} min={min} max={max} step="1" required />
      </label>
      <button className="dui-btn dui-btn-primary dui-btn-sm">{boton}</button>
    </form>
  );
}

function Acciones({ estado: e, enviar, enviando }: Control) {
  if (!e) return null;
  const manual = <>
    <Cantidad etiqueta="Sacos que salieron" inicial={e.observada} max={e.disponible}
      boton="Confirmar salida" aceptar={(cantidad) => enviar({ tipo: "confirmar", cantidad })} />
    <button className="dui-btn dui-btn-outline dui-btn-sm" onClick={() => enviar({ tipo: "descartar" })}>Descartar observación</button>
  </>;
  return (
    <fieldset className="bod-entra m-0 grid min-w-0 gap-2 border-0 p-0" key={e.version} disabled={enviando}>
      {e.fase === "lista" ? <>
        <p>Define la reserva inicial. Bodega revisará el saldo y recibirá una guía automáticamente.</p>
        {e.whatsapp === "activo" && <p><b>WhatsApp activo:</b> al detectar la salida se enviará un mensaje real al capataz de prueba.</p>}
        <Cantidad etiqueta="Sacos reservados" inicial={0} min={0} max={e.stock}
          boton="Iniciar simulación" aceptar={(reserva) => enviar({ tipo: "iniciar", reserva })} />
      </> : e.fase === "salida" ? <>
        <p>El conteo de Bodega da {e.observada} sacos menos. El saldo no cambia hasta verificar la salida.</p>
        <div role="status">
          {e.whatsapp === "enviando" && "Consultando al capataz por WhatsApp…"}
          {e.whatsapp === "pendiente" && <>Esperando al capataz por WhatsApp · <b>{e.version.slice(0, 8).toUpperCase()}</b></>}
          {e.whatsapp === "error" && "No se pudo verificar el envío por WhatsApp. Confirma aquí con el capataz."}
        </div>
        {e.whatsapp === "enviando" || e.whatsapp === "pendiente"
          ? <details><summary className="cursor-pointer text-primary">Confirmar manualmente</summary>{manual}</details>
          : manual}
      </> : e.borrador !== null ? <>
        <p>Pedido en borrador · <b>{e.borrador} sacos</b>. La firma solo simula el despacho.</p>
        <div className="flex gap-2">
          <button className="dui-btn dui-btn-primary dui-btn-sm flex-1" onClick={() => enviar({ tipo: "aprobar" })}>Simular firma</button>
          <button className="dui-btn dui-btn-outline dui-btn-sm flex-1" onClick={() => enviar({ tipo: "rechazar" })}>Rechazar</button>
        </div>
        <details>
          <summary className="cursor-pointer text-primary">¿Llegó otra guía antes de firmar?</summary>
          <Cantidad etiqueta="Sacos recibidos" max={10000} boton="Registrar guía"
            aceptar={(cantidad) => enviar({ tipo: "recibir", cantidad })} />
        </details>
      </> : e.fase === "cubierta" ? <p>Necesidad cubierta. Bodega no libera la faena.</p>
        : e.fase === "rechazada" ? <p>Pedido rechazado. El faltante sigue abierto.</p>
        : <>
          <p>{e.pausada ? "Reloj en pausa." : e.porRecibir ? `En camino: ${e.porRecibir} sacos. Esperando guía…`
            : e.fase === "revision" ? "Esperando la primera guía…" : "Verificando el acopio con el conteo simulado…"}</p>
          <button className="dui-btn dui-btn-outline dui-btn-sm" onClick={() => enviar({ tipo: e.pausada ? "reanudar" : "pausar" })}>
            {e.pausada ? "Reanudar" : "Pausar"}
          </button>
        </>}
    </fieldset>
  );
}

export function SimulacionBodega({ control, salir }: { control: Control; salir: () => void }) {
  const { estado: e, error, enviar, enviando } = control;
  const [reinicio, setReinicio] = useState(false);
  const { estado, mensaje } = indicador(e);
  const porcentaje = e ? Math.min(100, Math.round(e.disponible * 100 / e.necesita)) : 0;
  return (
    <aside className={`m3d-panel bod-sim bod-${estado} text-[13px] [scrollbar-width:thin] [&_p]:leading-snug [&_p]:text-base-content/70`} aria-label="Simulación de Bodega">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">Bodega · Simulación local</span>
        <button className="dui-btn dui-btn-outline dui-btn-sm" onClick={salir}>Volver al mapa</button>
      </div>
      {error && <p className="dui-alert dui-alert-error dui-alert-soft" role="alert">{error}</p>}
      {!e ? <p>{error ? "Inicia el servidor de simulación de Bodega en el puerto 8787." : mensaje}</p> : <>
        <div className={`bod-panel bod-${estado} dui-card dui-card-border flex-none gap-2.5 border-base-300 bg-base-100 px-3.5 py-3 tabular-nums text-base-content/70 [&_b]:text-base-content`}>
          <div className="flex flex-wrap items-center justify-between gap-1.5"><b>Cemento · Losa P4</b><span>Acopio A</span></div>
          <div className="bod-entra flex items-center gap-3.5">
            <div className="dui-radial-progress flex-none text-(--bod) shadow-[inset_0_0_0_6px_var(--color-base-300)]" style={{ "--dui-value": porcentaje, "--dui-size": "5.25rem", "--dui-thickness": "6px" } as CSSProperties} aria-hidden="true">
              <b className="text-lg font-extrabold">{porcentaje}%</b>
            </div>
            <div aria-live="polite">
              <strong className="my-0.5 block text-lg text-base-content">{e.disponible} / {e.necesita} sacos</strong>
              <span className="bod-entra flex items-center gap-1.5 text-xs font-bold text-(--bod)" key={e.version}>
                <span className="dui-status bg-current!" aria-hidden="true" />{mensaje}
              </span>
            </div>
          </div>
          <div className="dui-stats w-full bg-base-200">
            <div className="dui-stat px-3 py-1.5"><div className="dui-stat-title text-xs">En acopio</div><div className="dui-stat-value text-lg text-base-content">{e.stock}</div></div>
            <div className="dui-stat px-3 py-1.5"><div className="dui-stat-title text-xs">Reservados</div><div className="dui-stat-value text-lg text-base-content">{e.reservado}</div></div>
            <div className="dui-stat px-3 py-1.5"><div className="dui-stat-title text-xs">Faltan</div><div className="dui-stat-value text-lg text-(--bod)">{e.faltan}</div></div>
          </div>
          <Acciones {...control} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1.5"><span className="m3d-kicker">Actividad de Bodega</span><span>{e.historial.length} {e.historial.length === 1 ? "evento" : "eventos"}</span></div>
        <ol className="dui-list m-0 list-none p-0">
          {e.historial.slice().reverse().map((evento, i) => (
            <li className={`dui-list-row px-0 py-2 ${i === 0 ? "bod-entra" : ""}`} key={e.historial.length - i}>
              <span className={`dui-status mt-1.5 ${i === 0 ? "bg-(--bod)!" : ""}`} aria-hidden="true" />
              <div className="grid gap-0.5">
                <b>{evento.texto}</b>
                <span className="text-xs text-base-content/70">{evento.disponible} disponibles · {evento.faltan} pendientes</span>
              </div>
            </li>
          ))}
        </ol>
        <details>
          <summary className="cursor-pointer text-primary">Ver evidencia ({e.evidence.length})</summary>
          {e.evidence.map((ref) => <p className="mt-2" key={ref}>{ref}</p>)}
        </details>
        {e.fase !== "lista" && (reinicio ? <div className="flex gap-2">
          <button className="dui-btn dui-btn-ghost dui-btn-sm flex-1" onClick={() => setReinicio(false)}>Cancelar</button>
          <button className="dui-btn dui-btn-outline dui-btn-error dui-btn-sm flex-1" disabled={enviando} onClick={() => { setReinicio(false); void enviar({ tipo: "reiniciar" }); }}>Sí, reiniciar</button>
        </div> : <button className="dui-btn dui-btn-ghost dui-btn-sm" onClick={() => setReinicio(true)}>Reiniciar simulación</button>)}
      </>}
      <p className="text-xs">Datos ficticios compartidos entre las pestañas de este equipo. Sin compras ni cambios de stock oficial.</p>
    </aside>
  );
}
