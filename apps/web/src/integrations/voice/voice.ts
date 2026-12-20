// Browser voice: dictation (Web Speech API) and read-aloud (speechSynthesis). No keys.
// Dictation works in Chrome and Edge (it uses the browser service); elsewhere, the person types.

type Recognizer = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const RecognitionApi = (globalThis as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer })
  .SpeechRecognition ?? (globalThis as unknown as { webkitSpeechRecognition?: new () => Recognizer }).webkitSpeechRecognition;

export const canDictate = !!RecognitionApi;

/** Starts listening; returns a function to stop. Calls `partial` while the person speaks and `final` on release. */
export function listen(partial: (t: string) => void, final: (t: string) => void, error: (m: string) => void): () => void {
  if (!RecognitionApi) {
    error("Este navegador no dicta. Usa Chrome o Edge, o escribe la pregunta.");
    return () => {};
  }
  const r = new RecognitionApi();
  r.lang = "es-CL";
  r.interimResults = true;
  r.continuous = true;
  let text = "";
  r.onresult = (e) => {
    text = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim();
    partial(text);
  };
  r.onerror = (e) => error(e.error === "not-allowed" ? "Sin permiso para el micrófono." : `Dictado: ${e.error}`);
  r.onend = () => final(text);
  r.start();
  return () => r.stop();
}

export function speak(text: string) {
  if (!("speechSynthesis" in globalThis)) return;
  speechSynthesis.cancel();
  const clean = text.replace(/[•📋🟢🟡🔴✅✍️🧱⏸✎✔]/gu, "").replace(/\n+/g, ". ");
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = "es-CL";
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("es"));
  if (voice) u.voice = voice;
  u.rate = 1.05;
  speechSynthesis.speak(u);
}
