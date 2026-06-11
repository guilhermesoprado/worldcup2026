import { Router } from "express";
import { readDatabase } from "../data/store.js";
import { buildGroupStandings, buildThirdPlaceRanking } from "../services/competition.js";

export const publicRouter = Router();

publicRouter.get("/overview", async (_request, response) => {
  const database = await readDatabase();
  const state = database.tournament;
  const teams = [...database.teams].sort(
    (left, right) =>
      left.groupCode.localeCompare(right.groupCode) || left.groupPosition - right.groupPosition
  );
  const matches = [...database.matches].sort(
    (left, right) =>
      left.phase.localeCompare(right.phase) ||
      left.roundNumber - right.roundNumber ||
      (left.groupCode ?? "").localeCompare(right.groupCode ?? "")
  );

  const standings = buildGroupStandings(teams, matches);
  const thirds = buildThirdPlaceRanking(standings);

  const currentMatches = matches
    .filter(
      (match) =>
        match.phase === (state?.currentPhase ?? "GROUP_STAGE") &&
        match.roundNumber === (state?.currentRound ?? 1)
    )
    .map((match) => ({
      ...match,
      homeTeam: teams.find((team) => team.id === match.homeTeamId)!,
      awayTeam: teams.find((team) => team.id === match.awayTeamId)!
    }));
  const groupStageMatches = matches
    .filter((match) => match.phase === "GROUP_STAGE")
    .map((match) => ({
      ...match,
      homeTeam: teams.find((team) => team.id === match.homeTeamId)!,
      awayTeam: teams.find((team) => team.id === match.awayTeamId)!
    }));

  response.json({
    tournament: state,
    groups: Object.fromEntries(standings),
    thirdPlaceRanking: thirds,
    currentMatches,
    groupStageMatches,
    totalTeams: teams.length
  });
});

publicRouter.get("/bracket", async (_request, response) => {
  const database = await readDatabase();
  const teams = database.teams;
  const phaseOrder = [
    "ROUND_OF_32",
    "ROUND_OF_16",
    "QUARTERFINAL",
    "SEMIFINAL",
    "THIRD_PLACE",
    "FINAL"
  ] as const;

  const matches = database.matches
    .filter((match) => match.phase !== "GROUP_STAGE")
    .map((match) => ({
      ...match,
      homeTeam: teams.find((team) => team.id === match.homeTeamId) ?? null,
      awayTeam: teams.find((team) => team.id === match.awayTeamId) ?? null
    }))
    .sort(
      (left, right) =>
        phaseOrder.indexOf(left.phase as (typeof phaseOrder)[number]) -
          phaseOrder.indexOf(right.phase as (typeof phaseOrder)[number]) ||
        (left.bracketSlot ?? "").localeCompare(right.bracketSlot ?? "")
    );

  response.json({ matches });
});
