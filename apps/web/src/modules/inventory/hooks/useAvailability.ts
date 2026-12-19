import { useMemo } from "react";
import { estadoBodega } from "../availability";

export function useAvailability(step: number, signed: Record<number, boolean>) {
  return useMemo(() => estadoBodega(step, signed), [step, signed]);
}
