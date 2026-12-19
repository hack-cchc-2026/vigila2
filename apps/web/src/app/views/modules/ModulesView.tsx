// Pestaña «Núcleos»: los 6 agentes + orquestador, con autor, fuentes y funcionalidades.
import { useState } from "react";
import { AGENTES_MOD, EQUIPO, ESTADOS, Estado, FUENTES, MODULOS, NUCLEOS, POR_ACORDAR } from "./data";
import "./modules.css";

const ORDEN: Estado[] = ["hecho", "demo", "plan"];

export function Nucleos() {
  const [filtro, setFiltro] = useState<Estado | null>(null);
  const todas = NUCLEOS.flatMap((n) => n.funcionalidades);
  const cuenta = (e: Estado) => todas.filter((f) => f.estado === e).length;

  return (
    <div className="nuc" data-theme="vigila2-noche">
      <header className="nuc-cab">
        <div>
          <div className="nuc-kicker">Vigila2 · Track 02 · Agents para la obra</div>
          <h1>Los cinco módulos de la obra</h1>
          <p className="nuc-sub">Quién lo hace, de dónde lee y qué hace cada módulo. WhatsApp, voz y cámara son canales. Proponer sí; comprar, liberar o cambiar stock lo firma una persona.</p>
        </div>
        <div className="nuc-filtros" role="group" aria-label="Filtrar funcionalidades por estado">
          <button className={`dui-btn dui-btn-sm ${filtro === null ? "dui-btn-primary" : ""}`} onClick={() => setFiltro(null)}>
            Todas <b>{todas.length}</b>
          </button>
          {ORDEN.map((e) => (
            <button key={e} className={`dui-btn dui-btn-sm ${filtro === e ? "dui-btn-primary" : ""}`} onClick={() => setFiltro(filtro === e ? null : e)} title={ESTADOS[e].detalle}>
              <span style={{ color: ESTADOS[e].color }}>{ESTADOS[e].icono}</span> {ESTADOS[e].nombre} <b>{cuenta(e)}</b>
            </button>
          ))}
        </div>
      </header>

      <ul className="nuc-equipo" aria-label="Equipo">
        {EQUIPO.map((e) => (
          <li key={e.persona}>
            <span className="nuc-puntos">
              {e.colores.map((c) => (
                <span key={c} className="nuc-punto" style={{ background: c }} />
              ))}
            </span>
            <b>{e.persona}</b> {e.rol}
          </li>
        ))}
      </ul>

      <div className="nuc-grilla">
        {NUCLEOS.map((n) => {
          const fs = n.funcionalidades.filter((f) => !filtro || f.estado === filtro);
          return (
            <article key={n.id} className="dui-card nuc-tarjeta bg-base-100 shadow-sm" style={{ borderTopColor: n.color }}>
              <div className="nuc-tit">
                <span className="nuc-punto" style={{ background: n.color }} />
                <div>
                  <h2>{n.nombre}</h2>
                  <p className="nuc-autor">
                    {n.autor} · <code>functions/{n.funcion}</code>
                  </p>
                </div>
              </div>
              <p className="nuc-problema">{n.problema}</p>

              <div className="nuc-etq">Lee de</div>
              <ul className="nuc-fuentes">
                {n.fuentes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>

              <div className="nuc-etq">Hace</div>
              <ul className="nuc-func">
                {fs.map((f) => (
                  <li key={f.texto}>
                    <span className="nuc-est" style={{ color: ESTADOS[f.estado].color }} title={ESTADOS[f.estado].detalle}>
                      {ESTADOS[f.estado].icono} {ESTADOS[f.estado].nombre}
                    </span>
                    <span>
                      {f.texto}
                      {f.donde && <small> · {f.donde}</small>}
                    </span>
                  </li>
                ))}
                {fs.length === 0 && <li className="nuc-vacio">Nada en este estado.</li>}
              </ul>

              <p className="nuc-limite">🔒 {n.limite}</p>
            </article>
          );
        })}
      </div>

      <section className="nuc-tabla">
        <h2>Diez funciones · cinco módulos</h2>
        <p className="nuc-sub">
          Cada regla de negocio tiene un responsable y los demás reutilizan su resultado. Fuente: <code>REMATCH.md</code> §2.
        </p>
        <div className="nuc-matriz-caja">
          <table className="dui-table nuc-matriz">
            <thead>
              <tr>
                <th>Módulo</th>
                {AGENTES_MOD.map((a) => (
                  <th key={a.id}>
                    <span className="nuc-punto" style={{ background: a.color }} /> {a.nombre}
                  </th>
                ))}
                <th>Qué comparten</th>
              </tr>
            </thead>
            <tbody>
              {MODULOS.map((m) => (
                <tr key={m.n}>
                  <td>{m.n}. {m.nombre}</td>
                  {AGENTES_MOD.map((a) => {
                    const r = m.rol[a.id];
                    return (
                      <td key={a.id} className={`rol ${r ?? ""}`} title={r === "L" ? `${a.nombre} lidera` : r === "P" ? `${a.nombre} participa` : ""}>
                        {r === "L" ? "● Lidera" : r === "P" ? "○" : ""}
                      </td>
                    );
                  })}
                  <td className="comparte">{m.comparte}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="nuc-acordar">
          <div className="nuc-etq">Falta acordar</div>
          <ul>
            {POR_ACORDAR.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="nuc-tabla">
        <h2>Fuentes de información</h2>
        <p className="nuc-sub">Cada dato tiene origen. Todos los datos de obra son ficticios; no hay datos personales reales.</p>
        <table className="dui-table">
          <thead>
            <tr>
              <th>Fuente</th>
              <th>Origen</th>
              <th>Contenido</th>
              <th>La usa</th>
            </tr>
          </thead>
          <tbody>
            {FUENTES.map((f) => (
              <tr key={f.fuente}>
                <td>{f.fuente}</td>
                <td>{f.origen}</td>
                <td>{f.contenido}</td>
                <td>{f.usa}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
