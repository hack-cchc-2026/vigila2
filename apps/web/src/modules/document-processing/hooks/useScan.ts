import { useState } from "react";
import { scanDocument } from "../api/client";

export function useScan() {
  const [pending, setPending] = useState(false);
  async function scan(image: string) {
    setPending(true);
    try {
      return await scanDocument(image);
    } finally {
      setPending(false);
    }
  }
  return { scan, pending };
}
