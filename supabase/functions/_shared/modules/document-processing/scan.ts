// M4 · document-processing: delivery notes, vouchers, invoices, QR, drawings, progress
// Web contract:
//   { agent: "document-processing", request: "scan_document", context: { image: "data:image/jpeg;base64,..." } }
// Result.data:
//   { type, number, supplier, date, items: [{ material, quantity, unit }], confidence }
import type { Mission, Result } from "../../contracts/mission.ts";

export async function scan(mission: Mission): Promise<Omit<Result, "caseId" | "agent">> {
  void mission;
  return {
    summary: "Guía leída: 40 sacos de cemento 25 kg en acopio A (demo).",
    data: {
      type: "delivery_note",
      number: "0000 (demo)",
      supplier: "Proveedor ficticio de áridos y cementos",
      date: "2027-12-13",
      items: [{ material: "Cemento 25 kg", quantity: 40, unit: "sacos" }],
      confidence: 0.97,
    },
    evidence: [],
    humanAction: "none",
  };
}
