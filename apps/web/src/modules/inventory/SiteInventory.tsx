import { useEffect, useState } from "react";
import { supabase } from "../../shared/site-data";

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
  const caseId = crypto.randomUUID();
  const respuesta = await fetch("/functions/v1/inventory", {
    method: "POST", signal, credentials: "omit",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}`, apikey: anon },
    body: JSON.stringify({ agent: "inventory", caseId, request: "forecast_shortages", context: {} }),
  });
  if (!respuesta.ok) throw new Error("Sin respuesta de Bodega");
  const { data, agent, caseId: caso } = await respuesta.json();
  if (agent !== "inventory" || caso !== caseId || data?.demo || !Array.isArray(data?.proyecciones) ||
    !data.proyecciones.every(esPartida) || !Array.isArray(data.preguntas) ||
    !data.preguntas.every((s: unknown) => typeof s === "string")) throw new Error("Result no válido");
  return data as { proyecciones: Partida[]; preguntas: string[] };
}

export function BodegaObra() {
  const [resultado, setResult] = useState<Awaited<ReturnType<typeof consultarObra>> | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const actualizar = () => setRevision((n) => n + 1);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    const canal = sb.channel("bodega-3d")
      .on("postgres_changes", { event: "*", schema: "public", table: "inventory" }, actualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "constraints" }, actualizar)
      .subscribe();
    return () => { void sb.removeChannel(canal); };
  }, []);

  useEffect(() => {
    const control = new AbortController();
    setError(false);
    setResult(null);
    consultarObra(AbortSignal.any([control.signal, AbortSignal.timeout(12000)])).then((r) => {
      if (!control.signal.aborted) setResult(r);
    }).catch(() => { if (!control.signal.aborted) setError(true); });
    return () => control.abort();
  }, [revision]);

  return (
    <div className="grid gap-2 [overflow-wrap:anywhere]" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-1.5"><b>Obra · Supabase</b><button className="dui-btn dui-btn-ghost dui-btn-xs" onClick={actualizar}>↻ Actualizar</button></div>
      {error ? <p className="dui-alert dui-alert-error dui-alert-soft">No se pudo consultar Bodega. Verifica la conexión y la función desplegada.</p>
        : !resultado ? <p>Consultando existencias…</p>
        : <>
          {resultado.proyecciones.length > 0 && <ul className="dui-list m-0 p-0">
            {resultado.proyecciones.map((p, i) => (
              <li className="dui-list-row bod-entra flex flex-col gap-2 px-0 py-2" key={`${p.actividad}-${p.material}-${i}`}>
                <b>{p.descripcion}</b>
                <span>{p.material} · {p.fecha}</span>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span>{p.disponible} / {p.necesita} {p.unidad}</span>
                  <strong className={`dui-badge dui-badge-soft ${p.faltan ? "dui-badge-error" : "dui-badge-success"}`}>{p.faltan ? `Faltan ${p.faltan}` : "Cubierto"}</strong>
                </div>
              </li>
            ))}
          </ul>}
          {resultado.preguntas.map((pregunta, i) => <p key={i}>{pregunta}</p>)}
          {!resultado.proyecciones.length && !resultado.preguntas.length && <p>Sin partidas para mostrar.</p>}
        </>}
    </div>
  );
}
