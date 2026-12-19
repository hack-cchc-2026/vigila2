// Pestaña «Arquitectura»: qué usamos, dónde está en el repo y qué función cumple.
import { ESTADOS } from "../modules/data";
import { FLUJO, PARTES, PIEZAS } from "./data";
import "../modules/modules.css";
import "./architecture.css";

const CAPAS = ["Agents", "Datos", "Canales", "Vista", "Entrega"] as const;

export function Arquitectura() {
  return (
    <div className="nuc arq" data-theme="vigila2-noche">
      <header className="nuc-cab">
        <div>
          <div className="nuc-kicker">Vigila2 · cómo está armado</div>
          <h1>Arquitectura: qué usamos, dónde y para qué</h1>
          <p className="nuc-sub">Una persona habla, saca una foto o firma. Todo lo demás pasa por esta cadena.</p>
        </div>
      </header>

      <ol className="arq-flujo" aria-label="Recorrido de un evento">
        {FLUJO.map((f, i) => (
          <li key={f.titulo}>
            <span className="arq-icono" aria-hidden="true">{f.icono}</span>
            <b>{f.titulo}</b>
            <small>{f.texto}</small>
            {i < FLUJO.length - 1 && <span className="arq-flecha" aria-hidden="true">→</span>}
          </li>
        ))}
      </ol>

      <section className="nuc-tabla">
        <h2>Dónde escribe cada uno su parte con el modelo</h2>
        <p className="nuc-sub">
          Todos usan lo mismo: <code>supabase/functions/_shared/infrastructure/model.ts</code>. Sin clave del modelo, cada agente devuelve su respuesta de demo.
        </p>
        <div className="nuc-matriz-caja">
          <table className="dui-table">
            <thead>
              <tr>
                <th>Agent</th>
                <th>Dueño</th>
                <th>Archivo</th>
                <th>Función de model.ts</th>
                <th>Para qué</th>
                <th>Esfuerzo</th>
              </tr>
            </thead>
            <tbody>
              {PARTES.map((p) => (
                <tr key={p.agente}>
                  <td>{p.agente}</td>
                  <td>{p.dueno}</td>
                  <td><code>{p.archivo}</code></td>
                  <td><code>{p.usa}</code></td>
                  <td>{p.para}</td>
                  <td><span className={`arq-esf ${p.esfuerzo}`}>{p.esfuerzo}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="arq-nota">
          Modelo: <code>claude-opus-5-5</code> para todos (se cambia con el secreto <code>AGENT_MODEL</code>). El esfuerzo baja el costo donde la tarea es simple.
          Los límites no cambian: el modelo propone; comprar, liberar o cambiar stock lo firma una persona.
        </p>
      </section>

      <section className="nuc-tabla">
        <h2>Lo que usamos</h2>
        <div className="nuc-matriz-caja">
          <table className="dui-table">
            <thead>
              <tr>
                <th>Capa</th>
                <th>Tecnología</th>
                <th>Dónde está</th>
                <th>Qué función cumple</th>
                <th>Dueño</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {CAPAS.flatMap((capa) =>
                PIEZAS.filter((p) => p.capa === capa).map((p, i) => (
                  <tr key={p.tecnologia}>
                    <td className="arq-capa">{i === 0 ? capa : ""}</td>
                    <td><b>{p.tecnologia}</b></td>
                    <td><code>{p.donde}</code></td>
                    <td>{p.funcion}</td>
                    <td>{p.dueno}</td>
                    <td className="nuc-est" style={{ color: ESTADOS[p.estado].color }} title={ESTADOS[p.estado].detalle}>
                      {ESTADOS[p.estado].icono} {ESTADOS[p.estado].nombre}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="nuc-tabla">
        <h2>Para partir con tu agente</h2>
        <ol className="arq-pasos">
          <li>Trae lo último: <code>git pull</code> de <code>main</code> y crea tu rama <code>agente/&lt;nombre&gt;</code>.</li>
          <li>En tu <code>index.ts</code> importa de <code>../_shared/infrastructure/model.ts</code> y reemplaza la respuesta de demo dentro de <code>resolve(mission)</code>.</li>
          <li>Revisa antes de subir: <code>npx -y deno@2 check supabase/functions/&lt;ruta&gt;/index.ts</code>.</li>
          <li>La clave del modelo va en <code>.env</code> o en <code>npx supabase secrets set</code>. Nunca en el repo.</li>
        </ol>
      </section>
    </div>
  );
}
