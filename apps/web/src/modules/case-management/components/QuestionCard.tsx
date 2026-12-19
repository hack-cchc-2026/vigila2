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
    <div className="tarjeta pregunta">
      <div className="kicker" style={{ color: "#0F766E" }}>📷 El Vigía pregunta</div>
      <p className="texto">{question.texto}</p>
      <div className="opciones">
        {question.opciones.map((option) => (
          <button key={option} onClick={() => onAnswer(option)} disabled={live} title={live ? "Pendiente: conectar con case-management" : ""}>{option}</button>
        ))}
      </div>
      <p className="nota">Un toque. También llega por WhatsApp al capataz.</p>
    </div>
  );
}
