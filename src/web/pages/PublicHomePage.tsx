import { useEffect, useMemo, useState } from "react";
import { CountryFlag } from "../components/CountryFlag";
import { apiFetch } from "../lib/api";
import { getPhaseLabel, phaseOrder } from "../lib/phases";
import type { MatchView, Standing, TournamentState } from "../types";

type PublicOverviewResponse = {
  tournament: TournamentState | null;
  groups: Record<string, Standing[]>;
  thirdPlaceRanking: Standing[];
  currentMatches: MatchView[];
  groupStageMatches: MatchView[];
  totalTeams: number;
};

type BracketResponse = {
  matches: MatchView[];
};

function getPhaseStatusLabel(isCurrent: boolean) {
  return isCurrent ? "Em andamento" : "Consulta historica";
}

function getMatchStatusLabel(status: string) {
  return status === "completed" ? "Encerrado" : "A disputar";
}

function getStandingRowTone(team: Standing) {
  if (team.position <= 2) {
    return "qualified";
  }

  if (team.position === 3) {
    return "playoff";
  }

  return "eliminated";
}

function getWinningSide(match: MatchView) {
  if (match.status !== "completed" || !match.winnerTeamId) {
    return null;
  }

  if (match.homeTeam?.id === match.winnerTeamId) {
    return "home";
  }

  if (match.awayTeam?.id === match.winnerTeamId) {
    return "away";
  }

  return null;
}

function getDisplayScores(match: MatchView) {
  const hasOfficialScore = match.homeScore != null && match.awayScore != null;
  const hasLiveScore = match.liveHomeScore != null && match.liveAwayScore != null;

  if (hasOfficialScore) {
    return {
      home: match.homeScore,
      away: match.awayScore,
      isLive: false
    };
  }

  if (hasLiveScore) {
    return {
      home: match.liveHomeScore,
      away: match.liveAwayScore,
      isLive: true
    };
  }

  return {
    home: null,
    away: null,
    isLive: false
  };
}

function formatDisplayScore(value: number | null) {
  return value == null ? "-" : value.toFixed(2);
}

export function PublicHomePage({
  initialPhaseHint
}: {
  initialPhaseHint?: string;
}) {
  const [data, setData] = useState<PublicOverviewResponse | null>(null);
  const [bracket, setBracket] = useState<BracketResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<string>("GROUP_STAGE");
  const [selectedGroupRound, setSelectedGroupRound] = useState<number>(1);
  const [selectedGroupCode, setSelectedGroupCode] = useState<string>("");

  useEffect(() => {
    Promise.all([
      apiFetch<PublicOverviewResponse>("/api/public/overview"),
      apiFetch<BracketResponse>("/api/public/bracket")
    ])
      .then(([overview, knockout]) => {
        const orderedGroupCodes = Object.keys(overview.groups).sort((left, right) =>
          left.localeCompare(right)
        );

        setData(overview);
        setBracket(knockout);
        setSelectedPhase(initialPhaseHint ?? overview.tournament?.currentPhase ?? "GROUP_STAGE");
        setSelectedGroupRound(overview.tournament?.currentRound ?? 1);
        setSelectedGroupCode(orderedGroupCodes[0] ?? "");
      })
      .catch((err: Error) => setError(err.message));
  }, [initialPhaseHint]);

  const availablePhases = useMemo(() => {
    if (!bracket) {
      return ["GROUP_STAGE"];
    }

    return phaseOrder.filter((phase) => {
      if (phase === "GROUP_STAGE") {
        return true;
      }

      return bracket.matches.some((match) => match.phase === phase);
    });
  }, [bracket]);

  const orderedGroups = useMemo(() => {
    if (!data) {
      return [] as Array<[string, Standing[]]>;
    }

    return Object.entries(data.groups).sort(([left], [right]) => left.localeCompare(right));
  }, [data]);

  useEffect(() => {
    if (!orderedGroups.length) {
      return;
    }

    const hasSelectedGroup = orderedGroups.some(([groupCode]) => groupCode === selectedGroupCode);
    if (!hasSelectedGroup) {
      setSelectedGroupCode(orderedGroups[0][0]);
    }
  }, [orderedGroups, selectedGroupCode]);

  if (error) {
    return <section className="panel">Erro ao carregar: {error}</section>;
  }

  if (!data || !bracket) {
    return <section className="panel">Carregando competição...</section>;
  }

  const currentPhase = data.tournament?.currentPhase ?? "GROUP_STAGE";
  const currentPhaseIndex = Math.max(availablePhases.indexOf(selectedPhase), 0);
  const canGoPrevious = currentPhaseIndex > 0;
  const canGoNext = currentPhaseIndex < availablePhases.length - 1;
  const selectedPhaseIsCurrent = selectedPhase === currentPhase;
  const totalCompletedMatches =
    data.groupStageMatches.filter((match) => match.status === "completed").length +
    bracket.matches.filter((match) => match.status === "completed").length;
  const totalMatches = data.groupStageMatches.length + bracket.matches.length;
  const groupRounds = [1, 2, 3];
  const selectedGroupEntry =
    orderedGroups.find(([groupCode]) => groupCode === selectedGroupCode) ?? orderedGroups[0];
  const selectedGroupTeams = selectedGroupEntry?.[1] ?? [];
  const selectedGroupMatches = data.groupStageMatches.filter(
    (match) =>
      match.groupCode === selectedGroupEntry?.[0] && match.roundNumber === selectedGroupRound
  );
  const knockoutMatches = bracket.matches.filter((match) => match.phase === selectedPhase);
  const selectedPhaseMatchesCompleted =
    selectedPhase === "GROUP_STAGE"
      ? data.groupStageMatches.filter((match) => match.status === "completed").length
      : knockoutMatches.filter((match) => match.status === "completed").length;
  const selectedPhaseMatchesTotal =
    selectedPhase === "GROUP_STAGE" ? data.groupStageMatches.length : knockoutMatches.length;

  return (
    <div className="public-home-shell">
      <section className="public-phase-hero">
        <div className="public-phase-hero-inner">
          <span className="public-phase-kicker">Fase atual</span>
          <div className="public-phase-title-row">
            <button
              className="hero-nav-button"
              disabled={!canGoPrevious}
              onClick={() => setSelectedPhase(availablePhases[currentPhaseIndex - 1])}
              type="button"
            >
              {"<"}
            </button>

            <div className="public-phase-title-copy">
              <h2>{getPhaseLabel(selectedPhase)}</h2>
              <div className="public-phase-progress">
                <div className="public-phase-progress-meta">
                  <span>Progresso da fase</span>
                  <strong>
                    {selectedPhaseMatchesCompleted}/{selectedPhaseMatchesTotal} jogos
                  </strong>
                </div>
                <div className="public-phase-progress-track">
                  <div
                    className="public-phase-progress-fill"
                    style={{
                      width: `${
                        selectedPhaseMatchesTotal
                          ? Math.max(
                              2,
                              Math.round(
                                (selectedPhaseMatchesCompleted / selectedPhaseMatchesTotal) * 100
                              )
                            )
                          : 2
                      }%`
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              className="hero-nav-button"
              disabled={!canGoNext}
              onClick={() => setSelectedPhase(availablePhases[currentPhaseIndex + 1])}
              type="button"
            >
              {">"}
            </button>
          </div>
        </div>
      </section>

      {selectedPhase === "GROUP_STAGE" ? (
        <>
          <section className="public-group-selector">
            <div className="public-section-head">
              <h3>Selecione o grupo</h3>
              <span>{orderedGroups.length} grupos</span>
            </div>

            <div className="public-group-tabs">
              {orderedGroups.map(([groupCode]) => (
                <button
                  key={groupCode}
                  className={
                    groupCode === selectedGroupEntry?.[0]
                      ? "public-group-tab active"
                      : "public-group-tab"
                  }
                  onClick={() => setSelectedGroupCode(groupCode)}
                  type="button"
                >
                  {groupCode}
                </button>
              ))}
            </div>
          </section>

          <section className="public-main-grid">
            <article className="public-standings-card">
              <div className="public-card-header">
                <span>Classificação - Grupo {selectedGroupEntry?.[0] ?? "-"}</span>
                <small>Pontos, vitórias e pontuação acumulada</small>
              </div>

              <div className="public-standings-table-wrap">
                <table className="public-standings-table">
                  <thead>
                    <tr>
                      <th>Pos</th>
                      <th>Seleção</th>
                      <th>P</th>
                      <th>J</th>
                      <th>V</th>
                      <th>E</th>
                      <th>D</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedGroupTeams.map((team) => (
                      <tr key={team.teamId} className={`public-standing-row ${getStandingRowTone(team)}`}>
                        <td>{team.position}</td>
                        <td>
                          <div className="public-selection-cell">
                            <CountryFlag countryName={team.countryName} />
                            <div>
                              <strong>{team.countryName}</strong>
                              <span>{team.cartolaTeamName}</span>
                            </div>
                          </div>
                        </td>
                        <td>{team.points}</td>
                        <td>{team.played}</td>
                        <td>{team.wins}</td>
                        <td>{team.draws}</td>
                        <td>{team.losses}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="public-standings-mobile-list">
                {selectedGroupTeams.map((team) => (
                  <article
                    key={`${team.teamId}-mobile`}
                    className={`public-standing-mobile-card ${getStandingRowTone(team)}`}
                  >
                    <div className="public-standing-mobile-rank">
                      <strong>{team.position}</strong>
                      <span>pos</span>
                    </div>

                    <div className="public-standing-mobile-team">
                      <CountryFlag countryName={team.countryName} />
                      <div>
                        <strong>{team.countryName}</strong>
                        <span>{team.cartolaTeamName}</span>
                      </div>
                    </div>

                    <div className="public-standing-mobile-points">
                      <strong>{team.points}</strong>
                      <span>pts</span>
                    </div>
                  </article>
                ))}
              </div>

              <div className="public-standings-legend">
                <span>
                  <i className="legend-dot qualified" />
                  1o e 2o classificados
                </span>
                <span>
                  <i className="legend-dot playoff" />
                  3o na disputa
                </span>
                <span>
                  <i className="legend-dot eliminated" />
                  Eliminado
                </span>
              </div>
            </article>

            <article className="public-results-panel">
              <div className="public-card-header">
                <span>Resultados - {selectedGroupRound}a rodada</span>
                <small>{selectedGroupMatches.length} jogo(s)</small>
              </div>

              <div className="public-round-tabs">
                {groupRounds.map((round) => (
                  <button
                    key={round}
                    className={round === selectedGroupRound ? "public-round-tab active" : "public-round-tab"}
                    onClick={() => setSelectedGroupRound(round)}
                    type="button"
                  >
                    {round}a rodada
                  </button>
                ))}
              </div>

              <div className="public-results-meta">
                <span className={selectedPhaseIsCurrent ? "public-live-pill live" : "public-live-pill"}>
                  {getPhaseStatusLabel(selectedPhaseIsCurrent)}
                </span>
                <small>
                  {totalCompletedMatches}/{totalMatches} jogos no campeonato
                </small>
              </div>

              <div className="public-results-list">
                {selectedGroupMatches.length === 0 && (
                  <div className="public-empty-card">Nenhum jogo encontrado para esta rodada.</div>
                )}

                {selectedGroupMatches.map((match) => (
                  (() => {
                    const displayScore = getDisplayScores(match);

                    return (
                      <article
                        key={match.id}
                        className={
                          getWinningSide(match) === "home"
                            ? "public-match-result-card winner-home"
                            : getWinningSide(match) === "away"
                              ? "public-match-result-card winner-away"
                              : "public-match-result-card"
                        }
                      >
                        <div className="public-match-result-top">
                          <span className="public-match-status">
                            {displayScore.isLive ? "Parcial ao vivo" : getMatchStatusLabel(match.status)}
                          </span>
                          <span className="public-match-group">Grupo {match.groupCode}</span>
                        </div>

                        <div className="public-match-main">
                          <div
                            className={
                              getWinningSide(match) === "home"
                                ? "public-match-team is-winner"
                                : "public-match-team"
                            }
                          >
                            <div className="public-match-badge">
                              <CountryFlag countryName={match.homeTeam?.countryName} />
                            </div>
                            <strong>{match.homeTeam?.countryName ?? "A definir"}</strong>
                            <span>{match.homeTeam?.cartolaTeamName ?? "Time a definir"}</span>
                          </div>

                          <div className="public-match-score-block">
                            {displayScore.home != null && displayScore.away != null ? (
                              <b>
                                <span>{formatDisplayScore(displayScore.home)}</span>
                                <small>{displayScore.isLive ? "PARCIAL" : "VS"}</small>
                                <span>{formatDisplayScore(displayScore.away)}</span>
                              </b>
                            ) : (
                              <b>VS</b>
                            )}
                          </div>

                          <div
                            className={
                              getWinningSide(match) === "away"
                                ? "public-match-team is-winner"
                                : "public-match-team"
                            }
                          >
                            <div className="public-match-badge">
                              <CountryFlag countryName={match.awayTeam?.countryName} />
                            </div>
                            <strong>{match.awayTeam?.countryName ?? "A definir"}</strong>
                            <span>{match.awayTeam?.cartolaTeamName ?? "Time a definir"}</span>
                          </div>
                        </div>
                      </article>
                    );
                  })()
                ))}
              </div>
            </article>
          </section>
        </>
      ) : (
        <section className="public-knockout-panel">
          <div className="public-section-head">
            <h3>{getPhaseLabel(selectedPhase)}</h3>
            <span>
              {selectedPhaseMatchesCompleted}/{selectedPhaseMatchesTotal} jogos
            </span>
          </div>

          <div className="public-knockout-list">
            {knockoutMatches.map((match, index) => (
              (() => {
                const displayScore = getDisplayScores(match);

                return (
                  <article key={match.id} className="public-knockout-card">
                    <div className="public-match-result-top">
                      <span className="public-match-status">
                        {displayScore.isLive
                          ? `Parcial ${getPhaseLabel(selectedPhase)} ${index + 1}`
                          : `${getPhaseLabel(selectedPhase)} ${index + 1}`}
                      </span>
                      <span className="public-match-group">{match.bracketSlot ?? "Chave oficial"}</span>
                    </div>

                    <div className="public-knockout-teams">
                      <div className="public-knockout-team">
                        <CountryFlag countryName={match.homeTeam?.countryName} />
                        <div>
                          <strong>{match.homeTeam?.countryName ?? "A definir"}</strong>
                          <span>{match.homeTeam?.cartolaTeamName ?? "Time a definir"}</span>
                        </div>
                        <b>{formatDisplayScore(displayScore.home)}</b>
                      </div>

                      <div className="public-knockout-team">
                        <CountryFlag countryName={match.awayTeam?.countryName} />
                        <div>
                          <strong>{match.awayTeam?.countryName ?? "A definir"}</strong>
                          <span>{match.awayTeam?.cartolaTeamName ?? "Time a definir"}</span>
                        </div>
                        <b>{formatDisplayScore(displayScore.away)}</b>
                      </div>
                    </div>
                  </article>
                );
              })()
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
