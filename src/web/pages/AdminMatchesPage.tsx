import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { CountryFlag } from "../components/CountryFlag";
import { apiFetch } from "../lib/api";
import { getPhaseLabel } from "../lib/phases";
import type { CartolaCopaStatus, MatchView, RoundControl, TournamentState } from "../types";

type DashboardResponse = {
  tournament: TournamentState | null;
  cartolaStatus: CartolaCopaStatus | null;
  matches: MatchView[];
  roundControls: RoundControl[];
};

type DraftMap = Record<string, { homeScore: string; awayScore: string }>;

type CartolaLeaguePayload = {
  times?: Array<{
    time_id?: number;
    nome?: string;
    nome_cartola?: string;
    pontos?: {
      rodada?: number | string | null;
    } | null;
  }>;
};

type RoundControlResponse = {
  roundControl: RoundControl;
};

type RoundResetResponse = {
  resetCount: number;
  message: string;
};

type RoundSyncResponse = {
  updatedMatches: number;
  missingTeams: string[];
  cartolaRound: number;
  marketStatus: number;
  bolaRolando: boolean;
  mercadoPosRodada: boolean;
  message: string;
};

type HomologateResponse = {
  roundControl: RoundControl;
  message: string;
};

function fixPossiblyBrokenText(value: string | null | undefined) {
  const text = String(value ?? "");

  if (text.includes("ÃƒÆ’") || text.includes("Ãƒâ€š") || text.includes("ÃƒÂ¢") || text.includes("Ã¯Â¿Â½")) {
    try {
      return decodeURIComponent(escape(text));
    } catch {
      return text;
    }
  }

  return text;
}

function cleanText(value: string | null | undefined) {
  return fixPossiblyBrokenText(value).replace(/\s+/g, " ").trim();
}

function normalizeKey(value: string | null | undefined) {
  return cleanText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toLowerCase();
}

function parseCartolaLeagueJson(rawValue: string) {
  const trimmed = rawValue.trim();
  const withoutCodeFence = trimmed.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const startIndex = withoutCodeFence.indexOf("{");
  const endIndex = withoutCodeFence.lastIndexOf("}");
  const jsonSource =
    startIndex >= 0 && endIndex > startIndex
      ? withoutCodeFence.slice(startIndex, endIndex + 1)
      : withoutCodeFence;

  return JSON.parse(jsonSource) as CartolaLeaguePayload;
}

function parseRoundScore(value: number | string | null | undefined) {
  if (value == null) {
    return 0;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.replace(",", ".").trim();
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function buildDefaultRoundControl(phase: string, roundNumber: number): RoundControl {
  return {
    id: null,
    phase,
    roundNumber,
    isOpen: true,
    state: "scheduled",
    cartolaRound: null,
    lastMarketStatus: null,
    lastCartolaSyncAt: null,
    lastSnapshotAt: null,
    lastSyncMessage: null,
    createdAt: null,
    updatedAt: null
  };
}

export function AdminMatchesPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  const [selectedPhase, setSelectedPhase] = useState("");
  const [selectedRound, setSelectedRound] = useState("");
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [cartolaLeagueJson, setCartolaLeagueJson] = useState("");
  const [isTogglingRound, setIsTogglingRound] = useState(false);
  const [isResettingRound, setIsResettingRound] = useState(false);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [isSyncingSnapshot, setIsSyncingSnapshot] = useState(false);
  const [isHomologating, setIsHomologating] = useState(false);

  async function load() {
    try {
      await apiFetch("/api/auth/me");
      setIsAuthed(true);
      const payload = await apiFetch<DashboardResponse>("/api/admin/dashboard");
      setData(payload);
      setSelectedPhase((current) => current || payload.tournament?.currentPhase || "GROUP_STAGE");
    } catch {
      setIsAuthed(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const availablePhases = useMemo(
    () => [...new Set(data?.matches.map((match) => match.phase) ?? [])],
    [data]
  );

  const availableRounds = useMemo(
    () =>
      [...new Set((data?.matches ?? [])
        .filter((match) => match.phase === selectedPhase)
        .map((match) => match.roundNumber))].sort((a, b) => a - b),
    [data, selectedPhase]
  );

  const effectiveRound = Number(selectedRound || availableRounds[0] || 1);

  const filteredMatches = useMemo(
    () =>
      (data?.matches ?? []).filter(
        (match) => match.phase === selectedPhase && match.roundNumber === effectiveRound
      ),
    [data, effectiveRound, selectedPhase]
  );

  const currentRoundControl = useMemo(() => {
    const existing = data?.roundControls.find(
      (control) => control.phase === selectedPhase && control.roundNumber === effectiveRound
    );

    return existing ?? buildDefaultRoundControl(selectedPhase || "GROUP_STAGE", effectiveRound);
  }, [data?.roundControls, effectiveRound, selectedPhase]);

  const isRoundClosed = !currentRoundControl.isOpen;
  const isRoundHomologated = currentRoundControl.state === "homologated";
  const effectiveCartolaRound =
    currentRoundControl.cartolaRound ?? data?.cartolaStatus?.rodada_atual ?? null;
  const hasRoundResults = filteredMatches.some(
    (match) =>
      match.homeScore != null ||
      match.awayScore != null ||
      match.resultType != null ||
      match.status === "completed"
  );

  useEffect(() => {
    if (!selectedRound && availableRounds[0]) {
      setSelectedRound(String(availableRounds[0]));
    }
  }, [availableRounds, selectedRound]);

  useEffect(() => {
    if (!data) {
      return;
    }

    const nextDrafts: DraftMap = {};
    for (const match of data.matches) {
      nextDrafts[match.id] = {
        homeScore: match.homeScore?.toString() ?? "",
        awayScore: match.awayScore?.toString() ?? ""
      };
    }
    setDrafts(nextDrafts);
  }, [data]);

  if (isAuthed === false) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!data) {
    return <section className="panel">Carregando jogos...</section>;
  }

  const dirtyMatches = filteredMatches.filter((match) => {
    const draft = drafts[match.id];
    return (
      draft &&
      (draft.homeScore !== (match.homeScore?.toString() ?? "") ||
        draft.awayScore !== (match.awayScore?.toString() ?? ""))
    );
  });

  async function saveMatches(matchIds: string[]) {
    if (matchIds.length === 0 || isRoundClosed || isRoundHomologated) {
      if (isRoundClosed || isRoundHomologated) {
        setMessage("A rodada esta protegida e nao pode ser alterada manualmente.");
      }
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      for (const matchId of matchIds) {
        const draft = drafts[matchId];
        if (!draft) {
          continue;
        }

        await apiFetch(`/api/admin/matches/${matchId}/score`, {
          method: "POST",
          body: JSON.stringify({
            homeScore: Number(draft.homeScore),
            awayScore: Number(draft.awayScore)
          })
        });
      }

      setMessage(`${matchIds.length} jogo(s) salvo(s) com sucesso.`);
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel salvar os jogos.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleRound(isOpen: boolean) {
    setIsTogglingRound(true);
    setMessage(null);

    try {
      await apiFetch<RoundControlResponse>("/api/admin/round-control", {
        method: "PUT",
        body: JSON.stringify({
          phase: selectedPhase || "GROUP_STAGE",
          roundNumber: effectiveRound,
          isOpen,
          cartolaRound: effectiveCartolaRound
        })
      });

      setMessage(isOpen ? "Rodada aberta com sucesso." : "Rodada fechada com sucesso.");
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel alterar o status da rodada.");
    } finally {
      setIsTogglingRound(false);
    }
  }

  async function handleLiveSync() {
    if (isRoundClosed || isRoundHomologated) {
      setMessage("A rodada esta protegida e nao pode receber parcial automatica.");
      return;
    }

    setIsSyncingLive(true);
    setMessage(null);

    try {
      const payload = await apiFetch<RoundSyncResponse>("/api/admin/round-control/sync/live", {
        method: "POST",
        body: JSON.stringify({
          phase: selectedPhase || "GROUP_STAGE",
          roundNumber: effectiveRound,
          cartolaRound: effectiveCartolaRound
        })
      });

      setMessage(payload.message);
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel sincronizar a parcial.");
    } finally {
      setIsSyncingLive(false);
    }
  }

  async function handleSnapshotSync() {
    if (isRoundHomologated) {
      setMessage("A rodada ja foi homologada e nao pode mais receber snapshot.");
      return;
    }

    setIsSyncingSnapshot(true);
    setMessage(null);

    try {
      const payload = await apiFetch<RoundSyncResponse>("/api/admin/round-control/sync/snapshot", {
        method: "POST",
        body: JSON.stringify({
          phase: selectedPhase || "GROUP_STAGE",
          roundNumber: effectiveRound,
          cartolaRound: effectiveCartolaRound
        })
      });

      setMessage(payload.message);
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel capturar o snapshot final.");
    } finally {
      setIsSyncingSnapshot(false);
    }
  }

  async function handleHomologateRound() {
    setIsHomologating(true);
    setMessage(null);

    try {
      const payload = await apiFetch<HomologateResponse>("/api/admin/round-control/homologate", {
        method: "POST",
        body: JSON.stringify({
          phase: selectedPhase || "GROUP_STAGE",
          roundNumber: effectiveRound,
          cartolaRound: effectiveCartolaRound
        })
      });

      setMessage(payload.message);
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel homologar a rodada.");
    } finally {
      setIsHomologating(false);
    }
  }

  async function handleResetRound() {
    if (isRoundClosed || isRoundHomologated) {
      setMessage("A rodada esta protegida e nao pode ser resetada.");
      return;
    }

    setIsResettingRound(true);
    setMessage(null);

    try {
      const payload = await apiFetch<RoundResetResponse>("/api/admin/round-control/reset", {
        method: "POST",
        body: JSON.stringify({
          phase: selectedPhase || "GROUP_STAGE",
          roundNumber: effectiveRound
        })
      });

      setMessage(payload.message);
      await load();
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel resetar a rodada.");
    } finally {
      setIsResettingRound(false);
    }
  }

  function handleImportCartolaResults() {
    setMessage(null);

    if (isRoundClosed || isRoundHomologated) {
      setMessage("A rodada esta protegida e nao pode receber importacao.");
      return;
    }

    try {
      const payload = parseCartolaLeagueJson(cartolaLeagueJson);

      if (!Array.isArray(payload.times) || payload.times.length === 0) {
        throw new Error("O objeto informado nao contem a lista de times da liga.");
      }

      const scoreByCartolaId = new Map<number, number>();
      const scoreByTeamName = new Map<string, number>();
      const scoreByOwnerName = new Map<string, number>();

      for (const team of payload.times) {
        const roundScore = parseRoundScore(team.pontos?.rodada);
        if (roundScore == null) {
          continue;
        }

        if (typeof team.time_id === "number") {
          scoreByCartolaId.set(team.time_id, roundScore);
        }

        const teamNameKey = normalizeKey(team.nome);
        const ownerNameKey = normalizeKey(team.nome_cartola);

        if (teamNameKey) {
          scoreByTeamName.set(teamNameKey, roundScore);
        }

        if (ownerNameKey) {
          scoreByOwnerName.set(ownerNameKey, roundScore);
        }
      }

      if (
        scoreByCartolaId.size === 0 &&
        scoreByTeamName.size === 0 &&
        scoreByOwnerName.size === 0
      ) {
        throw new Error(
          "O JSON esta correto, mas nao trouxe times validos para vincular a rodada selecionada."
        );
      }

      let updatedCount = 0;
      const missingMatches: string[] = [];

      setDrafts((current) => {
        const nextDrafts = { ...current };

        for (const match of filteredMatches) {
          const homeScore =
            (typeof match.homeTeam?.cartolaTeamId === "number"
              ? scoreByCartolaId.get(match.homeTeam.cartolaTeamId)
              : undefined) ??
            scoreByTeamName.get(normalizeKey(match.homeTeam?.cartolaTeamName)) ??
            scoreByOwnerName.get(normalizeKey(match.homeTeam?.cartoleiroName));

          const awayScore =
            (typeof match.awayTeam?.cartolaTeamId === "number"
              ? scoreByCartolaId.get(match.awayTeam.cartolaTeamId)
              : undefined) ??
            scoreByTeamName.get(normalizeKey(match.awayTeam?.cartolaTeamName)) ??
            scoreByOwnerName.get(normalizeKey(match.awayTeam?.cartoleiroName));

          if (typeof homeScore === "number" && typeof awayScore === "number") {
            nextDrafts[match.id] = {
              homeScore: String(homeScore),
              awayScore: String(awayScore)
            };
            updatedCount += 1;
            continue;
          }

          missingMatches.push(match.bracketSlot ?? `Grupo ${match.groupCode} · jogo ${match.id}`);
        }

        return nextDrafts;
      });

      if (updatedCount === 0) {
        setMessage(
          "Nenhum confronto da fase e rodada selecionadas pode ser preenchido com o objeto informado."
        );
        return;
      }

      if (missingMatches.length > 0) {
        setMessage(
          `${updatedCount} confronto(s) preenchido(s). Pendencias de vinculo: ${missingMatches.join(", ")}.`
        );
        return;
      }

      setMessage(`${updatedCount} confronto(s) preenchido(s) automaticamente com o objeto da liga.`);
    } catch (error) {
      setMessage((error as Error).message || "Nao foi possivel importar o objeto da liga.");
    }
  }

  return (
    <div className="stack">
      <section className="admin-hero">
        <div>
          <p className="eyebrow">Operacao de rodada</p>
          <h2>Lancamento de jogos</h2>
          <p className="muted-text">
            A tela agora separa parcial ao vivo da Copa, snapshot final e homologacao.
          </p>
        </div>

        <div className="admin-hero-meta">
          <div className="status-box admin-status">
            <span>Fase</span>
            <strong>{getPhaseLabel(selectedPhase || "GROUP_STAGE")}</strong>
          </div>
          <div className="status-box admin-status">
            <span>Rodada</span>
            <strong>{effectiveRound}a rodada</strong>
          </div>
        </div>
      </section>

      <section className="panel matches-toolbar">
        <div className="matches-filters">
          <select
            className="select-input"
            value={selectedPhase}
            onChange={(event) => {
              setSelectedPhase(event.target.value);
              setSelectedRound("");
              setMessage(null);
            }}
          >
            {availablePhases.map((phase) => (
              <option key={phase} value={phase}>
                {getPhaseLabel(phase)}
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={selectedRound}
            onChange={(event) => {
              setSelectedRound(event.target.value);
              setMessage(null);
            }}
          >
            {availableRounds.map((round) => (
              <option key={round} value={String(round)}>
                Rodada {round}
              </option>
            ))}
          </select>
        </div>

        <div className="matches-actions">
          <span className={isRoundClosed ? "badge danger" : "badge success"}>
            {isRoundClosed ? "Rodada fechada" : "Rodada aberta"}
          </span>
          <span className="badge">{currentRoundControl.state}</span>
          <span className="badge">
            Copa {effectiveCartolaRound ? `rodada ${effectiveCartolaRound}` : "sem mapeamento"}
          </span>
          <button
            className="ghost-button"
            disabled={isSyncingLive || isRoundClosed || isRoundHomologated}
            onClick={() => void handleLiveSync()}
            type="button"
          >
            {isSyncingLive ? "Sincronizando..." : "Sincronizar parcial"}
          </button>
          <button
            className="ghost-button"
            disabled={isSyncingSnapshot || isRoundHomologated}
            onClick={() => void handleSnapshotSync()}
            type="button"
          >
            {isSyncingSnapshot ? "Capturando..." : "Capturar snapshot"}
          </button>
          <button
            className="primary-button"
            disabled={isHomologating || isRoundHomologated}
            onClick={() => void handleHomologateRound()}
            type="button"
          >
            {isHomologating ? "Homologando..." : "Homologar rodada"}
          </button>
          <button
            className={isRoundClosed ? "primary-button" : "ghost-button"}
            disabled={isTogglingRound}
            onClick={() => void handleToggleRound(isRoundClosed)}
            type="button"
          >
            {isTogglingRound ? "Atualizando..." : isRoundClosed ? "Abrir rodada" : "Fechar rodada"}
          </button>
          <button
            className="ghost-button danger-button"
            disabled={isResettingRound || isRoundClosed || isRoundHomologated || !hasRoundResults}
            onClick={() => void handleResetRound()}
            type="button"
          >
            {isResettingRound ? "Resetando..." : "Resetar rodada"}
          </button>
          <span className="muted-text">{dirtyMatches.length} alterado(s)</span>
          <button
            className="primary-button"
            disabled={dirtyMatches.length === 0 || isSaving || isRoundClosed || isRoundHomologated}
            onClick={() => void saveMatches(dirtyMatches.map((match) => match.id))}
            type="button"
          >
            {isSaving ? "Salvando..." : "Salvar alterados"}
          </button>
        </div>
      </section>

      <section className={isRoundClosed ? "panel round-control-panel closed" : "panel round-control-panel"}>
        <div className="round-control-header">
          <div>
            <p className="eyebrow">Status operacional</p>
            <h3>
              {getPhaseLabel(selectedPhase || "GROUP_STAGE")} · rodada {effectiveRound}
            </h3>
          </div>
          <span className={isRoundClosed ? "round-lock-pill closed" : "round-lock-pill open"}>
            {isRoundHomologated
              ? "Homologada"
              : isRoundClosed
                ? "Fechada para edicao"
                : "Aberta para lancamento"}
          </span>
        </div>
        <p className="muted-text round-control-copy">
          {isRoundHomologated
            ? "A rodada ja foi homologada. Os dados oficiais estao congelados e nao serao mais sobrescritos."
            : isRoundClosed
              ? "A rodada esta fechada para edicao manual, mas o snapshot final ainda pode ser recapturado antes da homologacao."
              : "A rodada esta aberta para parcial ao vivo, importacao por JSON e ajustes manuais."}
        </p>
        <p className="muted-text round-control-copy">
          Copa vinculada: {effectiveCartolaRound ? `${effectiveCartolaRound}a rodada` : "nao definida"}.
        </p>
        {data.cartolaStatus && (
          <p className="muted-text round-control-copy">
            Status da Copa: mercado {data.cartolaStatus.status_mercado} · bola rolando{" "}
            {data.cartolaStatus.bola_rolando ? "sim" : "nao"} · rodada atual {data.cartolaStatus.rodada_atual}.
          </p>
        )}
        {currentRoundControl.lastSyncMessage && (
          <p className="muted-text round-control-copy">{currentRoundControl.lastSyncMessage}</p>
        )}
      </section>

      <section className={isRoundClosed ? "panel import-panel disabled" : "panel import-panel"}>
        <div className="section-header">
          <div>
            <p className="eyebrow">Importacao rapida</p>
            <h3>Objeto JSON da liga</h3>
          </div>
        </div>
        <div className="form-grid">
          <label>
            Cole o objeto JSON da liga para preencher os placares oficiais da fase e rodada selecionadas
            <textarea
              rows={8}
              value={cartolaLeagueJson}
              onChange={(event) => setCartolaLeagueJson(event.target.value)}
              placeholder='Cole aqui o objeto completo contendo "times" e "pontos.rodada".'
              disabled={isRoundClosed || isRoundHomologated}
            />
          </label>
          <div className="button-row">
            <button
              className="ghost-button"
              disabled={!cartolaLeagueJson.trim() || isRoundClosed || isRoundHomologated}
              onClick={handleImportCartolaResults}
              type="button"
            >
              Importar resultados da rodada
            </button>
          </div>
        </div>
      </section>

      {message && <section className="panel success-text">{message}</section>}

      <section className={isRoundClosed ? "panel matches-table-shell locked" : "panel matches-table-shell"}>
        <table className="table matches-table">
          <thead>
            <tr>
              <th>Confronto</th>
              <th>Contexto</th>
              <th>Mandante</th>
              <th>Visitante</th>
              <th>Status</th>
              <th>Acoes</th>
            </tr>
          </thead>
          <tbody>
            {filteredMatches.map((match) => {
              const draft = drafts[match.id] ?? { homeScore: "", awayScore: "" };
              const isDirty =
                draft.homeScore !== (match.homeScore?.toString() ?? "") ||
                draft.awayScore !== (match.awayScore?.toString() ?? "");

              return (
                <tr key={match.id} className={isDirty ? "match-row dirty" : "match-row"}>
                  <td>
                    <div className="match-table-main">
                      <strong>{match.bracketSlot ?? `Grupo ${match.groupCode}`}</strong>
                      <span className="muted-text">{getPhaseLabel(match.phase)}</span>
                    </div>
                  </td>
                  <td>
                    {match.groupCode ? `Grupo ${match.groupCode}` : "Mata-mata"} / rodada {match.roundNumber}
                  </td>
                  <td>
                    <div className="team-admin-line">
                      <CountryFlag countryName={match.homeTeam?.countryName} />
                      <span>{match.homeTeam?.countryName ?? "A definir"}</span>
                    </div>
                    <span className="muted-text compact">{match.homeTeam?.cartolaTeamName ?? "-"}</span>
                    <span className="muted-text compact">
                      Parcial Copa: {match.liveHomeScore != null ? match.liveHomeScore.toFixed(2) : "-"}
                    </span>
                    <input
                      className="score-cell-input"
                      type="number"
                      step="0.01"
                      value={draft.homeScore}
                      disabled={isRoundClosed || isRoundHomologated}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [match.id]: {
                            homeScore: event.target.value,
                            awayScore: current[match.id]?.awayScore ?? ""
                          }
                        }))
                      }
                    />
                  </td>
                  <td>
                    <div className="team-admin-line">
                      <CountryFlag countryName={match.awayTeam?.countryName} />
                      <span>{match.awayTeam?.countryName ?? "A definir"}</span>
                    </div>
                    <span className="muted-text compact">{match.awayTeam?.cartolaTeamName ?? "-"}</span>
                    <span className="muted-text compact">
                      Parcial Copa: {match.liveAwayScore != null ? match.liveAwayScore.toFixed(2) : "-"}
                    </span>
                    <input
                      className="score-cell-input"
                      type="number"
                      step="0.01"
                      value={draft.awayScore}
                      disabled={isRoundClosed || isRoundHomologated}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [match.id]: {
                            homeScore: current[match.id]?.homeScore ?? "",
                            awayScore: event.target.value
                          }
                        }))
                      }
                    />
                  </td>
                  <td>
                    <span className={match.status === "completed" ? "badge success" : "badge"}>
                      {match.status}
                    </span>
                    <div className="muted-text compact">
                      {match.scoreSource === "cartola_copa_api"
                        ? `Oficial via Copa rodada ${match.scoreSourceRound ?? "-"}`
                        : match.scoreSource === "manual"
                          ? "Oficial manual"
                          : "Sem fonte oficial"}
                    </div>
                  </td>
                  <td>
                    <button
                      className="ghost-button"
                      disabled={isSaving || !isDirty || isRoundClosed || isRoundHomologated}
                      onClick={() => void saveMatches([match.id])}
                      type="button"
                    >
                      Salvar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
