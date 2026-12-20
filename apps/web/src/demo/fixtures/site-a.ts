/** Site A demo case, floor 3 partitions, activity 4.3.1. */
export const SITE_A_SHORTAGE = {
  material: "plancha-yeso-carton-15mm",
  activity: "4.3.1",
  needed: 120,
  stock: 130,
  reserved: 30,
  available: 100,
  missing: 20,
} as const;

/** Partial receipt of the same delivery note, with no other withdrawals. */
export const SITE_A_PARTIAL_RECEIPT = {
  received: 12,
  missingAfter: 8,
} as const;
