// Botón mágico de voz: mantén presionado, habla, suelta. El agente responde en texto y en voz alta.
import { useRef, useState } from "react";
import { Mic, Volume2, VolumeX, X } from "lucide-react";
import { escuchar, hablar, hayDictado } from "./voice";
import "./voice.css";

export function Asistente({ responder }: { responder: (pregunta: string) => string }) {
  const [oyendo, setOyendo] = useState(false);
  const [pregunta, setPregunta] = useState("");
  const [respuesta, setRespuesta] = useState("");
  const [error, setError] = useState("");
  const [enVoz, setEnVoz] = useState(true);
  const parar = useRef<() => void>(() => {});

  const contestar = (q: string) => {
    if (!q.trim()) return;
    setPregunta(q);
    const r = responder(q);
    setRespuesta(r);
    if (enVoz) hablar(r);
  };

  const empezar = () => {
    setError("");
    setOyendo(true);
    setPregunta("");
    parar.current = escuchar(setPregunta, (t) => { setOyendo(false); contestar(t); }, (m) => { setOyendo(false); setError(m); });
  };
  const soltar = () => {
    if (oyendo) parar.current();
  };

  return (
    <div className="asistente">
      {(pregunta || respuesta || error) && (
        <div className="asis-globo">
          {pregunta && <p className="asis-q"><Mic /> {pregunta}</p>}
          {respuesta && !oyendo && <p className="asis-r">{respuesta}</p>}
          {error && <p className="asis-err">{error}</p>}
          <button className="dui-btn dui-btn-ghost dui-btn-xs dui-btn-circle absolute top-2 right-2" onClick={() => { setPregunta(""); setRespuesta(""); setError(""); speechSynthesis?.cancel(); }} aria-label="Cerrar"><X /></button>
        </div>
      )}
      <div className="asis-barra">
        <button
          className={`asis-mic dui-btn touch-none select-none disabled:pointer-events-auto ${oyendo ? "dui-btn-error animate-pulse" : "dui-btn-primary"}`}
          onPointerDown={empezar}
          onPointerUp={soltar}
          onPointerLeave={soltar}
          disabled={!hayDictado}
          title={hayDictado ? "Mantén presionado y habla" : "Dictado no disponible en este navegador"}
        >
          {oyendo ? "Escuchando… suelta para preguntar" : <><Mic /> Mantén y pregunta</>}
        </button>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); contestar(String(f.get("q") ?? "")); e.currentTarget.reset(); }}>
          <input className="dui-input dui-input-ghost dui-input-sm w-[210px]" name="q" placeholder="o escribe: ¿cómo vamos?" autoComplete="off" />
        </form>
        <button className={`asis-voz dui-btn dui-btn-sm dui-btn-circle ${enVoz ? "" : "opacity-60"}`} onClick={() => setEnVoz(!enVoz)} title="Leer la respuesta en voz alta" aria-label="Leer la respuesta en voz alta" aria-pressed={enVoz}>{enVoz ? <Volume2 /> : <VolumeX />}</button>
      </div>
    </div>
  );
}
