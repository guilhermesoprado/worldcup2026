import { randomUUID } from "node:crypto";
import { ROUND_OF_32_SLOTS, type Phase } from "../../shared/world-cup.js";
import thirdPlaceMatrix from "../../../data/third-place-matrix.json" with { type: "json" };
import type { DatabaseRecord, MatchRecord, TeamRecord } from "../data/store.js";
import type { TeamStanding, ThirdPlaceStanding } from "./competition.js";

type QualifiedTeamMap = Map<string, TeamRecord>;

type KnockoutPhaseDefinition = {
  id: string;
  phase: Phase;
  roundNumber: number;
  sourceHomeMatchId: string | null;
  sourceHomeOutcome: "WINNER" | "LOSER" | null;
  sourceAwayMatchId: string | null;
  sourceAwayOutcome: "WINNER" | "LOSER" | null;
};

const KNOCKOUT_TREE: KnockoutPhaseDefinition[] = [
  { id: "M89", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M73", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M75", sourceAwayOutcome: "WINNER" },
  { id: "M90", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M74", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M77", sourceAwayOutcome: "WINNER" },
  { id: "M91", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M76", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M78", sourceAwayOutcome: "WINNER" },
  { id: "M92", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M79", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M80", sourceAwayOutcome: "WINNER" },
  { id: "M93", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M83", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M84", sourceAwayOutcome: "WINNER" },
  { id: "M94", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M81", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M82", sourceAwayOutcome: "WINNER" },
  { id: "M95", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M86", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M88", sourceAwayOutcome: "WINNER" },
  { id: "M96", phase: "ROUND_OF_16", roundNumber: 1, sourceHomeMatchId: "M85", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M87", sourceAwayOutcome: "WINNER" },
  { id: "M97", phase: "QUARTERFINAL", roundNumber: 1, sourceHomeMatchId: "M89", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M90", sourceAwayOutcome: "WINNER" },
  { id: "M98", phase: "QUARTERFINAL", roundNumber: 1, sourceHomeMatchId: "M93", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M94", sourceAwayOutcome: "WINNER" },
  { id: "M99", phase: "QUARTERFINAL", roundNumber: 1, sourceHomeMatchId: "M91", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M92", sourceAwayOutcome: "WINNER" },
  { id: "M100", phase: "QUARTERFINAL", roundNumber: 1, sourceHomeMatchId: "M95", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M96", sourceAwayOutcome: "WINNER" },
  { id: "M101", phase: "SEMIFINAL", roundNumber: 1, sourceHomeMatchId: "M97", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M98", sourceAwayOutcome: "WINNER" },
  { id: "M102", phase: "SEMIFINAL", roundNumber: 1, sourceHomeMatchId: "M99", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M100", sourceAwayOutcome: "WINNER" },
  { id: "M103", phase: "THIRD_PLACE", roundNumber: 1, sourceHomeMatchId: "M101", sourceHomeOutcome: "LOSER", sourceAwayMatchId: "M102", sourceAwayOutcome: "LOSER" },
  { id: "M104", phase: "FINAL", roundNumber: 1, sourceHomeMatchId: "M101", sourceHomeOutcome: "WINNER", sourceAwayMatchId: "M102", sourceAwayOutcome: "WINNER" }
];

function buildDirectQualifiers(
  standings: Map<string, TeamStanding[]>,
  teams: TeamRecord[]
): QualifiedTeamMap {
  const byCountry = new Map(teams.map((team) => [team.countryName, team]));
  const qualified = new Map<string, TeamRecord>();

  for (const [groupCode, entries] of standings.entries()) {
    const first = entries.find((entry) => entry.position === 1);
    const second = entries.find((entry) => entry.position === 2);

    if (first) {
      const team = byCountry.get(first.countryName);
      if (team) {
        qualified.set(`1${groupCode}`, team);
      }
    }

    if (second) {
      const team = byCountry.get(second.countryName);
      if (team) {
        qualified.set(`2${groupCode}`, team);
      }
    }
  }

  return qualified;
}

function assignBestThirdTeams(
  thirdPlaceRanking: ThirdPlaceStanding[]
) {
  const qualifiedThirds = thirdPlaceRanking.filter((team) => team.qualified);
  const combinationKey = qualifiedThirds
    .map((team) => team.groupCode)
    .sort()
    .join("");
  const matrixEntry = (thirdPlaceMatrix as Array<{
    combinationKey: string;
    slots: Record<string, string>;
  }>).find((entry) => entry.combinationKey === combinationKey);

  if (!matrixEntry) {
    throw new Error(`Combinacao oficial nao encontrada para terceiros: ${combinationKey}.`);
  }

  const teamByLabel = new Map<string, TeamStanding>(
    qualifiedThirds.map((team) => [`3${team.groupCode}`, team])
  );
  const assignments = new Map<string, TeamStanding>();

  for (const [groupWinnerSlot, thirdPlaceLabel] of Object.entries(matrixEntry.slots)) {
    const bracketSlot = ROUND_OF_32_SLOTS.find((slot) => slot.homeLabel === groupWinnerSlot)?.bracketSlot;
    const assignedTeam = teamByLabel.get(thirdPlaceLabel);

    if (!bracketSlot || !assignedTeam) {
      throw new Error(`Matriz oficial invalida para ${groupWinnerSlot} em ${combinationKey}.`);
    }

    assignments.set(bracketSlot, assignedTeam);
  }

  return assignments;
}

export function generateKnockoutMatches(
  database: DatabaseRecord,
  standings: Map<string, TeamStanding[]>,
  thirdPlaceRanking: ThirdPlaceStanding[]
) {
  const timestamp = new Date().toISOString();
  const qualifiedByLabel = buildDirectQualifiers(standings, database.teams);
  const thirdAssignments = assignBestThirdTeams(thirdPlaceRanking);
  const byCountry = new Map(database.teams.map((team) => [team.countryName, team]));

  const roundOf32: MatchRecord[] = ROUND_OF_32_SLOTS.map((slot) => {
    const homeTeam = qualifiedByLabel.get(slot.homeLabel);
    const thirdTeam = thirdAssignments.get(slot.bracketSlot);
    const awayTeam = slot.awayLabel.startsWith("3")
      ? thirdTeam
        ? byCountry.get(thirdTeam.countryName)
        : null
      : qualifiedByLabel.get(slot.awayLabel) ?? null;

    if (!homeTeam || !awayTeam) {
      throw new Error(`Nao foi possivel montar o confronto ${slot.bracketSlot}.`);
    }

    return {
      id: randomUUID(),
      phase: "ROUND_OF_32",
      roundNumber: 1,
      groupCode: null,
      bracketSlot: slot.bracketSlot,
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeScore: null,
      awayScore: null,
      liveHomeScore: null,
      liveAwayScore: null,
      resultType: null,
      winnerTeamId: null,
      loserTeamId: null,
      isManualReview: false,
      status: "pending",
      scoreSource: null,
      scoreSourceRound: null,
      scoreSyncedAt: null,
      liveScoreUpdatedAt: null,
      sourceHomeMatchId: null,
      sourceHomeOutcome: null,
      sourceAwayMatchId: null,
      sourceAwayOutcome: null,
      createdAt: timestamp,
      updatedAt: timestamp
    };
  });

  const knockoutTree: MatchRecord[] = KNOCKOUT_TREE.map((definition) => ({
    id: randomUUID(),
    phase: definition.phase,
    roundNumber: definition.roundNumber,
    groupCode: null,
    bracketSlot: definition.id,
    homeTeamId: null,
    awayTeamId: null,
    homeScore: null,
    awayScore: null,
    liveHomeScore: null,
    liveAwayScore: null,
    resultType: null,
    winnerTeamId: null,
    loserTeamId: null,
    isManualReview: false,
    status: "pending",
    scoreSource: null,
    scoreSourceRound: null,
    scoreSyncedAt: null,
    liveScoreUpdatedAt: null,
    sourceHomeMatchId: definition.sourceHomeMatchId,
    sourceHomeOutcome: definition.sourceHomeOutcome,
    sourceAwayMatchId: definition.sourceAwayMatchId,
    sourceAwayOutcome: definition.sourceAwayOutcome,
    createdAt: timestamp,
    updatedAt: timestamp
  }));

  return [...roundOf32, ...knockoutTree];
}

export function propagateKnockoutTeams(database: DatabaseRecord) {
  const slotMap = new Map(
    database.matches
      .filter((match) => match.bracketSlot)
      .map((match) => [match.bracketSlot as string, match])
  );

  for (const match of database.matches.filter((entry) => entry.phase !== "GROUP_STAGE")) {
    if (match.sourceHomeMatchId) {
      const source = slotMap.get(match.sourceHomeMatchId);
      match.homeTeamId =
        match.sourceHomeOutcome === "LOSER" ? source?.loserTeamId ?? null : source?.winnerTeamId ?? null;
    }

    if (match.sourceAwayMatchId) {
      const source = slotMap.get(match.sourceAwayMatchId);
      match.awayTeamId =
        match.sourceAwayOutcome === "LOSER" ? source?.loserTeamId ?? null : source?.winnerTeamId ?? null;
    }

    if (!match.homeTeamId || !match.awayTeamId) {
      match.status = "pending";
      match.homeScore = null;
      match.awayScore = null;
      match.liveHomeScore = null;
      match.liveAwayScore = null;
      match.resultType = null;
      match.winnerTeamId = null;
      match.loserTeamId = null;
      match.isManualReview = false;
      match.scoreSource = null;
      match.scoreSourceRound = null;
      match.scoreSyncedAt = null;
      match.liveScoreUpdatedAt = null;
    }
  }
}
