// WhatsApp de la obra (simulado): preguntar "¿cómo vamos?", pedir el informe o mandar una nota de voz.
// En vivo, el mismo mensaje entra por Kapso a la función `whatsapp` (Matías), que pide la respuesta a `reporting`.
import { useEffect, useRef, useState } from "react";
import { CheckCheck, Mic } from "lucide-react";
import { hayVivo, informeDelDia, preguntarEnVivo, responder } from "../../modules/case-management";
import { escuchar, hablar, hayDictado } from "../voice/voice";

type Msg = { de: "yo" | "obra"; texto: string; voz?: boolean; hora: string };

const hora = () => new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
const RAPIDAS = ["¿Cómo vamos?", "Informe del día", "¿Qué falta para el jueves?", "¿Qué tengo por firmar?", "¿Hay paros?"];

export function WhatsApp({ paso, firmados }: { paso: number; firmados: Record<number, boolean> }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  // Derived, not stored: the daily report follows the selected step.
  const report: Msg = { de: "obra", texto: `🕕 Reporte de las 18:00\n${informeDelDia(paso, firmados)}`, hora: "18:00" };
  const [oyendo, setOyendo] = useState(false);
  const [parcial, setParcial] = useState("");
  const parar = useRef<() => void>(() => {});
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  const enviar = (texto: string, voz = false) => {
    if (!texto.trim()) return;
    const yo: Msg = { de: "yo", texto, voz, hora: hora() };
    setMsgs((m) => [...m, yo]);
    setTimeout(async () => {
      const r = (await preguntarEnVivo(texto)) ?? responder(texto, paso, firmados);
      setMsgs((m) => [...m, { de: "obra", texto: r, hora: hora() }]);
      if (voz) hablar(r);
    }, 700);
  };

  return (
    <aside className="wa">
      <div className="wa-cab">
        <div className="dui-avatar dui-avatar-placeholder"><div className="w-9 rounded-full bg-base-100 text-primary"><span className="text-xs font-extrabold">V2</span></div></div>
        <div><b>Vigila2 · Obra</b><small>número de la obra · {hayVivo ? "en vivo (base de datos)" : "demo"}</small></div>
      </div>
      <div className="wa-chat">
        {[report, ...msgs].map((m, i) => (
          <div key={i} className={`dui-chat ${m.de === "yo" ? "dui-chat-end" : "dui-chat-start"}`}>
            {m.voz && <span className="wa-voz"><Mic /> nota de voz · transcrita</span>}
            <p className={`dui-chat-bubble ${m.de === "yo" ? "dui-chat-bubble-primary" : ""}`}>{m.texto}</p>
            <small className="dui-chat-footer">{m.hora}{m.de === "yo" && <> <CheckCheck /><span className="sr-only">entregado</span></>}</small>
          </div>
        ))}
        {oyendo && <div className="dui-chat dui-chat-end wa-grabando"><span className="wa-voz"><Mic /> grabando…</span><p className="dui-chat-bubble dui-chat-bubble-primary">{parcial || "…"}</p></div>}
        <div ref={fin} />
      </div>
      <div className="wa-rapidas">
        {RAPIDAS.map((q) => <button key={q} className="dui-btn dui-btn-sm dui-btn-soft dui-btn-secondary" onClick={() => enviar(q)}>{q}</button>)}
      </div>
      <form className="wa-barra" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); enviar(String(f.get("m") ?? "")); e.currentTarget.reset(); }}>
        <input className="dui-input" name="m" placeholder="Mensaje" autoComplete="off" />
        <button
          type="button"
          className={`dui-btn dui-btn-circle wa-mic ${oyendo ? "dui-btn-error animate-pulse" : "dui-btn-secondary"}`}
          disabled={!hayDictado}
          title={hayDictado ? "Mantén para grabar una nota de voz" : "Dictado no disponible: usa Chrome o Edge"}
          onPointerDown={() => { setOyendo(true); setParcial(""); parar.current = escuchar(setParcial, (t) => { setOyendo(false); enviar(t, true); }, () => setOyendo(false)); }}
          onPointerUp={() => oyendo && parar.current()}
          onPointerLeave={() => oyendo && parar.current()}
          aria-label="Grabar nota de voz"
        ><Mic /></button>
      </form>
      <p className="wa-nota">En vivo: WhatsApp → Kapso → <code>whatsapp</code> → <code>reporting</code>. Las notas de voz se transcriben y se responden por texto.</p>
    </aside>
  );
}
