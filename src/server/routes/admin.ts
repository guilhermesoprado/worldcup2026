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
  explainCartolaCopaAuthRequirement,
  fetchAuthenticatedCartolaCopaLeague,
  fetchCartolaCopaMarketStatus,
  fetchCartolaCopaScoredAthletes,
  summarizeCartolaError
} from "../services/cartola-copa.js";
import { synchronizeRoundFromCartola } from "../services/cartola-sync.js";
import {
  generateKnockoutMatches,
  propagateKnockoutTeams
} from "../services/knockout.js";
import {
  assertRoundIsOpen,
  buildDefaultRoundControl,
  getRoundControl,
  isRoundOpen,
  setRoundOpenState,
  upsertRoundMetadata
} from "../services/round-control.js";

const scoreSchema = z.object({
  homeScore: z.number(),
  awayScore: z.number()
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

const roundControlSchema = z.object({
  phase: z.enum([
    "GROUP_STAGE",
    "ROUND_OF_32",
    "ROUND_OF_16",
    "QUARTERFINAL",
    "SEMIFINAL",
    "THIRD_PLACE",
    "FINAL"
  ] satisfies [Phase | "GROUP_STAGE", ...(Phase | "GROUP_STAGE")[]]),
  roundNumber: z.number().min(1),
  isOpen: z.boolean(),
  cartolaRound: z.number().min(1).nullable().optional()
});

const roundResetSchema = z.object({
  phase: z.enum([
    "GROUP_STAGE",
    "ROUND_OF_32",
    "ROUND_OF_16",
    "QUARTERFINAL",
    "SEMIFINAL",
    "THIRD_PLACE",
    "FINAL"
  ] satisfies [Phase | "GROUP_STAGE", ...(Phase | "GROUP_STAGE")[]]),
  roundNumber: z.number().min(1)
});

const roundSyncSchema = z.object({
  phase: z.enum([
    "GROUP_STAGE",
    "ROUND_OF_32",
    "ROUND_OF_16",
    "QUARTERFINAL",
    "SEMIFINAL",
    "THIRD_PLACE",
    "FINAL"
  ] satisfies [Phase | "GROUP_STAGE", ...(Phase | "GROUP_STAGE")[]]),
  roundNumber: z.number().min(1),
  cartolaRound: z.number().min(1).nullable().optional()
});

export const adminRouter = Router();

adminRouter.use(requireAuth);

adminRouter.get("/dashboard", async (_request, response) => {
  const database = await readDatabase();
  const state = database.tournament;
  const cartolaStatus = await fetchCartolaCopaMarketStatus().catch(() => null);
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
    cartolaStatus,
    groups: Object.fromEntries(standings),
    thirdPlaceRanking,
    matches,
    roundControls: database.roundControls,
    knockoutReady: teams.length > 0 && database.matches.every((match) =>
      match.phase !== "GROUP_STAGE" || (match.homeScore != null && match.awayScore != null)
    )
  });
});

adminRouter.get("/round-control", async (request, response) => {
  const phase = request.query.phase;
  const roundNumber = Number(request.query.roundNumber);

  if (typeof phase !== "string" || Number.isNaN(roundNumber) || roundNumber < 1) {
    response.status(400).json({ message: "Rodada inválida." });
    return;
  }

  const database = await readDatabase();
  const control = getRoundControl(database, phase as Phase | "GROUP_STAGE", roundNumber);

  response.json({
    roundControl: control ?? buildDefaultRoundControl(phase as Phase | "GROUP_STAGE", roundNumber)
  });
});

adminRouter.put("/round-control", async (request, response) => {
  const parsed = roundControlSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados da rodada inválidos." });
    return;
  }

  const roundControl = await withDatabase((database) =>
    {
      const control = setRoundOpenState(
        database,
        parsed.data.phase,
        parsed.data.roundNumber,
        parsed.data.isOpen
      );

      if (typeof parsed.data.cartolaRound === "number") {
        upsertRoundMetadata(database, parsed.data.phase, parsed.data.roundNumber, {
          cartolaRound: parsed.data.cartolaRound
        });
      }

      return control;
    }
  );

  response.json({
    roundControl
  });
});

adminRouter.post("/round-control/reset", async (request, response) => {
  const parsed = roundResetSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados da rodada inválidos." });
    return;
  }

  const database = await readDatabase();

  if (!isRoundOpen(database, parsed.data.phase, parsed.data.roundNumber)) {
    response.status(400).json({ message: "A rodada está fechada e não pode ser resetada." });
    return;
  }

  const updatedMatches = await withDatabase((mutableDatabase) => {
    assertRoundIsOpen(mutableDatabase, parsed.data.phase, parsed.data.roundNumber);

    const targetMatches = mutableDatabase.matches.filter(
      (match) =>
        match.phase === parsed.data.phase && match.roundNumber === parsed.data.roundNumber
    );

    const timestamp = new Date().toISOString();

    for (const match of targetMatches) {
      match.homeScore = null;
      match.awayScore = null;
      match.liveHomeScore = null;
      match.liveAwayScore = null;
      match.resultType = null;
      match.winnerTeamId = null;
      match.loserTeamId = null;
      match.isManualReview = false;
      match.status = "pending";
      match.scoreSource = null;
      match.scoreSourceRound = null;
      match.scoreSyncedAt = null;
      match.liveScoreUpdatedAt = null;
      match.updatedAt = timestamp;
    }

    upsertRoundMetadata(mutableDatabase, parsed.data.phase, parsed.data.roundNumber, {
      state: "scheduled",
      lastCartolaSyncAt: null,
      lastSnapshotAt: null,
      lastSyncMessage: "Rodada resetada manualmente."
    });

    propagateKnockoutTeams(mutableDatabase);
    return targetMatches.length;
  });

  response.json({
    resetCount: updatedMatches,
    message: `${updatedMatches} jogo(s) da rodada foram resetados.`
  });
});

adminRouter.get("/cartola/status", async (_request, response) => {
  try {
    const marketStatus = await fetchCartolaCopaMarketStatus();
    response.json({ marketStatus });
  } catch (error) {
    response.status(502).json({
      message: error instanceof Error ? error.message : "Não foi possível consultar o status da Copa."
    });
  }
});

adminRouter.get("/cartola/diagnostics", async (_request, response) => {
  const diagnostics = {
    checkedAt: new Date().toISOString(),
    marketStatus: null as Awaited<ReturnType<typeof fetchCartolaCopaMarketStatus>> | null,
    scoredAthletes: {
      ok: false,
      message: "not_checked",
      statusCode: null as number | null,
      url: null as string | null
    },
    authenticatedLeague: {
      ok: false,
      message: "not_checked",
      statusCode: null as number | null,
      url: null as string | null,
      teamsCount: 0
    }
  };

  try {
    diagnostics.marketStatus = await fetchCartolaCopaMarketStatus();
  } catch {
    diagnostics.marketStatus = null;
  }

  try {
    const payload = await fetchCartolaCopaScoredAthletes();
    diagnostics.scoredAthletes = {
      ok: true,
      message: "ok",
      statusCode: 200,
      url: "https://api.copa.cartola.globo.com/atletas/pontuados"
    };

    if (!payload.atletas || Object.keys(payload.atletas).length === 0) {
      diagnostics.scoredAthletes.message = "EMPTY_PAYLOAD";
    }
  } catch (error) {
    const summary = summarizeCartolaError(error);
    diagnostics.scoredAthletes = {
      ok: false,
      message: summary.message,
      statusCode: summary.statusCode,
      url: summary.url
    };
  }

  try {
    const payload = await fetchAuthenticatedCartolaCopaLeague();
    diagnostics.authenticatedLeague = {
      ok: true,
      message: "ok",
      statusCode: 200,
      url: `https://api.copa.cartola.globo.com/auth/liga/${process.env.CARTOLA_LEAGUE_SLUG ?? ""}`,
      teamsCount: payload.times.length
    };
  } catch (error) {
    const summary = summarizeCartolaError(error);
    diagnostics.authenticatedLeague = {
      ok: false,
      message: summary.message,
      statusCode: summary.statusCode,
      url: summary.url,
      teamsCount: 0
    };
  }

  response.json({ diagnostics });
});

adminRouter.post("/teams/import/authenticated-league", async (_request, response) => {
  let leaguePayload;

  try {
    leaguePayload = await fetchAuthenticatedCartolaCopaLeague();
  } catch (error) {
    response.status(400).json({
      message: explainCartolaCopaAuthRequirement(error)
    });
    return;
  }

  let importedRows: ImportedCartolaTeamRow[];

  try {
    importedRows = parseCartolaLeaguePayload(JSON.stringify(leaguePayload));
  } catch (error) {
    const message = error instanceof Error ? error.message : "IMPORT_ERROR";
    response.status(400).json({
      message: `A liga autenticada respondeu, mas o payload não pôde ser convertido: ${message}.`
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
        });
      }
    }

    database.matches = matchCreates;
  });

  response.json({
    importedCount: importedRows.length,
    message: "Participantes importados a partir da liga autenticada da Copa."
  });
});

adminRouter.post("/round-control/sync/live", async (request, response) => {
  const parsed = roundSyncSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados da sincronização inválidos." });
    return;
  }

  try {
    const result = await withDatabase((database) =>
      synchronizeRoundFromCartola({
        database,
        phase: parsed.data.phase,
        roundNumber: parsed.data.roundNumber,
        cartolaRound: parsed.data.cartolaRound ?? null,
        mode: "live"
      })
    );

    response.json({
      ...result,
      message:
        result.missingTeams.length > 0
          ? `Parcial sincronizada com ${result.updatedMatches} confronto(s) e pendências em ${result.missingTeams.length} time(s).`
          : `Parcial sincronizada com ${result.updatedMatches} confronto(s).`
    });
  } catch (error) {
    response.status(400).json({
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível sincronizar a parcial da rodada."
    });
  }
});

adminRouter.post("/round-control/sync/snapshot", async (request, response) => {
  const parsed = roundSyncSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados da sincronização inválidos." });
    return;
  }

  try {
    const result = await withDatabase((database) =>
      synchronizeRoundFromCartola({
        database,
        phase: parsed.data.phase,
        roundNumber: parsed.data.roundNumber,
        cartolaRound: parsed.data.cartolaRound ?? null,
        mode: "snapshot"
      }).then((syncResult) => {
        propagateKnockoutTeams(database);
        return syncResult;
      })
    );

    response.json({
      ...result,
      message:
        result.missingTeams.length > 0
          ? `Snapshot final capturado com ${result.updatedMatches} confronto(s), mas ainda há ${result.missingTeams.length} pendência(s).`
          : `Snapshot final capturado com ${result.updatedMatches} confronto(s).`
    });
  } catch (error) {
    response.status(400).json({
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível capturar o snapshot final da rodada."
    });
  }
});

adminRouter.post("/round-control/homologate", async (request, response) => {
  const parsed = roundSyncSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Dados da homologação inválidos." });
    return;
  }

  const roundControl = await withDatabase((database) => {
    const control = setRoundOpenState(
      database,
      parsed.data.phase,
      parsed.data.roundNumber,
      false
    );

    upsertRoundMetadata(database, parsed.data.phase, parsed.data.roundNumber, {
      cartolaRound: parsed.data.cartolaRound ?? control.cartolaRound ?? null,
      state: "homologated",
      lastSyncMessage: "Rodada homologada e travada para edição."
    });

    return getRoundControl(database, parsed.data.phase, parsed.data.roundNumber);
  });

  response.json({
    roundControl,
    message: "Rodada homologada com sucesso."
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

  if (!isRoundOpen(database, match.phase, match.roundNumber)) {
    response.status(400).json({ message: "A rodada está fechada para edição." });
    return;
  }

  let updateData: Record<string, unknown> = {
    homeScore: parsed.data.homeScore,
    awayScore: parsed.data.awayScore,
    status: "completed",
    scoreSource: "manual",
    scoreSourceRound: null,
    scoreSyncedAt: new Date().toISOString()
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
    assertRoundIsOpen(mutableDatabase, match.phase, match.roundNumber);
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
