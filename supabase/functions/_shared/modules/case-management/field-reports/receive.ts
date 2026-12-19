// M5 · field-reports: error, doubt or risk from voice or photo, just culture
import type { Mission, Result } from "../../../contracts/mission.ts";

export async function receive(mission: Mission): Promise<Omit<Result, "caseId" | "agent">> {
  void mission;
  return {
    summary: "Aviso: fierro de otro diámetro en piso 7; enrutado a bodega y capataz (demo).",
    data: { zone: "piso-7", danger: false, role: ["bodega", "capataz"] },
    evidence: [],
    humanAction: "none",
  };
}
