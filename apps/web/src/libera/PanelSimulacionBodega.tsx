import { useState } from "react";
import { indicador, type useSimulacionBodega } from "./simulacionBodega";
import "./simulacionBodega.css";

type Control = ReturnType<typeof useSimulacionBodega>;

function Cantidad({ etiqueta, inicial, min = 1, max, boton, aceptar }: {
  etiqueta: string; inicial?: number; min?: number; max: number; boton: string; aceptar: (n: number) => void;
}) {
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      aceptar(Number(new FormData(event.currentTarget).get("cantidad")));
    }}>
      <label>{etiqueta}
        <input type="number" name="cantidad" defaultValue={inicial} min={min} max={max} step="1" required />
      </label>
      <button className="bod-confirmar">{boton}</button>
    </form>
  );
}

function Acciones({ estado: e, enviar, enviando }: Control) {
  if (!e) return null;
  const manual = <>
    <Cantidad etiqueta="Sacos que salieron" inicial={e.observada} max={e.disponible}
      boton="Confirmar salida" aceptar={(cantidad) => enviar({ tipo: "confirmar", cantidad })} />
    <button onClick={() => enviar({ tipo: "descartar" })}>Descartar observación</button>
  </>;
  return (
    <fieldset key={e.version} disabled={enviando}>
      {e.fase === "lista" ? <>
        <p>Define la reserva inicial. Bodega revisará el saldo y recibirá una guía automáticamente.</p>
        {e.whatsapp === "activo" && <p><b>WhatsApp activo:</b> al detectar la salida se enviará un mensaje real al capataz de prueba.</p>}
        <Cantidad etiqueta="Sacos reservados" inicial={0} min={0} max={e.stock}
          boton="Iniciar simulación" aceptar={(reserva) => enviar({ tipo: "iniciar", reserva })} />
      </> : e.fase === "salida" ? <>
        <p>La cámara ve {e.observada} sacos menos. El saldo no cambia hasta verificar la salida.</p>
        <div role="status">
          {e.whatsapp === "enviando" && "Consultando al capataz por WhatsApp…"}
          {e.whatsapp === "pendiente" && <>Esperando al capataz por WhatsApp · <b>{e.version.slice(0, 8).toUpperCase()}</b></>}
          {e.whatsapp === "error" && "No se pudo verificar el envío por WhatsApp. Confirma aquí con el capataz."}
        </div>
        {e.whatsapp === "enviando" || e.whatsapp === "pendiente"
          ? <details><summary>Confirmar manualmente</summary>{manual}</details>
          : manual}
      </> : e.borrador !== null ? <>
        <p>Pedido en borrador · <b>{e.borrador} sacos</b>. La firma solo simula el despacho.</p>
        <div className="bod-sim-par">
          <button className="bod-confirmar" onClick={() => enviar({ tipo: "aprobar" })}>Simular firma</button>
          <button onClick={() => enviar({ tipo: "rechazar" })}>Rechazar</button>
        </div>
        <details>
          <summary>¿Llegó otra guía antes de firmar?</summary>
          <Cantidad etiqueta="Sacos recibidos" max={10000} boton="Registrar guía"
            aceptar={(cantidad) => enviar({ tipo: "recibir", cantidad })} />
        </details>
      </> : e.fase === "cubierta" ? <p>Necesidad cubierta. Bodega no libera la faena.</p>
        : e.fase === "rechazada" ? <p>Pedido rechazado. El faltante sigue abierto.</p>
        : <>
          <p>{e.pausada ? "Reloj en pausa." : e.porRecibir ? `En camino: ${e.porRecibir} sacos. Esperando guía…`
            : e.fase === "revision" ? "Esperando la primera guía…" : "Verificando el acopio con la cámara simulada…"}</p>
          <button onClick={() => enviar({ tipo: e.pausada ? "reanudar" : "pausar" })}>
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
    <aside className={`m3d-panel bod-sim bod-${estado}`} aria-label="Simulación de Bodega">
      <div className="bod-fila">
        <span className="bod-titulo">Bodega · Simulación local</span>
        <button onClick={salir}>Volver al mapa</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!e ? <p>{error ? "Inicia el servidor de simulación de Bodega en el puerto 8787." : mensaje}</p> : <>
        <div className={`bod-panel bod-${estado}`}>
          <div className="bod-fila"><b>Cemento · Losa P4</b><span>Acopio A</span></div>
          <div className="bod-detalle">
            <div className="bod-dial" aria-hidden="true">
              <svg viewBox="0 0 88 88">
                <circle cx="44" cy="44" r="37" />
                <circle cx="44" cy="44" r="37" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - porcentaje} />
              </svg>
              <b>{porcentaje}%</b>
            </div>
            <div aria-live="polite">
              <strong>{e.disponible} / {e.necesita} sacos</strong>
              <span className="bod-estado" key={e.version}>{mensaje}</span>
            </div>
          </div>
          <dl className="bod-sim-cifras">
            <div><dt>En acopio</dt><dd>{e.stock}</dd></div>
            <div><dt>Reservados</dt><dd>{e.reservado}</dd></div>
            <div><dt>Faltan</dt><dd>{e.faltan}</dd></div>
          </dl>
          <Acciones {...control} />
        </div>
        <div className="bod-fila"><span className="m3d-kicker">Actividad de Bodega</span><span>{e.historial.length} {e.historial.length === 1 ? "evento" : "eventos"}</span></div>
        <ol>
          {e.historial.slice().reverse().map((evento, i) => (
            <li key={e.historial.length - i}>
              <b>{evento.texto}</b>
              <span>{evento.disponible} disponibles · {evento.faltan} pendientes</span>
            </li>
          ))}
        </ol>
        <details>
          <summary>Ver evidencia ({e.evidencia.length})</summary>
          {e.evidencia.map((ref) => <p key={ref}>{ref}</p>)}
        </details>
        {e.fase !== "lista" && (reinicio ? <div className="bod-sim-par">
          <button onClick={() => setReinicio(false)}>Cancelar</button>
          <button disabled={enviando} onClick={() => { setReinicio(false); void enviar({ tipo: "reiniciar" }); }}>Sí, reiniciar</button>
        </div> : <button onClick={() => setReinicio(true)}>Reiniciar simulación</button>)}
      </>}
      <p>Datos ficticios compartidos entre las pestañas de este equipo. Sin compras ni cambios de stock oficial.</p>
    </aside>
  );
}
