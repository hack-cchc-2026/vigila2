// Vista previa de una cámara de la red (al hacer clic en su miniatura del mapa) y muro con todas.
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Camera, Check, Circle, Hourglass, Laptop, Lock, Radar, Square, TriangleAlert, Video, Wifi, X } from "lucide-react";
import { apagar, encender, enlazar, material, PUNTOS, type CamaraId, type Cuadro, type Equipo, type EstadoRed } from "./cameras";
import { apagarLocal, encenderLocal, idEquipo, lienzoLocal, useCamaraLocal } from "./sender-client";
import "../../modules/site-monitoring/cameras/camera.css";
import "./network.css";

type Red = EstadoRed & { vivo: (id: CamaraId) => boolean };

const hace = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  return s < 3 ? "ahora" : s < 60 ? `hace ${s} s` : `hace ${Math.round(s / 60)} min`;
};
const titulo = (id: CamaraId) => PUNTOS.find((p) => p.id === id)?.titulo ?? id;
const origen = (c: { ip?: string; sede?: string }) => `${c.ip ?? "?"}${c.sede ? ` · en ${c.sede}` : ""}`;

/** Caja para conectar un celular: dirección + QR. */
function Conectar({ red, punto }: { red: Red; punto?: CamaraId }) {
  const url = red.direcciones[0] ? `${red.direcciones[0]}${punto ? `=${punto}` : ""}` : "";
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 224 }).then(setQr).catch(() => setQr(""));
    else setQr("");
  }, [url]);
  if (!red.disponible) {
    return (
      <div className="red-conectar">
        <p>Aquí solo se ve la cámara de este equipo. Para ver las de los demás, cada notebook corre <code>npm run camaras</code> en la misma WiFi.</p>
      </div>
    );
  }
  if (!red.abierta || !url) {
    return (
      <div className="red-conectar">
        <p><b>Para conectar celulares</b>, cierra este servidor y corre <code>npm run camaras</code>: abre el notebook a la WiFi y muestra aquí el QR.</p>
      </div>
    );
  }
  return (
    <div className="red-conectar">
      {qr && <img src={qr} alt={`Código QR para conectar: ${url}`} />}
      <div>
        <p><b>Conecta un celular{punto ? " a este punto" : ""}</b></p>
        <p>Misma WiFi · escanea el QR o abre:</p>
        <code>{url}</code>
        <p>La primera vez acepta el aviso del certificado (es local).</p>
      </div>
    </div>
  );
}

/** El cuadro completo de la cámara de este equipo (más nítido que la miniatura que viaja). */
function LienzoLocal() {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    caja.current!.appendChild(lienzoLocal);
    return () => lienzoLocal.remove();
  }, []);
  return <div className="lienzo-local" ref={caja} />;
}

/** Encender, traer o apagar la cámara de este equipo en un punto. Sigue encendida al cerrar la ventana. */
function CamaraPropia({ id }: { id: CamaraId }) {
  const local = useCamaraLocal();
  const aqui = local.cam === id;
  if (aqui && local.fase === "transmitiendo") {
    return (
      <>
        <p className="text-xs text-base-content"><Circle className="punto tono-error" /> Este equipo transmite aquí. Sigue en vivo en el mapa aunque cierres esta ventana.</p>
        <button className="dui-btn dui-btn-sm" onClick={apagarLocal}><Square /> Apagar la cámara de este equipo</button>
      </>
    );
  }
  if (aqui && (local.fase === "permiso" || local.fase === "cargando")) return <p className="text-xs text-base-content/70"><Hourglass /> {local.mensaje}</p>;
  return (
    <>
      {aqui && local.fase === "error" && <p className="text-xs text-error"><TriangleAlert /> {local.mensaje}</p>}
      <button className="dui-btn dui-btn-sm h-auto py-1.5" onClick={() => void encenderLocal(id)}>
        <Video /> {local.fase === "transmitiendo" ? `Traer aquí la cámara de este equipo (está en ${titulo(local.cam!)})` : "Usar la cámara de este equipo"}
      </button>
    </>
  );
}

export function VistaCamara({ id, red, cerrar, probar }: { id: CamaraId; red: Red; cerrar: () => void; probar: () => void }) {
  const punto = PUNTOS.find((p) => p.id === id)!;
  const local = useCamaraLocal();
  const propia = local.cam === id && local.fase === "transmitiendo";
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
            <b><Camera /> {punto.titulo}</b>
          </div>
          <button className="dui-btn dui-btn-ghost dui-btn-sm dui-btn-circle" onClick={cerrar} aria-label="Cerrar"><X /></button>
        </header>
        <div className="red-vista">
          <div className="img">
            {propia ? (
              <LienzoLocal />
            ) : c ? (
              <img src={c.img} alt={`Cámara ${punto.titulo}: ${c.conteo.map(([n, k]) => `${k} ${n}`).join(", ") || "sin materiales reconocidos"}`} />
            ) : (
              <div className="sin">Ningún equipo está mandando imagen desde este punto.<br />Usa la cámara de este equipo o conecta un celular.</div>
            )}
          </div>
          <aside className="red-lado">
            {c && (
              <>
                <div className="fila"><span>Equipo</span><b>{c.equipo} · {origen(c)}</b></div>
                <div className="fila"><span>Modelo</span><b>{c.modelo === "obra" ? "Materiales de la obra" : "Genérico COCO"}</b></div>
                <div className="fila"><span>Análisis</span><b>{c.ms} ms por cuadro, en el equipo</b></div>
                {c.personas > 0 && <div className="fila"><span>Personas</span><b>difuminadas · no se cuentan</b></div>}
              </>
            )}
            <div className="m3d-kicker">Materiales que se esperan aquí</div>
            <div className="red-mat">
              {punto.espera.map((n) => {
                const m = material(n);
                const k = vistos.get(n) ?? 0;
                return (
                  <div key={n} className={`m ${k ? "visto" : ""}`}>
                    <b><span>{k ? <Check /> : <Circle />} {n}</span><span>{k ? `${k} a la vista` : "—"}</span></b>
                    {m?.item && <small>Presupuesto {m.item}{m.estimado ? ` · obra completa: ${m.estimado}` : ""}</small>}
                  </div>
                );
              })}
              {extra.map((n) => (
                <div key={n} className="m visto">
                  <b><span><Check /> {n}</span><span>{vistos.get(n)} a la vista</span></b>
                  <small>No se esperaba en este punto</small>
                </div>
              ))}
            </div>
            <CamaraPropia id={id} />
            {!vivo && <Conectar red={red} punto={id} />}
            <button className="dui-btn dui-btn-link dui-btn-xs self-start px-0 text-base-content/70" onClick={probar}>Probar con una foto o un video</button>
            <p className="nota3d">YOLO corre en cada equipo: la imagen sale ya analizada y con las personas difuminadas. Un conteo a la vista no es stock oficial: Bodega lo confirma.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** La cámara de este equipo, siempre primera en la lista: elegir punto y encender. */
function EsteEquipo({ red }: { red: Red }) {
  const local = useCamaraLocal();
  const [eleccion, setEleccion] = useState<CamaraId | null>(null);
  const encendida = local.fase === "permiso" || local.fase === "cargando" || local.fase === "transmitiendo";
  const libre = PUNTOS.find((p) => !red.vivo(p.id))?.id ?? PUNTOS[0].id;
  const punto = eleccion ?? local.cam ?? libre;
  return (
    <div className="fila propia">
      <div>
        <b>{encendida ? <Circle className="punto tono-error" /> : <Laptop />} Este equipo</b>
        <span>{local.fase === "transmitiendo" ? `transmitiendo en ${titulo(local.cam!)}` : local.fase === "apagada" ? "cámara apagada" : local.mensaje}</span>
      </div>
      <select className="dui-select dui-select-sm w-auto" value={punto} onChange={(ev) => setEleccion(ev.target.value as CamaraId)} aria-label="Punto para la cámara de este equipo">
        {PUNTOS.map((p) => (
          <option key={p.id} value={p.id}>{p.titulo}</option>
        ))}
      </select>
      {encendida && local.cam === punto ? (
        <button className="dui-btn dui-btn-sm" onClick={apagarLocal}>Apagar</button>
      ) : (
        <button className="dui-btn dui-btn-sm dui-btn-soft dui-btn-primary" onClick={() => void encenderLocal(punto)}>{encendida ? "Mover" : "Encender"}</button>
      )}
    </div>
  );
}

/** Equipos con la cámara disponible, en este notebook o en otro de la WiFi: elegir punto y encender, o apagar. */
function Equipos({ red }: { red: Red }) {
  const [eleccion, setEleccion] = useState<Record<string, CamaraId>>({});
  const otros = red.equipos.filter((e) => e.id !== idEquipo());
  const libre = () => PUNTOS.find((p) => !red.equipos.some((e) => e.cam === p.id))?.id ?? PUNTOS[0].id;
  const punto = (e: Equipo) => eleccion[e.id] ?? e.cam ?? libre();
  return (
    <div className="equipos">
      <h4><Radar /> Equipos en la WiFi · {otros.length + 1}</h4>
      <EsteEquipo red={red} />
      {otros.map((e) => (
        <div key={`${e.sede ?? ""}/${e.id}`} className="fila">
          <div>
            <b><Circle className={`punto ${e.cam ? "tono-error" : "tono-ok"}`} /><span className="sr-only">{e.cam ? "Transmitiendo:" : "Conectado:"}</span> {e.nombre}</b>
            <span>
              {origen(e)} · {e.cam ? `transmitiendo en ${titulo(e.cam)}` : "en espera"}
              {!e.cam && !e.permiso && " · la primera vez pide permiso en ese equipo"}
            </span>
          </div>
          <select className="dui-select dui-select-sm w-auto" value={punto(e)} onChange={(ev) => setEleccion((x) => ({ ...x, [e.id]: ev.target.value as CamaraId }))} aria-label={`Punto para ${e.nombre}`}>
            {PUNTOS.map((p) => (
              <option key={p.id} value={p.id}>{p.titulo}</option>
            ))}
          </select>
          {e.cam && e.cam === punto(e) ? (
            <button className="dui-btn dui-btn-sm" onClick={() => apagar(e.id)}>Apagar</button>
          ) : (
            <button className="dui-btn dui-btn-sm dui-btn-soft dui-btn-primary" onClick={() => encender(e.id, punto(e))}>{e.cam ? "Mover" : "Encender"}</button>
          )}
        </div>
      ))}
      {otros.length === 0 && red.disponible && <p className="vacio">Ningún otro todavía. Aparecen solos cuando alguien enciende su cámara desde su mapa o abre la página del QR en su celular.</p>}
    </div>
  );
}

/** Los notebooks de la WiFi que comparten estas cámaras. */
function Notebooks({ red }: { red: Red }) {
  const [ip, setIp] = useState("");
  if (!red.disponible) return null;
  if (!red.abierta) {
    return (
      <div className="notebooks aviso dui-alert dui-alert-warning">
        <div>
          <h4><Lock /> Esta red de cámaras es solo de este notebook</h4>
          <p>El servidor corre con <code>npm run dev</code>: nadie más en la WiFi puede entrar ni ver tus cámaras, y tú no ves las de ellos. Ciérralo y corre <code>npm run camaras</code>. Cada notebook que haga lo mismo en esta WiFi se enlaza solo.</p>
        </div>
      </div>
    );
  }
  const enlazados = red.notebooks.filter((n) => n.enlazado).length;
  return (
    <div className="notebooks">
      <h4><Wifi /> Notebooks enlazados en esta WiFi · {enlazados + 1}</h4>
      <p><Laptop /> <b>{red.notebook}</b> · este</p>
      {red.notebooks.map((n) => (
        <p key={n.id}>
          <Circle className={`punto ${n.enlazado ? "tono-ok" : "tono-riesgo"}`} /><span className="sr-only">{n.enlazado ? "Enlazado:" : "Sin enlazar:"}</span> <b>{n.nombre}</b>{n.direccion ? ` · ${n.direccion}` : ""} ·{" "}
          {n.enlazado ? `enlazado · ${n.equipos} equipo${n.equipos === 1 ? "" : "s"}${n.direccion ? "" : " · a través de otro notebook"}` : "lo veo pero no logro conectar: su firewall no deja entrar a Node"}
        </p>
      ))}
      {red.notebooks.length === 0 && <p className="vacio">Buscando otros notebooks… Aparecen solos cuando corren <code>npm run camaras</code> en esta WiFi. Si no aparecen, la WiFi no deja que los equipos se vean: enlázalos por IP.</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (ip.trim()) enlazar(ip); }}>
        <input className="dui-input dui-input-sm min-w-0 flex-1" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="IP de otro notebook, ej. 192.168.1.20" aria-label="IP de otro notebook" />
        <button className="dui-btn dui-btn-sm">Enlazar</button>
      </form>
      {red.errorEnlace && <p className="error">{red.errorEnlace}</p>}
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
            <b><Video /> Cámaras de la obra</b>
          </div>
          <button className="dui-btn dui-btn-ghost dui-btn-sm dui-btn-circle" onClick={cerrar} aria-label="Cerrar"><X /></button>
        </header>
        <div className="muro">
          {PUNTOS.map((p) => {
            const c = red.cuadros[p.id];
            const vivo = red.vivo(p.id);
            return (
              <button key={p.id} className="celda dui-btn h-auto flex-col items-stretch justify-start gap-0 p-0 text-left font-normal" onClick={() => abrir(p.id)}>
                <div className="mini" style={c ? { backgroundImage: `url(${c.img})` } : undefined}>{!c && "sin señal"}</div>
                <div className="pie">
                  <b><Circle className={`punto ${vivo ? "tono-error" : "tono-apagado"}`} /><span className="sr-only">{vivo ? "En vivo:" : "Sin señal:"}</span> {p.titulo}</b>
                  <span>{c ? `${c.equipo} · ${origen(c)} · ${c.conteo.map(([n, k]) => `${k} ${n}`).join(", ") || "sin materiales"}` : "sin equipo conectado"}</span>
                </div>
              </button>
            );
          })}
          <div className="celda rounded-field border border-base-300">
            <Conectar red={red} />
          </div>
        </div>
        <Equipos red={red} />
        <Notebooks red={red} />
      </div>
    </div>
  );
}
