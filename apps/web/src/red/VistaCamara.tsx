// Vista previa de una cámara de la red (al hacer clic en su miniatura del mapa) y muro con todas.
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { apagar, encender, material, PUNTOS, type CamaraId, type Cuadro, type Equipo, type EstadoRed } from "./camaras";
import "../camara/camara.css";
import "./red.css";

type Red = EstadoRed & { vivo: (id: CamaraId) => boolean };

const hace = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  return s < 3 ? "ahora" : s < 60 ? `hace ${s} s` : `hace ${Math.round(s / 60)} min`;
};

/** Caja para conectar un celular: dirección + QR. */
function Conectar({ red, punto }: { red: Red; punto?: CamaraId }) {
  const url = red.direcciones[0] ? `${red.direcciones[0]}${punto ? `=${punto}` : ""}` : "";
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 224 }).then(setQr).catch(() => setQr(""));
  }, [url]);
  if (!red.disponible) {
    return (
      <div className="red-conectar">
        <p>La red de cámaras funciona con el servidor local: en el notebook del mapa corre <code>npm run camaras</code> (misma WiFi para todos).</p>
      </div>
    );
  }
  return (
    <div className="red-conectar">
      {qr && <img src={qr} alt={`Código QR para conectar: ${url}`} />}
      <div>
        <p><b>Conecta un celular a este punto</b></p>
        <p>Misma WiFi · escanea el QR o abre:</p>
        <code>{url || "inicia con npm run camaras para ver la dirección"}</code>
        <p>La primera vez acepta el aviso del certificado (es local).</p>
      </div>
    </div>
  );
}

export function VistaCamara({ id, red, cerrar, usarEsteEquipo }: { id: CamaraId; red: Red; cerrar: () => void; usarEsteEquipo: () => void }) {
  const punto = PUNTOS.find((p) => p.id === id)!;
  const c: Cuadro | undefined = red.cuadros[id];
  const vivo = red.vivo(id);
  const vistos = new Map(c?.conteo ?? []);
  const extra = [...vistos.keys()].filter((n) => !punto.espera.includes(n));

  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal cam" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={punto.titulo}>
        <header>
          <div>
            <div className="m3d-kicker">{vivo ? "● EN VIVO" : c ? `Sin señal · último cuadro ${hace(c.t)}` : "Sin cámara conectada"}</div>
            <b>📷 {punto.titulo}</b>
          </div>
          <button className="cerrar" onClick={cerrar} aria-label="Cerrar">✕</button>
        </header>
        <div className="red-vista">
          <div className="img">
            {c ? <img src={c.img} alt={`Cámara ${punto.titulo}: ${c.conteo.map(([n, k]) => `${k} ${n}`).join(", ") || "sin materiales reconocidos"}`} /> : <div className="sin">Ningún equipo está mandando imagen desde este punto.<br />Conecta un celular con el QR de la derecha.</div>}
          </div>
          <aside className="red-lado">
            {c && (
              <>
                <div className="fila"><span>Equipo</span><b>{c.equipo} · {c.ip ?? "?"}</b></div>
                <div className="fila"><span>Modelo</span><b>{c.modelo === "obra" ? "Materiales de la obra" : "Genérico COCO"}</b></div>
                <div className="fila"><span>Análisis</span><b>{c.ms} ms por cuadro, en el celular</b></div>
                {c.personas > 0 && <div className="fila"><span>Personas</span><b>{c.personas} difuminada{c.personas > 1 ? "s" : ""} · no se cuentan</b></div>}
              </>
            )}
            <div className="m3d-kicker">Materiales que se esperan aquí</div>
            <div className="red-mat">
              {punto.espera.map((n) => {
                const m = material(n);
                const k = vistos.get(n) ?? 0;
                return (
                  <div key={n} className={`m ${k ? "visto" : ""}`}>
                    <b><span>{k ? "✔" : "○"} {n}</span><span>{k ? `${k} a la vista` : "—"}</span></b>
                    {m?.item && <small>Presupuesto {m.item}{m.estimado ? ` · obra completa: ${m.estimado}` : ""}</small>}
                  </div>
                );
              })}
              {extra.map((n) => (
                <div key={n} className="m visto">
                  <b><span>✔ {n}</span><span>{vistos.get(n)} a la vista</span></b>
                  <small>No se esperaba en este punto</small>
                </div>
              ))}
            </div>
            {!vivo && <Conectar red={red} punto={id} />}
            <button className="sec3d" onClick={usarEsteEquipo}>🎥 Usar la cámara de este equipo</button>
            <p className="nota3d">YOLO corre en cada celular: la imagen sale ya analizada y con las personas difuminadas. Un conteo a la vista no es stock oficial: Bodega lo confirma.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** Equipos de la WiFi con ?emisor abierto: elegir punto y encender, o apagar. */
function Equipos({ red }: { red: Red }) {
  const [eleccion, setEleccion] = useState<Record<string, CamaraId>>({});
  const libre = () => PUNTOS.find((p) => !red.equipos.some((e) => e.cam === p.id))?.id ?? PUNTOS[0].id;
  const punto = (e: Equipo) => eleccion[e.id] ?? e.cam ?? libre();
  const titulo = (id: CamaraId) => PUNTOS.find((p) => p.id === id)?.titulo ?? id;
  return (
    <div className="equipos">
      <h4>📡 Equipos en la WiFi · {red.equipos.length}</h4>
      {red.equipos.length === 0 && <p className="vacio">Ninguno todavía. En cada celular abre la dirección del QR: queda en espera y aparece aquí.</p>}
      {red.equipos.map((e) => (
        <div key={e.id} className="fila">
          <div>
            <b>{e.cam ? "🔴" : "🟢"} {e.nombre}</b>
            <span>
              {e.ip} · {e.cam ? `transmitiendo en ${titulo(e.cam)}` : "en espera"}
              {!e.cam && !e.permiso && " · la primera vez pide permiso en el teléfono"}
            </span>
          </div>
          <select value={punto(e)} onChange={(ev) => setEleccion((x) => ({ ...x, [e.id]: ev.target.value as CamaraId }))} aria-label={`Punto para ${e.nombre}`}>
            {PUNTOS.map((p) => (
              <option key={p.id} value={p.id}>{p.titulo}</option>
            ))}
          </select>
          {e.cam && e.cam === punto(e) ? (
            <button className="off" onClick={() => apagar(e.id)}>Apagar</button>
          ) : (
            <button className="on" onClick={() => encender(e.id, punto(e))}>{e.cam ? "Mover" : "Encender"}</button>
          )}
        </div>
      ))}
    </div>
  );
}

export function MuroCamaras({ red, cerrar, abrir }: { red: Red; cerrar: () => void; abrir: (id: CamaraId) => void }) {
  const conectadas = PUNTOS.filter((p) => red.vivo(p.id)).length;
  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal cam" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cámaras de la obra">
        <header>
          <div>
            <div className="m3d-kicker">{conectadas} de {PUNTOS.length} en vivo</div>
            <b>🎥 Cámaras de la obra</b>
          </div>
          <button className="cerrar" onClick={cerrar} aria-label="Cerrar">✕</button>
        </header>
        <div className="muro">
          {PUNTOS.map((p) => {
            const c = red.cuadros[p.id];
            const vivo = red.vivo(p.id);
            return (
              <button key={p.id} className="celda" onClick={() => abrir(p.id)}>
                <div className="mini" style={c ? { backgroundImage: `url(${c.img})` } : undefined}>{!c && "sin señal"}</div>
                <div className="pie">
                  <b>{vivo ? "🔴" : "⚪"} {p.titulo}</b>
                  <span>{c ? `${c.equipo} · ${c.ip} · ${c.conteo.map(([n, k]) => `${k} ${n}`).join(", ") || "sin materiales"}` : "sin equipo conectado"}</span>
                </div>
              </button>
            );
          })}
          <div className="celda" style={{ cursor: "default" }}>
            <Conectar red={red} />
          </div>
        </div>
        <Equipos red={red} />
      </div>
    </div>
  );
}
