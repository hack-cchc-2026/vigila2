// Voice button: hold, speak, release. The agent answers in text and out loud.
import { useRef, useState } from "react";
import { Mic, Volume2, VolumeX, X } from "lucide-react";
import { listen, speak, canDictate } from "./voice";
import "./voice.css";

export function Assistant({ respond }: { respond: (question: string) => string }) {
  const [listening, setListening] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [readAloud, setReadAloud] = useState(true);
  const stop = useRef<() => void>(() => {});

  const reply = (q: string) => {
    if (!q.trim()) return;
    setQuestion(q);
    const r = respond(q);
    setAnswer(r);
    if (readAloud) speak(r);
  };

  const start = () => {
    setError("");
    setListening(true);
    setQuestion("");
    stop.current = listen(setQuestion, (t) => { setListening(false); reply(t); }, (m) => { setListening(false); setError(m); });
  };
  const release = () => {
    if (listening) stop.current();
  };

  return (
    <div className="assistant">
      {(question || answer || error) && (
        <div className="assistant-bubble">
          {question && <p className="assistant-question"><Mic /> {question}</p>}
          {answer && !listening && <p className="assistant-reply">{answer}</p>}
          {error && <p className="assistant-error">{error}</p>}
          <button className="dui-btn dui-btn-ghost dui-btn-xs dui-btn-circle absolute top-2 right-2" onClick={() => { setQuestion(""); setAnswer(""); setError(""); speechSynthesis?.cancel(); }} aria-label="Cerrar"><X /></button>
        </div>
      )}
      <div className="assistant-bar">
        <button
          className={`assistant-mic dui-btn touch-none select-none disabled:pointer-events-auto ${listening ? "dui-btn-error animate-pulse" : "dui-btn-primary"}`}
          onPointerDown={start}
          onPointerUp={release}
          onPointerLeave={release}
          disabled={!canDictate}
          title={canDictate ? "Mantén presionado y habla" : "Dictado no disponible en este navegador"}
        >
          {listening ? "Escuchando… suelta para preguntar" : <><Mic /> Mantén y pregunta</>}
        </button>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); reply(String(f.get("q") ?? "")); e.currentTarget.reset(); }}>
          <input className="dui-input dui-input-ghost dui-input-sm w-[210px]" name="q" placeholder="o escribe: ¿cómo vamos?" autoComplete="off" />
        </form>
        <button className={`assistant-voice dui-btn dui-btn-sm dui-btn-circle ${readAloud ? "" : "opacity-60"}`} onClick={() => setReadAloud(!readAloud)} title="Leer la respuesta en voz alta" aria-label="Leer la respuesta en voz alta" aria-pressed={readAloud}>{readAloud ? <Volume2 /> : <VolumeX />}</button>
      </div>
    </div>
  );
}
