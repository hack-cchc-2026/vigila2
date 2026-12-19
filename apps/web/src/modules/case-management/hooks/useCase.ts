import { useState } from "react";
import { askCaseManagement } from "../api/client";

export function useCase() {
  const [pending, setPending] = useState(false);
  async function send(body: unknown) {
    setPending(true);
    try {
      return await askCaseManagement(body);
    } finally {
      setPending(false);
    }
  }
  return { send, pending };
}
