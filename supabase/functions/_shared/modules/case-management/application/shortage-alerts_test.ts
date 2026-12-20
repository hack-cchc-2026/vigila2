import { assertEquals } from "jsr:@std/assert";
import { alertCaseId, alertText, publishShortageAlerts, type AlertStore, type Shortage } from "./shortage-alerts.ts";

const sample: Shortage = {
  actividad: "4.3.1",
  descripcion: "Tabiquería y shafts piso 3",
  destino: "piso-3",
  fecha: "2027-12-15",
  material: "plancha-yeso-carton-15mm",
  unidad: "un",
  necesita: 120,
  disponible: 100,
  faltan: 20,
};

Deno.test("shortage alert keeps the demo figures and does not invent a purchase", () => {
  assertEquals(alertCaseId(sample.material, sample.faltan), "shortage:plancha-yeso-carton-15mm:20");
  assertEquals(
    alertText(sample),
    "Bodega: faltan 20 un de plancha-yeso-carton-15mm para Tabiquería y shafts piso 3. Hay 100 disponibles y se necesitan 120 para el 2027-12-15.",
  );
});

Deno.test("creates one open alert and notifies once", async () => {
  const created: string[] = [];
  const notices: string[] = [];
  const open = new Set<string>();
  const store: AlertStore = {
    findOpen: (caseId) => Promise.resolve(open.has(caseId) ? { id: "q1", case_id: caseId, text: "x" } : null),
    create: ({ caseId }) => {
      open.add(caseId);
      created.push(caseId);
      return Promise.resolve();
    },
    answer: () => Promise.resolve(true),
  };
  const first = await publishShortageAlerts([sample, { ...sample, faltan: 0 }], store, (text) => {
    notices.push(text);
    return Promise.resolve(true);
  });
  const second = await publishShortageAlerts([sample], store, (text) => {
    notices.push(text);
    return Promise.resolve(true);
  });
  assertEquals(first, ["shortage:plancha-yeso-carton-15mm:20"]);
  assertEquals(second, []);
  assertEquals(created.length, 1);
  assertEquals(notices.length, 1);
});
