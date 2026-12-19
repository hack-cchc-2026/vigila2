import { useEffect, useState } from "react";
import { supabase } from "../datos";

type Partida = {
  actividad: string; descripcion: string; material: string; unidad: string;
  fecha: string; disponible: number; necesita: number; faltan: number;
};

function esPartida(p: Partial<Partida> | null): p is Partida {
  return !!p && [p.actividad, p.descripcion, p.material, p.unidad, p.fecha].every((s) => typeof s === "string") &&
    [p.disponible, p.necesita, p.faltan].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) &&
    (p.necesita ?? 0) > 0;
}

// El mapa de Libera y la obra de Supabase tienen inventarios distintos. Nunca mezclar los dos.
async function consultarObra(signal: AbortSignal) {
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const casoId = crypto.randomUUID();
  const respuesta = await fetch("/functions/v1/bodega", {
    method: "POST", signal, credentials: "omit",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}`, apikey: anon },
    body: JSON.stringify({ agente: "bodega", casoId, pedido: "proyectar_faltantes", contexto: {} }),
  });
  if (!respuesta.ok) throw new Error("Sin respuesta de Bodega");
  const { datos, agente, casoId: caso } = await respuesta.json();
  if (agente !== "bodega" || caso !== casoId || datos?.demo || !Array.isArray(datos?.proyecciones) ||
    !datos.proyecciones.every(esPartida) || !Array.isArray(datos.preguntas) ||
    !datos.preguntas.every((s: unknown) => typeof s === "string")) throw new Error("Resultado no válido");
  return datos as { proyecciones: Partida[]; preguntas: string[] };
}

export function BodegaObra() {
  const [resultado, setResultado] = useState<Awaited<ReturnType<typeof consultarObra>> | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const actualizar = () => setRevision((n) => n + 1);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    const canal = sb.channel("bodega-3d")
      .on("postgres_changes", { event: "*", schema: "public", table: "inventario" }, actualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "restricciones" }, actualizar)
      .subscribe();
    return () => { void sb.removeChannel(canal); };
  }, []);

  useEffect(() => {
    const control = new AbortController();
    setError(false);
    setResultado(null);
    consultarObra(AbortSignal.any([control.signal, AbortSignal.timeout(12000)])).then((r) => {
      if (!control.signal.aborted) setResultado(r);
    }).catch(() => { if (!control.signal.aborted) setError(true); });
    return () => control.abort();
  }, [revision]);

  return (
    <div className="bod-obra" aria-live="polite">
      <div className="bod-fila"><b>Obra · Supabase</b><button onClick={actualizar}>↻ Actualizar</button></div>
      {error ? <p>No se pudo consultar Bodega. Verifica la conexión y la función desplegada.</p>
        : !resultado ? <p>Consultando existencias…</p>
        : <>
          {resultado.proyecciones.map((p, i) => (
            <div className="bod-partida" key={`${p.actividad}-${p.material}-${i}`}>
              <b>{p.descripcion}</b>
              <span>{p.material} · {p.fecha}</span>
              <div className="bod-fila">
                <span>{p.disponible} / {p.necesita} {p.unidad}</span>
                <strong className={p.faltan ? "bod-riesgo" : "bod-cubierto"}>{p.faltan ? `Faltan ${p.faltan}` : "Cubierto"}</strong>
              </div>
            </div>
          ))}
          {resultado.preguntas.map((pregunta, i) => <p key={i}>{pregunta}</p>)}
          {!resultado.proyecciones.length && !resultado.preguntas.length && <p>Sin partidas para mostrar.</p>}
        </>}
    </div>
  );
}
