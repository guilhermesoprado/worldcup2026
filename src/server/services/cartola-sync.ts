import type { DatabaseRecord, MatchRecord, TeamRecord } from "../data/store.js";
import {
  fetchAuthenticatedCartolaCopaLeague,
  fetchCartolaCopaCurrentTeam,
  fetchCartolaCopaMarketStatus,
  fetchCartolaCopaScoredAthletes,
  fetchCartolaCopaTeamByRound,
  summarizeCartolaError,
  type CartolaCopaScoredAthletesPayload,
  type CartolaCopaTeamPayload
} from "./cartola-copa.js";
import {
  buildGroupStandings,
  resolveGroupResult,
  resolveKnockoutResult
} from "./competition.js";
import { type CompetitionPhase, upsertRoundMetadata } from "./round-control.js";

export type SyncMode = "live" | "snapshot";

export type CartolaRoundSyncResult = {
  updatedMatches: number;
  missingTeams: string[];
  cartolaRound: number;
  marketStatus: number;
  bolaRolando: boolean;
  mercadoPosRodada: boolean;
  diagnostics: {
    marketStatus: {
      rodadaAtual: number;
      statusMercado: number;
      bolaRolando: boolean;
      mercadoPosRodada: boolean;
    };
    leagueAuth: {
      ok: boolean;
      message: string;
      statusCode: number | null;
      url: string | null;
    };
    scoredAthletes: {
      ok: boolean;
      message: string;
      statusCode: number | null;
      url: string | null;
    };
    teamsAttempted: number;
    teamsResolved: number;
    usedLeagueScores: number;
    usedFallbackScores: number;
    teamErrorSamples: string[];
  };
};

type SyncArgs = {
  database: DatabaseRecord;
  phase: CompetitionPhase;
  roundNumber: number;
  cartolaRound?: number | null;
  mode: SyncMode;
};

function parseLeagueRoundScore(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replace(",", ".").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function getCampaignPoints(database: DatabaseRecord) {
  const standings = buildGroupStandings(database.teams, database.matches);
  const campaignPoints = new Map<string, number>();

  for (const groupEntries of standings.values()) {
    for (const team of groupEntries) {
      campaignPoints.set(team.teamId, team.points);
    }
  }

  return campaignPoints;
}

function collectUniqueTeams(matches: MatchRecord[], teams: TeamRecord[]) {
  const byId = new Map(teams.map((team) => [team.id, team]));
  const uniqueTeams = new Map<string, TeamRecord>();

  for (const match of matches) {
    if (match.homeTeamId) {
      const team = byId.get(match.homeTeamId);
      if (team) {
        uniqueTeams.set(team.id, team);
      }
    }

    if (match.awayTeamId) {
      const team = byId.get(match.awayTeamId);
      if (team) {
        uniqueTeams.set(team.id, team);
      }
    }
  }

  return [...uniqueTeams.values()];
}

function sumAthletePoints(
  athletes: Array<{ atleta_id?: number; pontos_num?: number | null }> | undefined,
  captainId: number | null | undefined
) {
  let total = 0;

  for (const athlete of athletes ?? []) {
    const rawPoints = athlete.pontos_num ?? 0;
    const points = Number.isFinite(rawPoints) ? rawPoints : 0;
    total += points;

    if (captainId != null && athlete.atleta_id === captainId) {
      total += points * 0.5;
    }
  }

  return total;
}

function sumAthletePointsFromPontuados(
  athletes: Array<{ atleta_id?: number; pontos_num?: number | null }> | undefined,
  captainId: number | null | undefined,
  scoredAthletes: CartolaCopaScoredAthletesPayload | null
) {
  let total = 0;

  for (const athlete of athletes ?? []) {
    if (typeof athlete.atleta_id !== "number") {
      continue;
    }

    const entry = scoredAthletes?.atletas?.[String(athlete.atleta_id)];
    const rawPoints = entry?.pontuacao;
    const points = typeof rawPoints === "number" && Number.isFinite(rawPoints) ? rawPoints : 0;
    total += points;

    if (captainId != null && athlete.atleta_id === captainId) {
      total += points * 0.5;
    }
  }

  return total;
}

function resolveFallbackTeamPoints(payload: CartolaCopaTeamPayload) {
  return sumAthletePoints(payload.atletas, payload.capitao_id);
}

function resolveLiveTeamPointsFromPontuados(
  payload: CartolaCopaTeamPayload,
  scoredAthletes: CartolaCopaScoredAthletesPayload | null
) {
  return sumAthletePointsFromPontuados(payload.atletas, payload.capitao_id, scoredAthletes);
}

function formatSyncMessage(
  mode: SyncMode,
  missingTeams: string[],
  updatedMatches: number,
  diagnostics: CartolaRoundSyncResult["diagnostics"]
) {
  if (updatedMatches === 0 && missingTeams.length > 0) {
    const parts = [
      `Nenhum confronto foi atualizado.`,
      `Liga autenticada: ${diagnostics.leagueAuth.ok ? "ok" : diagnostics.leagueAuth.message}.`,
      `Pontuados: ${diagnostics.scoredAthletes.ok ? "ok" : diagnostics.scoredAthletes.message}.`,
      `Times resolvidos: ${diagnostics.teamsResolved}/${diagnostics.teamsAttempted}.`
    ];

    if (diagnostics.teamErrorSamples.length > 0) {
      parts.push(`Amostra de erros: ${diagnostics.teamErrorSamples.join("; ")}.`);
    }

    return parts.join(" ");
  }

  if (missingTeams.length > 0) {
    return `Sincronização com pendências: ${missingTeams.join("; ")}`;
  }

  if (updatedMatches === 0) {
    return mode === "snapshot"
      ? "Nenhum confronto recebeu snapshot oficial nesta tentativa."
      : "Nenhum confronto recebeu parcial nesta tentativa.";
  }

  return mode === "snapshot"
    ? "Snapshot final capturado com sucesso."
    : "Parcial sincronizada com sucesso.";
}

export async function synchronizeRoundFromCartola({
  database,
  phase,
  roundNumber,
  cartolaRound,
  mode
}: SyncArgs): Promise<CartolaRoundSyncResult> {
  const matches = database.matches.filter(
    (match) => match.phase === phase && match.roundNumber === roundNumber
  );

  if (matches.length === 0) {
    throw new Error("ROUND_WITHOUT_MATCHES");
  }

  const marketStatus = await fetchCartolaCopaMarketStatus();
  const resolvedCartolaRound = cartolaRound ?? marketStatus.rodada_atual;
  const timestamp = new Date().toISOString();
  const teams = collectUniqueTeams(matches, database.teams);
  const scoreByTeamId = new Map<number, number>();
  const missingTeams: string[] = [];
  const leagueScoreByTeamId = new Map<number, number>();
  let scoredAthletes: CartolaCopaScoredAthletesPayload | null = null;
  let usedLeagueScores = 0;
  let usedFallbackScores = 0;
  const teamErrorSamples: string[] = [];
  let leagueAuthDiagnostic = {
    ok: true,
    message: "ok",
    statusCode: null as number | null,
    url: null as string | null
  };
  let scoredAthletesDiagnostic = {
    ok: true,
    message: "ok",
    statusCode: null as number | null,
    url: null as string | null
  };

  if (mode === "live") {
    try {
      scoredAthletes = await fetchCartolaCopaScoredAthletes();
    } catch (error) {
      scoredAthletes = null;
      const summary = summarizeCartolaError(error);
      scoredAthletesDiagnostic = {
        ok: false,
        message: summary.message,
        statusCode: summary.statusCode,
        url: summary.url
      };
      missingTeams.push(`pontuados indisponível: ${summary.message}`);
    }

    try {
      const leaguePayload = await fetchAuthenticatedCartolaCopaLeague();

      for (const leagueTeam of leaguePayload.times) {
        if (typeof leagueTeam.time_id !== "number") {
          continue;
        }

        const roundScore = parseLeagueRoundScore(leagueTeam.pontos?.rodada);
        if (roundScore == null) {
          continue;
        }

        leagueScoreByTeamId.set(leagueTeam.time_id, roundScore);
      }
    } catch (error) {
      const summary = summarizeCartolaError(error);
      leagueAuthDiagnostic = {
        ok: false,
        message: summary.message,
        statusCode: summary.statusCode,
        url: summary.url
      };
      missingTeams.push(`liga autenticada indisponível: ${summary.message}`);
    }
  }

  for (const team of teams) {
    if (typeof team.cartolaTeamId !== "number") {
      missingTeams.push(`${team.countryName}: sem cartolaTeamId`);
      if (teamErrorSamples.length < 8) {
        teamErrorSamples.push(`${team.countryName}: sem cartolaTeamId`);
      }
      continue;
    }

    const leagueRoundScore = leagueScoreByTeamId.get(team.cartolaTeamId);
    if (typeof leagueRoundScore === "number") {
      scoreByTeamId.set(team.cartolaTeamId, leagueRoundScore);
      usedLeagueScores += 1;
      continue;
    }

    try {
      const payload =
        mode === "snapshot"
          ? await fetchCartolaCopaTeamByRound(team.cartolaTeamId, resolvedCartolaRound)
          : await fetchCartolaCopaCurrentTeam(team.cartolaTeamId);

      if (mode === "snapshot" && payload.rodada_atual !== resolvedCartolaRound) {
        const message = `${team.countryName}: rodada retornada ${payload.rodada_atual} difere da rodada esperada ${resolvedCartolaRound}`;
        missingTeams.push(message);
        if (teamErrorSamples.length < 8) {
          teamErrorSamples.push(message);
        }
        continue;
      }

      const resolvedPoints =
        mode === "live"
          ? resolveLiveTeamPointsFromPontuados(payload, scoredAthletes)
          : payload.pontos ?? resolveFallbackTeamPoints(payload);
      scoreByTeamId.set(team.cartolaTeamId, resolvedPoints);
      usedFallbackScores += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "SYNC_ERROR";
      missingTeams.push(`${team.countryName}: ${message}`);
      if (teamErrorSamples.length < 8) {
        teamErrorSamples.push(`${team.countryName}: ${message}`);
      }
    }
  }

  const campaignPoints = getCampaignPoints(database);
  let updatedMatches = 0;

  for (const match of matches) {
    const homeTeam = database.teams.find((team) => team.id === match.homeTeamId);
    const awayTeam = database.teams.find((team) => team.id === match.awayTeamId);

    if (!homeTeam || !awayTeam) {
      continue;
    }

    const homeScore =
      typeof homeTeam.cartolaTeamId === "number"
        ? scoreByTeamId.get(homeTeam.cartolaTeamId)
        : undefined;
    const awayScore =
      typeof awayTeam.cartolaTeamId === "number"
        ? scoreByTeamId.get(awayTeam.cartolaTeamId)
        : undefined;

    if (typeof homeScore !== "number" || typeof awayScore !== "number") {
      continue;
    }

    match.liveHomeScore = homeScore;
    match.liveAwayScore = awayScore;
    match.liveScoreUpdatedAt = timestamp;

    if (mode === "snapshot") {
      match.homeScore = homeScore;
      match.awayScore = awayScore;
      match.scoreSource = "cartola_copa_api";
      match.scoreSourceRound = resolvedCartolaRound;
      match.scoreSyncedAt = timestamp;
      match.status = "completed";

      if (match.phase === "GROUP_STAGE") {
        const result = resolveGroupResult(homeScore, awayScore);
        match.resultType = result.resultType;
        match.winnerTeamId =
          result.winner === "HOME"
            ? match.homeTeamId
            : result.winner === "AWAY"
              ? match.awayTeamId
              : null;
        match.loserTeamId =
          result.winner === "HOME"
            ? match.awayTeamId
            : result.winner === "AWAY"
              ? match.homeTeamId
              : null;
        match.isManualReview = false;
      } else {
        const result = resolveKnockoutResult(
          homeScore,
          awayScore,
          campaignPoints.get(match.homeTeamId ?? "") ?? 0,
          campaignPoints.get(match.awayTeamId ?? "") ?? 0
        );
        match.resultType = result.resultType;
        match.winnerTeamId =
          result.winner === "HOME"
            ? match.homeTeamId
            : result.winner === "AWAY"
              ? match.awayTeamId
              : null;
        match.loserTeamId =
          result.winner === "HOME"
            ? match.awayTeamId
            : result.winner === "AWAY"
              ? match.homeTeamId
              : null;
        match.isManualReview = result.isManualReview;
      }
    } else if (match.status === "pending") {
      match.status = "live";
    }

    match.updatedAt = timestamp;
    updatedMatches += 1;
  }

  const diagnostics: CartolaRoundSyncResult["diagnostics"] = {
    marketStatus: {
      rodadaAtual: marketStatus.rodada_atual,
      statusMercado: marketStatus.status_mercado,
      bolaRolando: marketStatus.bola_rolando,
      mercadoPosRodada: marketStatus.mercado_pos_rodada
    },
    leagueAuth: leagueAuthDiagnostic,
    scoredAthletes: scoredAthletesDiagnostic,
    teamsAttempted: teams.length,
    teamsResolved: scoreByTeamId.size,
    usedLeagueScores,
    usedFallbackScores,
    teamErrorSamples
  };

  upsertRoundMetadata(database, phase, roundNumber, {
    cartolaRound: resolvedCartolaRound,
    lastMarketStatus: marketStatus.status_mercado,
    lastCartolaSyncAt: timestamp,
    lastSnapshotAt: mode === "snapshot" ? timestamp : undefined,
    state:
      mode === "snapshot"
        ? "snapshotted"
        : marketStatus.bola_rolando
          ? "live_sync"
          : "awaiting_snapshot",
    lastSyncMessage: formatSyncMessage(mode, missingTeams, updatedMatches, diagnostics)
  });

  return {
    updatedMatches,
    missingTeams,
    cartolaRound: resolvedCartolaRound,
    marketStatus: marketStatus.status_mercado,
    bolaRolando: marketStatus.bola_rolando,
    mercadoPosRodada: marketStatus.mercado_pos_rodada,
    diagnostics
  };
}
