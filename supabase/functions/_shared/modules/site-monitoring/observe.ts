// M1 · site-monitoring: 2D map + stockpile camera
import type { Mission, Result } from "../../contracts/mission.ts";

export async function observe(mission: Mission): Promise<Omit<Result, "caseId" | "agent">> {
  void mission;
  return {
    summary: "Salió ~1 pallet de planchas del acopio A (demo).",
    data: { zone: "acopio-a", material: "plancha-yeso-carton-15mm", delta: -40, confidence: 0.6 },
    evidence: [],
    humanAction: "question",
  };
}
