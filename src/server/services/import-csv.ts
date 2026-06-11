import type { GroupCode } from "../../shared/world-cup.js";

export type ImportedTeamRow = {
  cartoleiroName: string;
  countryName: string;
  cartolaTeamName: string;
  groupCode: GroupCode;
  groupPosition: number;
};

export function parseTeamsCsv(csvText: string): ImportedTeamRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const [, ...rows] = lines;

  return rows.map((line) => {
    const parts = line.split(",");
    const [
      cartoleiroName,
      countryName,
      cartolaTeamName,
      groupCode,
      groupPosition
    ] = parts.map((part) => part.trim());

    return {
      cartoleiroName,
      countryName,
      cartolaTeamName,
      groupCode: groupCode as GroupCode,
      groupPosition: Number(groupPosition)
    };
  });
}
