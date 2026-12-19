// Voz en el navegador: dictado (Web Speech API) y lectura en voz alta (speechSynthesis). Sin claves.
// El dictado funciona en Chrome y Edge (usa el servicio del navegador); en otros, se escribe.

type Reconocedor = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const Clase = (globalThis as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor })
  .SpeechRecognition ?? (globalThis as unknown as { webkitSpeechRecognition?: new () => Reconocedor }).webkitSpeechRecognition;

export const hayDictado = !!Clase;

/** Empieza a escuchar; devuelve una función para terminar. Llama a `parcial` mientras hablas y a `final` al soltar. */
export function escuchar(parcial: (t: string) => void, final: (t: string) => void, error: (m: string) => void): () => void {
  if (!Clase) {
    error("Este navegador no dicta. Usa Chrome o Edge, o escribe la pregunta.");
    return () => {};
  }
  const r = new Clase();
  r.lang = "es-CL";
  r.interimResults = true;
  r.continuous = true;
  let texto = "";
  r.onresult = (e) => {
    texto = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim();
    parcial(texto);
  };
  r.onerror = (e) => error(e.error === "not-allowed" ? "Sin permiso para el micrófono." : `Dictado: ${e.error}`);
  r.onend = () => final(texto);
  r.start();
  return () => r.stop();
}

export function hablar(texto: string) {
  if (!("speechSynthesis" in globalThis)) return;
  speechSynthesis.cancel();
  const limpio = texto.replace(/[•📋🟢🟡🔴✅✍️🧱⏸✎✔]/gu, "").replace(/\n+/g, ". ");
  const u = new SpeechSynthesisUtterance(limpio);
  u.lang = "es-CL";
  const voz = speechSynthesis.getVoices().find((v) => v.lang.startsWith("es"));
  if (voz) u.voice = voz;
  u.rate = 1.05;
  speechSynthesis.speak(u);
}
