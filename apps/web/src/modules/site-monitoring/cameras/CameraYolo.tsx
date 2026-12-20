// Ventana de cámara en vivo con YOLO: webcam (o un video/foto subido) → detecciones en tiempo real.
import { useEffect, useRef, useState } from "react";
import { Camera, EyeOff, Send, Upload, Video, X } from "lucide-react";
import { cargarModelo, contar, detectar, dibujar, esPersona, type Deteccion } from "./yolo";
import "./camera.css";

type Fuente = { tipo: "camara" } | { tipo: "archivo"; url: string; video: boolean };

export function CamaraYolo({ titulo, cerrar, fuenteInicial }: { titulo: string; cerrar: () => void; fuenteInicial?: string }) {
  const [fuente, setFuente] = useState<Fuente | null>(
    fuenteInicial ? { tipo: "archivo", url: fuenteInicial, video: /\.(mp4|webm|mov)$/i.test(fuenteInicial) } : { tipo: "camara" },
  );
  const [estado, setEstado] = useState("Cargando el modelo YOLO…");
  const [dets, setDets] = useState<Deteccion[]>([]);
  const [ms, setMs] = useState(0);
  const [enviado, setEnviado] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const imagen = useRef<HTMLImageElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!fuente) return;
    let vivo = true;
    let flujo: MediaStream | null = null;

    const ciclo = async () => {
      await cargarModelo();
      if (!vivo) return;
      if (fuente.tipo === "camara") {
        setEstado("Pidiendo permiso para la cámara…");
        try {
          flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
        } catch {
          setEstado("No hay cámara o no diste permiso. Sube una foto o un video del acopio.");
          return;
        }
        video.current!.srcObject = flujo;
        await video.current!.play();
      } else if (fuente.video) {
        video.current!.src = fuente.url;
        video.current!.loop = true;
        await video.current!.play().catch(() => {});
      } else {
        const img = imagen.current!;
        img.src = fuente.url;
        await img.decode();
        const t = performance.now();
        const r = await detectar(img, img.naturalWidth, img.naturalHeight);
        if (!vivo) return;
        setMs(Math.round(performance.now() - t));
        setDets(r);
        dibujar(lienzo.current!, img, img.naturalWidth, img.naturalHeight, r);
        setEstado("Foto analizada");
        return;
      }
      setEstado("En vivo");
      // tiempo real: un cuadro a la vez, sin encolar
      while (vivo) {
        const v = video.current!;
        if (v.readyState >= 2 && v.videoWidth) {
          const t = performance.now();
          const r = await detectar(v, v.videoWidth, v.videoHeight);
          if (!vivo) break;
          setMs(Math.round(performance.now() - t));
          setDets(r);
          dibujar(lienzo.current!, v, v.videoWidth, v.videoHeight, r);
        }
        await new Promise((ok) => requestAnimationFrame(() => ok(null)));
      }
    };
    ciclo().catch((e) => setEstado(`Error: ${e instanceof Error ? e.message : e}`));
    return () => {
      vivo = false;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [fuente]);

  const subir = (f: File | undefined) => {
    if (!f) return;
    setEnviado(false);
    setFuente({ tipo: "archivo", url: URL.createObjectURL(f), video: f.type.startsWith("video") });
  };

  const conteo = contar(dets);
  const personas = dets.filter(esPersona).length;

  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal cam" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titulo}>
        <header>
          <div>
            <div className="m3d-kicker"><Camera /> {titulo}</div>
            <b>Detección YOLO en tiempo real</b>
          </div>
          <button className="dui-btn dui-btn-ghost dui-btn-sm dui-btn-square" onClick={cerrar} aria-label="Cerrar"><X /></button>
        </header>

        <div className="cam-cuerpo">
          <div className="cam-vista">
            <canvas ref={lienzo} />
            <video ref={video} muted playsInline hidden />
            <img ref={imagen} alt="" hidden />
            <span className={`cam-estado dui-badge h-auto py-1 font-bold ${estado === "En vivo" ? "text-error" : ""}`}>{estado === "En vivo" ? "● EN VIVO" : estado}</span>
          </div>

          <aside className="cam-lado">
            <div className="dui-stats w-full shrink-0 bg-base-200">
              <div className="dui-stat place-items-center px-2 py-2"><b className="dui-stat-value text-xl">{ms ? `${ms} ms` : "—"}</b><span className="dui-stat-desc">por cuadro</span></div>
              <div className="dui-stat place-items-center px-2 py-2"><b className="dui-stat-value text-xl">{ms ? Math.max(1, Math.round(1000 / ms)) : "—"}</b><span className="dui-stat-desc">cuadros/s</span></div>
              <div className="dui-stat place-items-center px-2 py-2"><b className="dui-stat-value text-xl">{dets.length - personas}</b><span className="dui-stat-desc">objetos</span></div>
            </div>
            <div className="cam-conteo dui-card bg-base-200 p-3">
              <div className="m3d-kicker">Lo que ve</div>
              {conteo.length === 0 && <p className="gris3d">Nada detectado todavía.</p>}
              {conteo.map(([n, c]) => <p key={n}><span>{n}</span><b>{c}</b></p>)}
              {personas > 0 && <p className="privado"><EyeOff /> Hay personas en el cuadro: van difuminadas y no se cuentan</p>}
            </div>
            <div className="flex flex-col gap-2">
              <button className="dui-btn" onClick={() => setFuente({ tipo: "camara" })}><Video /> Cámara en vivo</button>
              <label className="dui-btn"><Upload /> Subir foto o video<input type="file" accept="image/*,video/*" hidden onChange={(e) => subir(e.target.files?.[0])} /></label>
              <button className="dui-btn dui-btn-success" onClick={() => setEnviado(true)} disabled={!dets.length}><Send /> Enviar al Vigía</button>
              {enviado && <p className="nota3d">Listo: queda como evento <code>foto_acopio</code> con el conteo y la foto de evidencia (en demo no se guarda).</p>}
            </div>
            <p className="nota3d">Modelo genérico YOLOv8n (80 clases COCO). Para sacos, pallets y fierro se entrena un YOLO propio con fotos de la obra. La cámara encuadra material: las personas se difuminan.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
