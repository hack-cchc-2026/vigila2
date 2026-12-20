import { useState } from "react";
import { CircleHelp } from "lucide-react";
import type { Question } from "../types";

type Phase = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; answer: string } | { kind: "closed" };

/** A question is answered with one tap. It never shows signing buttons. */
export function QuestionCard({ question, onAnswer, live }: {
  question: Question;
  onAnswer: (answer: string) => Promise<void>;
  live: boolean;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const warehouse = question.agent === "inventory" || question.agent === "bodega";
  const busy = phase.kind !== "idle" && phase.kind !== "error";
  const send = async (answer: string) => {
    setPhase({ kind: "sending" });
    try {
      await onAnswer(answer);
      setPhase({ kind: "sent" });
    } catch (error) {
      // 409: someone else answered it; retrying would always fail.
      setPhase(String(error).includes("409") ? { kind: "closed" } : { kind: "error", answer });
    }
  };

  return (
    <div className="dui-card site-card question bg-base-100 shadow-sm">
      <div className="dui-card-body">
        {/* agent colour is domain data */}
        <div className="kicker" style={{ color: warehouse ? "#B45309" : "var(--color-primary)" }}>
          {warehouse ? "Bodega avisa" : <><CircleHelp /> La obra pregunta</>}
        </div>
        <p className="card-text">{question.text}</p>
        <div className="options" role="group" aria-label="Respuesta">
          {question.options.map((option) => (
            <button key={option} className="dui-btn dui-btn-primary" onClick={() => send(option)} disabled={busy}>{option}</button>
          ))}
        </div>
        {phase.kind === "sending" && <p className="note" role="status">Enviando…</p>}
        {phase.kind === "sent" && <p className="note" role="status">Respuesta enviada.</p>}
        {phase.kind === "closed" && <p className="note" role="alert">La pregunta ya no está abierta.</p>}
        {phase.kind === "error" && (
          <div role="alert" className="dui-alert dui-alert-error dui-alert-soft">
            <span>No se pudo enviar «{phase.answer}».</span>
            <button className="dui-btn dui-btn-sm" onClick={() => send(phase.answer)}>Reintentar</button>
          </div>
        )}
        {phase.kind === "idle" && <p className="note">{live ? "Un toque. El aviso también puede salir por WhatsApp." : "Un toque. También llega por WhatsApp al capataz."}</p>}
      </div>
    </div>
  );
}
