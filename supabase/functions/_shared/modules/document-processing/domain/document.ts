export type DocumentItem = {
  material: string;
  quantity: number;
  unit: string;
};

export type ScannedDocument = {
  type: string;
  number: string;
  supplier: string;
  date: string;
  items: DocumentItem[];
  confidence: number;
};
