import type { GroupCode } from "../../shared/world-cup.js";
import { GROUP_CODES } from "../../shared/world-cup.js";
import type { MatchRecord, TeamRecord } from "../data/store.js";

export type TeamStanding = {
  teamId: string;
  cartoleiroName: string;
  cartolaTeamName: string;
  countryName: string;
  groupCode: GroupCode;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  victoryBalance: number;
  cumulativeScore: number;
  position: number;
};

export type ThirdPlaceStanding = TeamStanding & {
  qualified: boolean;
};

type TeamMap = Map<string, TeamRecord>;

function createBaseStanding(team: TeamRecord): Omit<TeamStanding, "position"> {
  return {
    teamId: team.id,
    cartoleiroName: team.cartoleiroName,
    cartolaTeamName: team.cartolaTeamName,
    countryName: team.countryName,
    groupCode: team.groupCode as GroupCode,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    points: 0,
    victoryBalance: 0,
    cumulativeScore: 0
  };
}

export function resolveGroupResult(homeScore: number, awayScore: number) {
  const difference = Math.abs(homeScore - awayScore);

  if (difference <= 5) {
    return {
      resultType: "DRAW" as const,
      winner: null
    };
  }

  return {
    resultType: "WINNER" as const,
    winner: homeScore > awayScore ? "HOME" as const : "AWAY" as const
  };
}

export function resolveKnockoutResult(
  homeScore: number,
  awayScore: number,
  homeCampaignPoints: number,
  awayCampaignPoints: number
) {
  if (homeScore > awayScore) {
    return { resultType: "WINNER", winner: "HOME" as const, isManualReview: false };
  }

  if (awayScore > homeScore) {
    return { resultType: "WINNER", winner: "AWAY" as const, isManualReview: false };
  }

  if (homeCampaignPoints > awayCampaignPoints) {
    return { resultType: "TIEBREAK", winner: "HOME" as const, isManualReview: false };
  }

  if (awayCampaignPoints > homeCampaignPoints) {
    return { resultType: "TIEBREAK", winner: "AWAY" as const, isManualReview: false };
  }

  return { resultType: "MANUAL_REVIEW", winner: null, isManualReview: true };
}

export function buildGroupStandings(teams: TeamRecord[], matches: MatchRecord[]) {
  const teamMap: TeamMap = new Map(teams.map((team) => [team.id, team]));
  const standingsByGroup = new Map<GroupCode, Omit<TeamStanding, "position">[]>();

  for (const groupCode of GROUP_CODES) {
    const groupTeams = teams
      .filter((team) => team.groupCode === groupCode)
      .sort((left, right) => left.groupPosition - right.groupPosition)
      .map((team) => createBaseStanding(team));

    standingsByGroup.set(groupCode, groupTeams);
  }

  const standingByTeamId = new Map<string, Omit<TeamStanding, "position">>();
  for (const groupStandings of standingsByGroup.values()) {
    for (const standing of groupStandings) {
      standingByTeamId.set(standing.teamId, standing);
    }
  }

  for (const match of matches.filter((entry) => entry.phase === "GROUP_STAGE")) {
    if (
      match.homeScore == null ||
      match.awayScore == null ||
      match.homeTeamId == null ||
      match.awayTeamId == null
    ) {
      continue;
    }

    const homeStanding = standingByTeamId.get(match.homeTeamId);
    const awayStanding = standingByTeamId.get(match.awayTeamId);

    if (!homeStanding || !awayStanding) {
      continue;
    }

    homeStanding.played += 1;
    awayStanding.played += 1;
    homeStanding.cumulativeScore += match.homeScore;
    awayStanding.cumulativeScore += match.awayScore;

    const result = resolveGroupResult(match.homeScore, match.awayScore);

    if (result.resultType === "DRAW") {
      homeStanding.draws += 1;
      awayStanding.draws += 1;
      homeStanding.points += 1;
      awayStanding.points += 1;
      continue;
    }

    if (result.winner === "HOME") {
      homeStanding.wins += 1;
      homeStanding.points += 3;
      awayStanding.losses += 1;
    } else {
      awayStanding.wins += 1;
      awayStanding.points += 3;
      homeStanding.losses += 1;
    }
  }

  const finalStandings = new Map<GroupCode, TeamStanding[]>();

  for (const [groupCode, entries] of standingsByGroup.entries()) {
    const ordered = entries
      .map((entry) => ({
        ...entry,
        victoryBalance: entry.wins - entry.losses
      }))
      .sort((left, right) => {
        if (right.points !== left.points) {
          return right.points - left.points;
        }

        if (right.victoryBalance !== left.victoryBalance) {
          return right.victoryBalance - left.victoryBalance;
        }

        if (right.cumulativeScore !== left.cumulativeScore) {
          return right.cumulativeScore - left.cumulativeScore;
        }

        const leftTeam = teamMap.get(left.teamId);
        const rightTeam = teamMap.get(right.teamId);
        return (leftTeam?.groupPosition ?? 0) - (rightTeam?.groupPosition ?? 0);
      })
      .map((entry, index) => ({
        ...entry,
        position: index + 1
      }));

    finalStandings.set(groupCode, ordered);
  }

  return finalStandings;
}

export function buildThirdPlaceRanking(standings: Map<GroupCode, TeamStanding[]>) {
  const thirdPlaceTeams = [...standings.values()]
    .map((entries) => entries.find((entry) => entry.position === 3))
    .filter((entry): entry is TeamStanding => Boolean(entry))
    .sort((left, right) => {
      if (right.points !== left.points) {
        return right.points - left.points;
      }

      if (right.wins !== left.wins) {
        return right.wins - left.wins;
      }

      if (right.cumulativeScore !== left.cumulativeScore) {
        return right.cumulativeScore - left.cumulativeScore;
      }

      return left.groupCode.localeCompare(right.groupCode);
    })
    .map((entry, index) => ({
      ...entry,
      position: index + 1,
      qualified: index < 8
    }));

  return thirdPlaceTeams;
}
