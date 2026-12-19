import type { ScannedDocument } from "../domain/document.ts";

export const DEMO_DOCUMENT: ScannedDocument = {
  type: "delivery_note",
  number: "0000 (demo)",
  supplier: "Proveedor ficticio de áridos y cementos",
  date: "2027-12-13",
  items: [{ material: "Cemento 25 kg", quantity: 40, unit: "sacos" }],
  confidence: 0.97,
};
