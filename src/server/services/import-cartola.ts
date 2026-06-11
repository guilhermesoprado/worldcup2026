import { Buffer } from "node:buffer";
import {
  GROUP_CODES,
  SEEDED_TEAMS,
  type GroupCode,
  type SeedTeam
} from "../../shared/world-cup.js";

export type ImportedCartolaTeamRow = {
  cartoleiroName: string;
  cartolaTeamName: string;
  cartolaTeamId: number;
  cartolaSlug: string | null;
  cartolaShieldUrl: string | null;
  countryName: string;
  groupCode: GroupCode;
  groupPosition: number;
};

type CartolaLeaguePayload = {
  times: Array<{
    time_id?: number;
    slug?: string | null;
    nome?: string;
    nome_cartola?: string;
    url_escudo_png?: string | null;
    url_escudo_svg?: string | null;
  }>;
};

function looksMojibake(value: string) {
  return /Ã.|Â.|â.|�/.test(value);
}

function decodePossiblyBrokenUtf8(value: string) {
  if (!looksMojibake(value)) {
    return value;
  }

  try {
    return Buffer.from(value, "latin1").toString("utf8");
  } catch {
    return value;
  }
}

function cleanText(value: string | null | undefined) {
  return decodePossiblyBrokenUtf8(String(value ?? ""))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeKey(value: string | null | undefined) {
  return cleanText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toLowerCase();
}

function isGroupCode(value: string): value is GroupCode {
  return GROUP_CODES.includes(value as GroupCode);
}

function buildSeedIndex() {
  const byTeamName = new Map<string, SeedTeam>();
  const byOwnerName = new Map<string, SeedTeam>();

  for (const seed of SEEDED_TEAMS) {
    byTeamName.set(normalizeKey(seed.cartolaTeamName), seed);
    byOwnerName.set(normalizeKey(seed.cartoleiroName), seed);
  }

  return { byTeamName, byOwnerName };
}

export function parseCartolaLeaguePayload(cartolaLeagueJson: string): ImportedCartolaTeamRow[] {
  const rawPayload = JSON.parse(cartolaLeagueJson) as CartolaLeaguePayload;

  if (!rawPayload || !Array.isArray(rawPayload.times)) {
    throw new Error("INVALID_CARTOLA_PAYLOAD");
  }

  const { byTeamName, byOwnerName } = buildSeedIndex();
  const importedRows: ImportedCartolaTeamRow[] = [];
  const missingMatches: string[] = [];

  for (const team of rawPayload.times) {
    const cartolaTeamName = cleanText(team.nome);
    const cartoleiroName = cleanText(team.nome_cartola);
    const cartolaTeamId = Number(team.time_id);
    const teamKey = normalizeKey(cartolaTeamName);
    const ownerKey = normalizeKey(cartoleiroName);
    const matchedSeed = byTeamName.get(teamKey) ?? byOwnerName.get(ownerKey);

    if (!matchedSeed) {
      missingMatches.push(cartolaTeamName || cartoleiroName || String(team.time_id ?? ""));
      continue;
    }

    if (!isGroupCode(matchedSeed.groupCode)) {
      throw new Error("INVALID_GROUP_CODE");
    }

    importedRows.push({
      cartoleiroName: cartoleiroName || matchedSeed.cartoleiroName,
      cartolaTeamName: cartolaTeamName || matchedSeed.cartolaTeamName,
      cartolaTeamId: Number.isFinite(cartolaTeamId) ? cartolaTeamId : 0,
      cartolaSlug: cleanText(team.slug) || null,
      cartolaShieldUrl: cleanText(team.url_escudo_png) || cleanText(team.url_escudo_svg) || null,
      countryName: cleanText(matchedSeed.countryName),
      groupCode: matchedSeed.groupCode,
      groupPosition: matchedSeed.groupPosition
    });
  }

  if (missingMatches.length > 0) {
    throw new Error(`UNMATCHED_CARTOLA_TEAMS:${missingMatches.join(", ")}`);
  }

  if (importedRows.length !== SEEDED_TEAMS.length) {
    throw new Error("INCOMPLETE_CARTOLA_IMPORT");
  }

  return importedRows.sort(
    (left, right) =>
      left.groupCode.localeCompare(right.groupCode) || left.groupPosition - right.groupPosition
  );
}
