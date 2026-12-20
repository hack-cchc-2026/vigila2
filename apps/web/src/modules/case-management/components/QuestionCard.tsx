import { CircleHelp } from "lucide-react";
import type { Question } from "../types";

export function QuestionCard({
  question,
  onAnswer,
  live,
}: {
  question: Question;
  onAnswer: (answer: string) => void;
  live: boolean;
}) {
  return (
    <div className="dui-card site-card question bg-base-100 shadow-sm">
      <div className="dui-card-body">
      <div className="kicker text-primary"><CircleHelp /> La obra pregunta</div>
      <p className="card-text">{question.text}</p>
      <div className="options">
        {question.options.map((option) => (
          <button key={option} className="dui-btn dui-btn-primary" onClick={() => onAnswer(option)} disabled={live} title={live ? "Pendiente: conectar con case-management" : ""}>{option}</button>
        ))}
      </div>
      <p className="note">Un toque. También llega por WhatsApp al capataz.</p>
      </div>
    </div>
  );
}
