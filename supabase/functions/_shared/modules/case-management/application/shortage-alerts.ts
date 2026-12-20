// Turns inventory shortages into one app alert and, if configured, a WhatsApp notice.
// Does not change stock, buy, or open an approval.

export type Shortage = {
  actividad: string;
  descripcion: string;
  destino: string | null;
  fecha: string;
  material: string;
  unidad: string;
  necesita: number;
  disponible: number;
  faltan: number;
};

export type OpenAlert = {
  id: string;
  case_id: string | null;
  text: string;
};

export type AlertStore = {
  findOpen(caseId: string): Promise<OpenAlert | null>;
  create(alert: { caseId: string; zoneId: string | null; text: string }): Promise<void>;
  answer(id: string, answer: string): Promise<boolean>;
};

export function alertCaseId(material: string, faltan: number) {
  return `shortage:${material}:${faltan}`;
}

export function alertText(item: Shortage) {
  return `Bodega: faltan ${item.faltan} ${item.unidad} de ${item.material} para ${item.descripcion}. Hay ${item.disponible} disponibles y se necesitan ${item.necesita} para el ${item.fecha}.`;
}

export async function publishShortageAlerts(
  shortages: Shortage[],
  store: AlertStore,
  notify: (text: string) => Promise<boolean>,
) {
  const created: string[] = [];
  for (const item of shortages.filter((row) => row.faltan > 0)) {
    const caseId = alertCaseId(item.material, item.faltan);
    if (await store.findOpen(caseId)) continue;
    const text = alertText(item);
    await store.create({ caseId, zoneId: item.destino, text });
    created.push(caseId);
    await notify(text).catch(() => false);
  }
  return created;
}
