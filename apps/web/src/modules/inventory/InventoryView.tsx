// M2 · Inventario: stock, movements and shortages of the shared week (Libera demo story).
// Figures come from estadoBodega (code), never from the model.
import { useRef, useState } from "react";
import { PackageMinus, Truck } from "lucide-react";
import { PASOS, PEDIDO_CEMENTO } from "../../demo/scenarios/libera";
import { supabase } from "../../shared/site-data";
import { PageHeader } from "../../shared/ui/PageHeader";
import { PendingNotice } from "../../shared/ui/PendingNotice";
import { estadoBodega, pasoConteo } from "./availability";
import { PanelBodega } from "./InventoryPanel";
import { BodegaObra } from "./SiteInventory";

type Props = { paso: number; firmados: Record<number, boolean>; setFirmados: (f: Record<number, boolean>) => void };

export function InventoryView({ paso, firmados, setFirmados }: Props) {
  const [askSite, setAskSite] = useState(false);
  const site = useRef<HTMLElement>(null);
  // The button unmounts on click: keep keyboard focus on its card.
  const showSite = () => {
    setAskSite(true);
    site.current?.focus();
  };
  const p = PASOS[paso];
  const b = estadoBodega(paso, firmados);
  const confirmar = () => setFirmados({ ...firmados, [pasoConteo]: true });
  const movimientos = PASOS.slice(1, paso + 1)
    .map((step, k) => ({ i: k + 1, step, delta: step.stock - PASOS[k].stock }))
    .filter((m) => m.delta !== 0);

  return (
    <div className="shell-page">
      <PageHeader
        kicker="M2 · Inventario"
        title="¿Qué material falta, cuánto y para cuándo?"
        source="Demo · Libera (ficticia)"
        subtitle={`Paso ${paso + 1} · ${p.chip}: ${p.titulo}`}
      />

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="dui-stats stock-summary w-full bg-base-100 shadow-sm" aria-label="Cemento para la losa P4">
            <Stat title="Saldo confirmado" value={b.confirmado} desc="sacos de 25 kg" />
            <Stat title="Salida por confirmar" value={b.pendiente} desc={b.pendiente ? "la confirma Bodega" : "sin diferencias"} />
            <Stat title={p.consumido ? "Usados en losa P4" : "Necesita losa P4"} value={PEDIDO_CEMENTO} desc="jueves" />
            <Stat title={b.pendiente ? "Faltarían" : "Faltan"} value={b.faltan} desc={b.mensaje} tone={b.faltan ? "text-error" : "text-success"} />
          </section>

          <section className="dui-card border border-base-300 bg-base-100 shadow-sm">
            <div className="dui-card-body gap-3">
              <h2 className="dui-card-title text-base">Movimientos del acopio A</h2>
              {movimientos.length === 0 ? (
                <p className="text-sm text-base-content/70">Sin movimientos hasta este paso.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="dui-table dui-table-sm">
                    <thead><tr><th>Paso</th><th>Movimiento</th><th className="text-right">Sacos</th><th>Estado</th></tr></thead>
                    <tbody>
                      {movimientos.map(({ i, step, delta }) => {
                        const observed = delta < 0 && !!step.salidaObservada && !firmados[pasoConteo];
                        const porConfirmar = observed && b.pendiente > 0;
                        return (
                          <tr key={i}>
                            <td>{i + 1} · {step.chip}</td>
                            <td>{delta > 0 ? <><Truck /> Recepción</> : <><PackageMinus /> Salida</>}</td>
                            <td className="text-right font-bold tabular-nums">{delta > 0 ? "+" : "−"}{Math.abs(delta)}</td>
                            <td>
                              <span className={`dui-badge dui-badge-sm whitespace-nowrap ${porConfirmar ? "dui-badge-warning" : "dui-badge-ghost"}`}>
                                {porConfirmar ? "por confirmar" : observed ? "dato de la demo" : "registrada"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <PendingNotice title="Agente de Inventario: pendiente de conectar">
            Las reservas y los pedidos en borrador aún no están disponibles.
            Comprar o cambiar el stock oficial siempre lo firma una persona.
          </PendingNotice>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <PanelBodega demoOnly b={b} consumido={p.consumido} confirmar={confirmar} />
          {/* Supabase holds another stock than the Libera story: never mix both in one card. */}
          {supabase && (
            <section ref={site} tabIndex={-1} className="dui-card border border-base-300 bg-base-100 shadow-sm" aria-label="Obra en vivo">
              <div className="dui-card-body gap-3 text-sm">
                {askSite ? <BodegaObra /> : <button className="dui-btn dui-btn-outline" onClick={showSite}>Consultar obra · en vivo</button>}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function Stat({ title, value, desc, tone = "text-primary" }: { title: string; value: number; desc: string; tone?: string }) {
  return (
    <div className="dui-stat">
      <div className="dui-stat-title">{title}</div>
      <div className={`dui-stat-value tabular-nums ${tone}`}>{value}</div>
      <div className="dui-stat-desc whitespace-normal">{desc}</div>
    </div>
  );
}
