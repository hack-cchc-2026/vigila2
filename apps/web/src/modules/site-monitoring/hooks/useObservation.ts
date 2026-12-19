import { useState } from "react";
import { askSiteMonitoring } from "../api/client";

export function useObservation() {
  const [pending, setPending] = useState(false);
  async function observe(body: unknown) {
    setPending(true);
    try {
      return await askSiteMonitoring(body);
    } finally {
      setPending(false);
    }
  }
  return { observe, pending };
}
