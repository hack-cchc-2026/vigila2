// Escáner de guías de despacho, facturas y vales: foto → lectura → cruce con el pedido → confirmar.
// En vivo llama a document-processing (Mauricio) con request "scan_document". Sin Supabase, usa una lectura de demo.
import { useState } from "react";
import { Camera, CircleCheck, FileText, Pencil, ScanLine, X } from "lucide-react";
import "../../site-monitoring/cameras/camera.css";

export interface ItemDoc { material: string; cantidad: number; unidad: string }
export interface Lectura {
  tipo: "guia" | "factura" | "vale";
  numero: string;
  proveedor: string;
  fecha: string;
  items: ItemDoc[];
  confianza: number;
}

/** Contrato con `escaneo`: Result.datos debe traer una Lectura. */
async function leerConEscaneo(imagen: string): Promise<{ lectura: Lectura; demo: boolean }> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (url && anon) {
    const r = await fetch(`${url}/functions/v1/document-processing`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}` },
      body: JSON.stringify({ caseId: `guia-${Date.now()}`, agent: "document-processing", request: "scan_document", context: { image: imagen } }),
    });
    if (r.ok) {
      const res = await r.json();
      const reading = res?.data;
      if (reading?.items) {
        return {
          lectura: {
            tipo: reading.type === "delivery_note" ? "guia" : reading.type,
            numero: reading.number,
            proveedor: reading.supplier,
            fecha: reading.date,
            items: reading.items.map((item: { material: string; quantity: number; unit: string }) => ({
              material: item.material, cantidad: item.quantity, unidad: item.unit,
            })),
            confianza: reading.confidence,
          },
          demo: false,
        };
      }
    }
  }
  // demo: la guía del paso 4 de Libera (datos ficticios)
  await new Promise((ok) => setTimeout(ok, 1200));
  return {
    demo: true,
    lectura: {
      tipo: "guia", numero: "0000 (demo)", proveedor: "Proveedor ficticio de áridos y cementos", fecha: "2027-12-13",
      items: [{ material: "Cemento 25 kg", cantidad: 40, unidad: "sacos" }], confianza: 0.97,
    },
  };
}

/** Achica la foto a 1280 px para mandarla al agente. */
async function comprimir(f: File): Promise<string> {
  const img = await createImageBitmap(f);
  const escala = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

export function Escaner({ titulo, cerrar, pedido = { material: "Cemento 25 kg", cantidad: 80, unidad: "sacos", ref: "R-14 · losa P4" } }: {
  titulo: string;
  cerrar: () => void;
  pedido?: { material: string; cantidad: number; unidad: string; ref: string };
}) {
  const [foto, setFoto] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [res, setRes] = useState<{ lectura: Lectura; demo: boolean } | null>(null);
  const [decision, setDecision] = useState<"confirmada" | "corregir" | null>(null);

  const tomar = async (f: File | undefined) => {
    if (!f) return;
    setRes(null);
    setDecision(null);
    const datos = await comprimir(f);
    setFoto(datos);
    setLeyendo(true);
    try {
      setRes(await leerConEscaneo(datos));
    } finally {
      setLeyendo(false);
    }
  };
  const probarDemo = async () => {
    setFoto(null);
    setDecision(null);
    setLeyendo(true);
    setRes(await leerConEscaneo("demo"));
    setLeyendo(false);
  };

  const llegado = res?.lectura.items.find((i) => i.material.toLowerCase().includes(pedido.material.split(" ")[0].toLowerCase()))?.cantidad ?? 0;
  const falta = pedido.cantidad - llegado;

  return (
    <div className="modal-fondo" onClick={cerrar}>
      <div className="modal esc" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titulo}>
        <header>
          <div>
            <div className="m3d-kicker"><ScanLine /> {titulo}</div>
            <b>Escanear guía, factura o vale</b>
          </div>
          <button className="dui-btn dui-btn-ghost dui-btn-sm dui-btn-square" onClick={cerrar} aria-label="Cerrar"><X /></button>
        </header>

        <div className="esc-cuerpo">
          <div className="esc-foto">
            {foto ? <img src={foto} alt="Documento escaneado" /> : <div className="esc-vacio"><FileText /><span>Saca una foto al documento sobre el mesón</span></div>}
            {leyendo && <div className="esc-leyendo"><span className="dui-loading dui-loading-spinner" aria-hidden="true" />Leyendo el documento…</div>}
          </div>

          <aside className="cam-lado">
            <div className="flex flex-col gap-2">
              <label className="dui-btn dui-btn-primary"><Camera /> Sacar foto<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => tomar(e.target.files?.[0])} /></label>
              <button className="dui-btn" onClick={probarDemo}>Probar con la guía de la demo</button>
            </div>

            {res && (
              <>
                <div className="cam-conteo dui-card bg-base-200 p-3">
                  <div className="m3d-kicker">Leído {res.demo ? "(demo)" : "por el agente Escaneo"} · confianza {Math.round(res.lectura.confianza * 100)}%</div>
                  <p><span>Tipo</span><b>{res.lectura.tipo}</b></p>
                  <p><span>N°</span><b>{res.lectura.numero}</b></p>
                  <p><span>Proveedor</span><b>{res.lectura.proveedor}</b></p>
                  <p><span>Fecha</span><b>{res.lectura.fecha}</b></p>
                  {res.lectura.items.map((i) => <p key={i.material}><span>{i.material}</span><b>{i.cantidad} {i.unidad}</b></p>)}
                </div>

                <div className={`esc-cruce dui-card border-2 p-3 ${falta > 0 ? "border-warning" : "border-success"}`}>
                  <div className="m3d-kicker">Cruce con el pedido · {pedido.ref}</div>
                  <div className="dui-stats w-full">
                    <div className="dui-stat place-items-center px-2 py-1"><span className="dui-stat-title">Pedido</span><b className="dui-stat-value text-2xl">{pedido.cantidad}</b></div>
                    <div className="dui-stat place-items-center px-2 py-1"><span className="dui-stat-title">Llegó</span><b className="dui-stat-value text-2xl">{llegado}</b></div>
                    <div className="dui-stat place-items-center px-2 py-1"><span className="dui-stat-title">{falta > 0 ? "Falta" : "Sobra"}</span><b className="dui-stat-value text-2xl">{Math.abs(falta)}</b></div>
                  </div>
                  <p>{falta > 0 ? `Despacho incompleto: la restricción sigue abierta.` : "Despacho completo."}</p>
                </div>

                {decision ? (
                  <p role="status" className={`dui-alert dui-alert-soft ${decision === "confirmada" ? "dui-alert-success" : "dui-alert-warning"}`}>{decision === "confirmada" ? <><CircleCheck /> Recepción confirmada por bodega. Queda la foto de la guía como evidencia.</> : <><Pencil /> Marcada para corregir: bodega revisa el conteo.</>}</p>
                ) : (
                  <div className="flex gap-2">
                    <button className="dui-btn dui-btn-success flex-1" onClick={() => setDecision("confirmada")}>Confirmar recepción</button>
                    <button className="dui-btn flex-1" onClick={() => setDecision("corregir")}>Corregir</button>
                  </div>
                )}
              </>
            )}
            <p className="nota3d">La lectura la hace el agente Escaneo con un LLM de visión. Un material no se da por recibido sin la guía o la confirmación de bodega.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
