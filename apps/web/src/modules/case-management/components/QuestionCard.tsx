import { Camera } from "lucide-react";
import type { Pregunta } from "../types";

export function QuestionCard({
  question,
  onAnswer,
  live,
}: {
  question: Pregunta;
  onAnswer: (answer: string) => void;
  live: boolean;
}) {
  return (
    <div className="dui-card tarjeta pregunta bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker" style={{ color: "#0F766E" }}><Camera /> El Vigía pregunta</div>
      <p className="texto">{question.texto}</p>
      <div className="opciones">
        {question.opciones.map((option) => (
          <button key={option} className="dui-btn dui-btn-primary" onClick={() => onAnswer(option)} disabled={live} title={live ? "Pendiente: conectar con case-management" : ""}>{option}</button>
        ))}
      </div>
      <p className="nota">Un toque. También llega por WhatsApp al capataz.</p>
      </div>
    </div>
  );
}
