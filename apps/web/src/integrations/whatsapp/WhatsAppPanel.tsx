// Site WhatsApp (simulated): ask «¿cómo vamos?», request the report or send a voice note.
// Live, the same message comes through Kapso to the `whatsapp` function (Matías), which asks `reporting` for the answer.
import { useEffect, useRef, useState } from "react";
import { CheckCheck, Mic } from "lucide-react";
import { hayVivo as isLive, informeDelDia as dailyReport, preguntarEnVivo as askLive, responder as respond } from "../../modules/case-management";
import { listen, speak, canDictate } from "../voice/voice";

type Msg = { from: "me" | "site"; text: string; voice?: boolean; time: string };

const time = () => new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
const QUICK_REPLIES = ["¿Cómo vamos?", "Informe del día", "¿Qué falta para el jueves?", "¿Qué tengo por firmar?", "¿Hay paros?"];

export function WhatsApp({ step, signed }: { step: number; signed: Record<number, boolean> }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  // Derived, not stored: the daily report follows the selected step.
  const report: Msg = { from: "site", text: `🕕 Reporte de las 18:00\n${dailyReport(step, signed)}`, time: "18:00" };
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const stop = useRef<() => void>(() => {});
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  const send = (text: string, voice = false) => {
    if (!text.trim()) return;
    const outgoing: Msg = { from: "me", text, voice, time: time() };
    setMsgs((m) => [...m, outgoing]);
    setTimeout(async () => {
      const r = (await askLive(text)) ?? respond(text, step, signed);
      setMsgs((m) => [...m, { from: "site", text: r, time: time() }]);
      if (voice) speak(r);
    }, 700);
  };

  return (
    <aside className="wa">
      <div className="wa-header">
        <div className="dui-avatar dui-avatar-placeholder"><div className="w-9 rounded-full bg-base-100 text-primary"><span className="text-xs font-extrabold">V2</span></div></div>
        <div><b>Vigila2 · Obra</b><small>número de la obra · {isLive ? "en vivo (base de datos)" : "demo"}</small></div>
      </div>
      <div className="wa-chat">
        {[report, ...msgs].map((m, i) => (
          <div key={i} className={`dui-chat ${m.from === "me" ? "dui-chat-end" : "dui-chat-start"}`}>
            {m.voice && <span className="wa-voice"><Mic /> nota de voz · transcrita</span>}
            <p className={`dui-chat-bubble ${m.from === "me" ? "dui-chat-bubble-primary" : ""}`}>{m.text}</p>
            <small className="dui-chat-footer">{m.time}{m.from === "me" && <> <CheckCheck /><span className="sr-only">entregado</span></>}</small>
          </div>
        ))}
        {listening && <div className="dui-chat dui-chat-end wa-recording"><span className="wa-voice"><Mic /> grabando…</span><p className="dui-chat-bubble dui-chat-bubble-primary">{partial || "…"}</p></div>}
        <div ref={end} />
      </div>
      <div className="wa-quick">
        {QUICK_REPLIES.map((q) => <button key={q} className="dui-btn dui-btn-sm dui-btn-soft dui-btn-secondary" onClick={() => send(q)}>{q}</button>)}
      </div>
      <form className="wa-bar" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); send(String(f.get("m") ?? "")); e.currentTarget.reset(); }}>
        <input className="dui-input" name="m" placeholder="Mensaje" autoComplete="off" />
        <button
          type="button"
          className={`dui-btn dui-btn-circle wa-mic ${listening ? "dui-btn-error animate-pulse" : "dui-btn-secondary"}`}
          disabled={!canDictate}
          title={canDictate ? "Mantén para grabar una nota de voz" : "Dictado no disponible: usa Chrome o Edge"}
          onPointerDown={() => { setListening(true); setPartial(""); stop.current = listen(setPartial, (t) => { setListening(false); send(t, true); }, () => setListening(false)); }}
          onPointerUp={() => listening && stop.current()}
          onPointerLeave={() => listening && stop.current()}
          aria-label="Grabar nota de voz"
        ><Mic /></button>
      </form>
      <p className="wa-note">En vivo: WhatsApp → Kapso → <code>whatsapp</code> → <code>reporting</code>. Las notas de voz se transcriben y se responden por texto.</p>
    </aside>
  );
}
