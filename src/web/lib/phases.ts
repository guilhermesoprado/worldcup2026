export const phaseOrder = [
  "GROUP_STAGE",
  "ROUND_OF_32",
  "ROUND_OF_16",
  "QUARTERFINAL",
  "SEMIFINAL",
  "THIRD_PLACE",
  "FINAL"
] as const;

export const phaseLabels: Record<string, string> = {
  GROUP_STAGE: "Fase de grupos",
  ROUND_OF_32: "Segunda fase",
  ROUND_OF_16: "Oitavas de final",
  QUARTERFINAL: "Quartas de final",
  SEMIFINAL: "Semifinal",
  THIRD_PLACE: "Disputa de 3º lugar",
  FINAL: "Final"
};

export function getPhaseLabel(phase: string) {
  return phaseLabels[phase] ?? phase;
}
