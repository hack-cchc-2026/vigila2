// Página del celular (?emisor): un toque para elegir el punto del mapa y la cámara empieza a mandar.
// YOLO corre en este equipo; lo que sale ya va anotado y con las personas difuminadas.
import { useEffect, useRef, useState } from "react";
import { contar, detectar, dibujar, esPersona, mejorModelo, COCO, type Modelo } from "../camara/yolo";
import { enviarCuadro, PUNTOS, redDisponible, type CamaraId, type PuntoCamara } from "./camaras";
import "./red.css";

const ANCHO_ENVIO = 480; // px de la miniatura que viaja por la red
const INTERVALO = 900; // ms mínimos entre cuadros enviados

function nombreEquipo() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Equipo";
}

export function Emisor() {
  const q = new URLSearchParams(location.search);
  const [punto, setPunto] = useState<PuntoCamara | null>(() => PUNTOS.find((p) => p.id === (q.get("emisor") as CamaraId)) ?? null);

  if (!redDisponible) {
    return (
      <div className="emisor">
        <h1>Vigila2 · cámara</h1>
        <p className="em-aviso">Este modo necesita el servidor de la red local. En el notebook que muestra el mapa corre <code>npm run camaras</code> y abre la dirección que aparece en el mapa.</p>
      </div>
    );
  }
  if (!punto) {
    return (
      <div className="emisor">
        <h1>¿Dónde está esta cámara?</h1>
        <p className="em-sub">Toca el punto de la obra que vas a encuadrar.</p>
        <div className="em-puntos">
          {PUNTOS.map((p) => (
            <button key={p.id} onClick={() => { history.replaceState(null, "", `?emisor=${p.id}`); setPunto(p); }}>
              <b>{p.titulo}</b>
              <span>{p.espera.slice(0, 3).join(" · ")}</span>
            </button>
          ))}
        </div>
        <p className="em-nota">Encuadra el material, no a las personas. Si alguien aparece, se difumina aquí mismo antes de enviar.</p>
      </div>
    );
  }
  return <Transmision punto={punto} cambiar={() => { history.replaceState(null, "", "?emisor"); setPunto(null); }} />;
}

function Transmision({ punto, cambiar }: { punto: PuntoCamara; cambiar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [estado, setEstado] = useState("Cargando el modelo…");
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const [rapido, setRapido] = useState(false);
  const [info, setInfo] = useState({ ms: 0, enviados: 0, conteo: [] as [string, number][], personas: 0 });

  useEffect(() => {
    let vivo = true;
    let flujo: MediaStream | null = null;
    let bloqueo: { release: () => Promise<void> } | null = null;
    const chico = document.createElement("canvas");

    (async () => {
      const m = rapido ? COCO : await mejorModelo();
      setModelo(m);
      setEstado("Pidiendo permiso para la cámara…");
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
      } catch {
        setEstado(window.isSecureContext ? "No diste permiso para la cámara." : "La cámara necesita HTTPS: abre la dirección https:// que muestra el mapa.");
        return;
      }
      if (!vivo) return;
      video.current!.srcObject = flujo;
      await video.current!.play();
      bloqueo = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof bloqueo> } }).wakeLock?.request("screen").catch(() => null) ?? null;
      setEstado("Transmitiendo");
      let enviados = 0;
      while (vivo) {
        const v = video.current!;
        const inicio = performance.now();
        if (v.readyState >= 2 && v.videoWidth) {
          const dets = await detectar(v, v.videoWidth, v.videoHeight, m);
          if (!vivo) break;
          const ms = Math.round(performance.now() - inicio);
          dibujar(lienzo.current!, v, v.videoWidth, v.videoHeight, dets);
          // miniatura que viaja: ya anotada y con personas difuminadas
          const esc = ANCHO_ENVIO / v.videoWidth;
          chico.width = ANCHO_ENVIO;
          chico.height = Math.round(v.videoHeight * esc);
          chico.getContext("2d")!.drawImage(lienzo.current!, 0, 0, chico.width, chico.height);
          const conteo = contar(dets);
          const personas = dets.filter(esPersona).length;
          enviarCuadro({ cam: punto.id, img: chico.toDataURL("image/jpeg", 0.6), conteo, personas, ms, modelo: m.id, equipo: nombreEquipo(), t: Date.now() });
          enviados++;
          setInfo({ ms, enviados, conteo, personas });
        }
        const espera = INTERVALO - (performance.now() - inicio);
        if (espera > 0) await new Promise((ok) => setTimeout(ok, espera));
      }
    })().catch((e) => setEstado(`Error: ${e instanceof Error ? e.message : e}`));

    return () => {
      vivo = false;
      flujo?.getTracks().forEach((t) => t.stop());
      bloqueo?.release().catch(() => {});
    };
  }, [punto.id, rapido]);

  const transmitiendo = estado === "Transmitiendo";
  return (
    <div className="emisor tx">
      <header>
        <div>
          <div className="em-kicker">{transmitiendo ? "● EN VIVO" : estado}</div>
          <b>{punto.titulo}</b>
        </div>
        <button onClick={cambiar}>Cambiar punto</button>
      </header>
      <div className="em-vista">
        <canvas ref={lienzo} />
        <video ref={video} muted playsInline hidden />
      </div>
      <div className="em-datos">
        <span>{info.ms ? `${info.ms} ms` : "—"} por cuadro</span>
        <span>{info.enviados} enviados</span>
        <span>{modelo?.id === "obra" ? "Materiales de la obra" : "Genérico COCO"}</span>
      </div>
      <div className="em-conteo">
        {info.conteo.length === 0 && <p>Todavía no reconoce materiales.</p>}
        {info.conteo.map(([n, c]) => (
          <p key={n}><span>{n}</span><b>{c}</b></p>
        ))}
        {info.personas > 0 && <p className="em-priv">👤 {info.personas} difuminada{info.personas > 1 ? "s" : ""}, no se cuentan</p>}
      </div>
      {modelo && (
        <button className="em-modo" onClick={() => setRapido((r) => !r)}>
          {rapido ? "Usar el modelo de materiales de la obra" : "Ir más rápido (modelo genérico)"}
        </button>
      )}
    </div>
  );
}
