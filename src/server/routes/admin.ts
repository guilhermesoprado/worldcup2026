import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { GROUP_MATCH_PATTERNS, type Phase } from "../../shared/world-cup.js";
import {
  readDatabase,
  withDatabase,
  type MatchRecord,
  type TeamRecord
} from "../data/store.js";
import { requireAuth } from "../middleware/require-auth.js";
import {
  buildGroupStandings,
  buildThirdPlaceRanking,
  resolveGroupResult,
  resolveKnockoutResult
} from "../services/competition.js";
import {
  parseCartolaLeaguePayload,
  type ImportedCartolaTeamRow
} from "../services/import-cartola.js";
import {
  generateKnockoutMatches,
  propagateKnockoutTeams
} from "../services/knockout.js";

const scoreSchema = z.object({
  homeScore: z.number().min(0),
  awayScore: z.number().min(0)
});

const teamSchema = z.object({
  cartoleiroName: z.string().min(1),
  cartolaTeamName: z.string().min(1),
  cartolaTeamId: z.number().nullable().optional(),
  cartolaSlug: z.string().nullable().optional(),
  cartolaShieldUrl: z.string().nullable().optional(),
  countryName: z.string().min(1),
  groupCode: z.string().length(1),
  groupPosition: z.number().min(1).max(4)
});

const stateSchema = z.object({
  currentPhase: z.enum([
    "GROUP_STAGE",
    "ROUND_OF_32",
    "ROUND_OF_16",
    "QUARTERFINAL",
    "SEMIFINAL",
    "THIRD_PLACE",
    "FINAL"
  ] satisfies [Phase, ...Phase[]]),
  currentRound: z.number().min(1)
});

const importSchema = z.object({
  cartolaLeagueJson: z.string().min(1)
});

export const adminRouter = Router();

adminRouter.use(requireAuth);

adminRouter.get("/dashboard", async (_request, response) => {
  const database = await readDatabase();
  const state = database.tournament;
  const teams = [...database.teams].sort(
    (left, right) =>
      left.groupCode.localeCompare(right.groupCode) || left.groupPosition - right.groupPosition
  );
  const matches = [...database.matches]
    .sort(
      (left, right) =>
        left.phase.localeCompare(right.phase) ||
        left.roundNumber - right.roundNumber ||
        (left.groupCode ?? "").localeCompare(right.groupCode ?? "")
    )
    .map((match) => ({
      ...match,
      homeTeam: teams.find((team) => team.id === match.homeTeamId)!,
      awayTeam: teams.find((team) => team.id === match.awayTeamId)!
    }));

  const standings = buildGroupStandings(teams, database.matches);
  const thirdPlaceRanking = buildThirdPlaceRanking(standings);

  response.json({
    tournament: state,
    groups: Object.fromEntries(standings),
    thirdPlaceRanking,
    matches,
    knockoutReady: teams.length > 0 && database.matches.every((match) =>
      match.phase !== "GROUP_STAGE" || (match.homeScore != null && match.awayScore != null)
    )
  });
});

adminRouter.get("/bracket", async (_request, response) => {
  const database = await readDatabase();
  const matches = database.matches
    .filter((match) => match.phase !== "GROUP_STAGE")
    .map((match) => ({
      ...match,
      homeTeam: database.teams.find((team) => team.id === match.homeTeamId) ?? null,
      awayTeam: database.teams.find((team) => team.id === match.awayTeamId) ?? null
    }));

  response.json({ matches });
});

adminRouter.get("/teams", async (_request, response) => {
  const teams = [...(await readDatabase()).teams].sort(
    (left, right) =>
      left.groupCode.localeCompare(right.groupCode) || left.groupPosition - right.groupPosition
  );

  response.json({ teams });
});

adminRouter.post("/teams", async (request, response) => {
  const parsed = teamSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados do time invalidos." });
    return;
  }

  const timestamp = new Date().toISOString();
  const team = await withDatabase((database) => {
    const created: TeamRecord = {
      id: randomUUID(),
      ...parsed.data,
      cartolaTeamId: parsed.data.cartolaTeamId ?? null,
      cartolaSlug: parsed.data.cartolaSlug ?? null,
      cartolaShieldUrl: parsed.data.cartolaShieldUrl ?? null,
      isActive: true,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    database.teams.push(created);
    return created;
  });

  response.status(201).json({ team });
});

adminRouter.put("/teams/:id", async (request, response) => {
  const parsed = teamSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados do time invalidos." });
    return;
  }

  const team = await withDatabase((database) => {
    const existing = database.teams.find((entry) => entry.id === request.params.id);

    if (!existing) {
      throw new Error("NOT_FOUND");
    }

    Object.assign(existing, parsed.data, { updatedAt: new Date().toISOString() });
    return existing;
  });

  response.json({ team });
});

adminRouter.delete("/teams/:id", async (request, response) => {
  await withDatabase((database) => {
    database.teams = database.teams.filter((team) => team.id !== request.params.id);
    database.matches = database.matches.filter(
      (match) =>
        match.homeTeamId !== request.params.id && match.awayTeamId !== request.params.id
    );
  });

  response.json({ success: true });
});

adminRouter.post("/teams/import", async (request, response) => {
  const parsed = importSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Objeto da liga inválido." });
    return;
  }

  let importedRows: ImportedCartolaTeamRow[];

  try {
    importedRows = parseCartolaLeaguePayload(parsed.data.cartolaLeagueJson);
  } catch (error) {
    const message = error instanceof Error ? error.message : "IMPORT_ERROR";

    if (message.startsWith("UNMATCHED_CARTOLA_TEAMS:")) {
      const details = message.replace("UNMATCHED_CARTOLA_TEAMS:", "").trim();
      response.status(400).json({
        message: `Não foi possível vincular estes times do Cartola: ${details}.`
      });
      return;
    }

    if (message === "INCOMPLETE_CARTOLA_IMPORT") {
      response.status(400).json({
        message: "O objeto da liga não trouxe os 48 participantes esperados."
      });
      return;
    }

    response.status(400).json({
      message: "Não foi possível interpretar o objeto da liga do Cartola."
    });
    return;
  }

  await withDatabase((database) => {
    const timestamp = new Date().toISOString();
    database.teams = importedRows.map((row) => ({
      id: randomUUID(),
      ...row,
      isActive: true,
      createdAt: timestamp,
      updatedAt: timestamp
    }));

    const byGroupAndPosition = new Map(
      database.teams.map((team) => [`${team.groupCode}-${team.groupPosition}`, team])
    );

    const matchCreates: MatchRecord[] = [];
    for (const groupCode of [...new Set(database.teams.map((team) => team.groupCode))]) {
      for (const pattern of GROUP_MATCH_PATTERNS) {
        const homeTeam = byGroupAndPosition.get(`${groupCode}-${pattern.homePosition}`);
        const awayTeam = byGroupAndPosition.get(`${groupCode}-${pattern.awayPosition}`);

        if (!homeTeam || !awayTeam) {
          continue;
        }

        matchCreates.push({
          id: randomUUID(),
          phase: "GROUP_STAGE",
          roundNumber: pattern.roundNumber,
          groupCode,
          bracketSlot: null,
          homeTeamId: homeTeam.id,
          awayTeamId: awayTeam.id,
          homeScore: null,
          awayScore: null,
          resultType: null,
          winnerTeamId: null,
          loserTeamId: null,
          isManualReview: false,
          status: "pending",
          sourceHomeMatchId: null,
          sourceHomeOutcome: null,
          sourceAwayMatchId: null,
          sourceAwayOutcome: null,
          createdAt: timestamp,
          updatedAt: timestamp
        });
      }
    }

    database.matches = matchCreates;
  });

  response.json({
    importedCount: importedRows.length
  });
});

adminRouter.post("/matches/:id/score", async (request, response) => {
  const parsed = scoreSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Pontuacao invalida." });
    return;
  }

  const database = await readDatabase();
  const match = database.matches.find((entry) => entry.id === request.params.id);

  if (!match) {
    response.status(404).json({ message: "Jogo nao encontrado." });
    return;
  }

  if (!match.homeTeamId || !match.awayTeamId) {
    response.status(400).json({ message: "Confronto ainda nao definido." });
    return;
  }

  let updateData: Record<string, unknown> = {
    homeScore: parsed.data.homeScore,
    awayScore: parsed.data.awayScore,
    status: "completed"
  };

  if (match.phase === "GROUP_STAGE") {
    const result = resolveGroupResult(parsed.data.homeScore, parsed.data.awayScore);
    updateData = {
      ...updateData,
      resultType: result.resultType,
      winnerTeamId:
        result.winner === "HOME"
          ? match.homeTeamId
          : result.winner === "AWAY"
            ? match.awayTeamId
            : null,
      loserTeamId:
        result.winner === "HOME"
          ? match.awayTeamId
          : result.winner === "AWAY"
            ? match.homeTeamId
            : null,
      isManualReview: false
    };
  } else {
    const standings = buildGroupStandings(database.teams, database.matches);
    const campaignPoints = new Map<string, number>();

    for (const groupEntries of standings.values()) {
      for (const team of groupEntries) {
        campaignPoints.set(team.teamId, team.points);
      }
    }

    const result = resolveKnockoutResult(
      parsed.data.homeScore,
      parsed.data.awayScore,
      campaignPoints.get(match.homeTeamId) ?? 0,
      campaignPoints.get(match.awayTeamId) ?? 0
    );

    updateData = {
      ...updateData,
      resultType: result.resultType,
      winnerTeamId:
        result.winner === "HOME"
          ? match.homeTeamId
          : result.winner === "AWAY"
            ? match.awayTeamId
            : null,
      loserTeamId:
        result.winner === "HOME"
          ? match.awayTeamId
          : result.winner === "AWAY"
            ? match.homeTeamId
            : null,
      isManualReview: result.isManualReview
    };
  }

  const updatedMatch = await withDatabase((mutableDatabase) => {
    const targetMatch = mutableDatabase.matches.find((entry) => entry.id === match.id);

    if (!targetMatch) {
      throw new Error("NOT_FOUND");
    }

    Object.assign(targetMatch, updateData, { updatedAt: new Date().toISOString() });
    propagateKnockoutTeams(mutableDatabase);
    return targetMatch;
  });

  response.json({ match: updatedMatch });
});

adminRouter.post("/knockout/generate", async (_request, response) => {
  const database = await readDatabase();
  const groupMatches = database.matches.filter((match) => match.phase === "GROUP_STAGE");

  const hasPendingGroupMatch = groupMatches.some(
    (match) => match.homeScore == null || match.awayScore == null
  );

  if (hasPendingGroupMatch) {
    response.status(400).json({
      message: "Finalize todos os jogos da fase de grupos antes de gerar o mata-mata."
    });
    return;
  }

  const standings = buildGroupStandings(database.teams, database.matches);
  const thirdPlaceRanking = buildThirdPlaceRanking(standings);

  const knockoutMatches = generateKnockoutMatches(database, standings, thirdPlaceRanking);

  await withDatabase((mutableDatabase) => {
    mutableDatabase.matches = [
      ...mutableDatabase.matches.filter((match) => match.phase === "GROUP_STAGE"),
      ...knockoutMatches
    ];
    mutableDatabase.tournament.currentPhase = "ROUND_OF_32";
    mutableDatabase.tournament.currentRound = 1;
    mutableDatabase.tournament.updatedAt = new Date().toISOString();
    propagateKnockoutTeams(mutableDatabase);
  });

  response.json({
    message: "Mata-mata gerado com sucesso."
  });
});

adminRouter.put("/tournament/state", async (request, response) => {
  const parsed = stateSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Estado do campeonato invalido." });
    return;
  }

  const state = (await readDatabase()).tournament;

  if (!state) {
    response.status(404).json({ message: "Campeonato nao encontrado." });
    return;
  }

  const updatedState = await withDatabase((database) => {
    database.tournament = {
      ...database.tournament,
      ...parsed.data,
      updatedAt: new Date().toISOString()
    };
    return database.tournament;
  });

  response.json({ tournament: updatedState });
});
