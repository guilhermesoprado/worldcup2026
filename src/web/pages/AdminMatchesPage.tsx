import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { CountryFlag } from "../components/CountryFlag";
import { apiFetch } from "../lib/api";
import { getPhaseLabel } from "../lib/phases";
import type { MatchView, TournamentState } from "../types";

type DashboardResponse = {
  tournament: TournamentState | null;
  matches: MatchView[];
};

type DraftMap = Record<string, { homeScore: string; awayScore: string }>;

type CartolaLeaguePayload = {
  times?: Array<{
    time_id?: number;
    nome?: string;
    nome_cartola?: string;
    pontos?: {
      rodada?: number | null;
    } | null;
  }>;
};

function fixPossiblyBrokenText(value: string | null | undefined) {
  const text = String(value ?? "");

  if (text.includes("Ã") || text.includes("Â") || text.includes("â") || text.includes("�")) {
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

export function AdminMatchesPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  const [selectedPhase, setSelectedPhase] = useState("");
  const [selectedRound, setSelectedRound] = useState("");
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [cartolaLeagueJson, setCartolaLeagueJson] = useState("");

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

  const filteredMatches = useMemo(
    () =>
      (data?.matches ?? []).filter(
        (match) =>
          match.phase === selectedPhase &&
          match.roundNumber === Number(selectedRound || availableRounds[0] || 1)
      ),
    [availableRounds, data, selectedPhase, selectedRound]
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
    if (matchIds.length === 0) {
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
    } finally {
      setIsSaving(false);
    }
  }

  function handleImportCartolaResults() {
    setMessage(null);

    try {
      const payload = JSON.parse(cartolaLeagueJson) as CartolaLeaguePayload;

      if (!Array.isArray(payload.times) || payload.times.length === 0) {
        throw new Error("O objeto informado não contém a lista de times da liga.");
      }

      const scoreByCartolaId = new Map<number, number>();
      const scoreByTeamName = new Map<string, number>();
      const scoreByOwnerName = new Map<string, number>();

      for (const team of payload.times) {
        const roundScore = team.pontos?.rodada;
        if (typeof roundScore !== "number") {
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
        setMessage("Nenhum confronto da seleção atual pôde ser preenchido com o objeto informado.");
        return;
      }

      if (missingMatches.length > 0) {
        setMessage(
          `${updatedCount} confronto(s) preenchido(s). Pendentes de vínculo: ${missingMatches.join(", ")}.`
        );
        return;
      }

      setMessage(`${updatedCount} confronto(s) preenchido(s) automaticamente com o objeto da liga.`);
    } catch (error) {
      setMessage((error as Error).message || "Não foi possível importar o objeto da liga.");
    }
  }

  return (
    <div className="stack">
      <section className="admin-hero">
        <div>
          <p className="eyebrow">Operação de rodada</p>
          <h2>Lançamento de jogos</h2>
          <p className="muted-text">
            Tela otimizada para preencher resultados com mais rapidez durante a competição.
          </p>
        </div>

        <div className="admin-hero-meta">
          <div className="status-box admin-status">
            <span>Fase</span>
            <strong>{getPhaseLabel(selectedPhase || "GROUP_STAGE")}</strong>
          </div>
          <div className="status-box admin-status">
            <span>Rodada</span>
            <strong>{selectedRound || "1"}a rodada</strong>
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
            onChange={(event) => setSelectedRound(event.target.value)}
          >
            {availableRounds.map((round) => (
              <option key={round} value={String(round)}>
                Rodada {round}
              </option>
            ))}
          </select>
        </div>

        <div className="matches-actions">
          <span className="muted-text">{dirtyMatches.length} alterado(s)</span>
          <button
            className="primary-button"
            disabled={dirtyMatches.length === 0 || isSaving}
            onClick={() => void saveMatches(dirtyMatches.map((match) => match.id))}
            type="button"
          >
            {isSaving ? "Salvando..." : "Salvar alterados"}
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Importação rápida</p>
            <h3>Objeto da liga do Cartola</h3>
          </div>
        </div>
        <div className="form-grid">
          <label>
            Cole o objeto JSON da liga para preencher automaticamente os placares da fase e rodada selecionadas
            <textarea
              rows={8}
              value={cartolaLeagueJson}
              onChange={(event) => setCartolaLeagueJson(event.target.value)}
              placeholder='Cole aqui o objeto completo contendo "times" e "pontos.rodada".'
            />
          </label>
          <div className="button-row">
            <button
              className="ghost-button"
              disabled={!cartolaLeagueJson.trim()}
              onClick={handleImportCartolaResults}
              type="button"
            >
              Importar resultados da rodada
            </button>
          </div>
        </div>
      </section>

      {message && <section className="panel success-text">{message}</section>}

      <section className="panel matches-table-shell">
        <table className="table matches-table">
          <thead>
            <tr>
              <th>Confronto</th>
              <th>Contexto</th>
              <th>Mandante</th>
              <th>Visitante</th>
              <th>Status</th>
              <th>Ações</th>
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
                    {match.groupCode ? `Grupo ${match.groupCode}` : "Mata-mata"} / rodada{" "}
                    {match.roundNumber}
                  </td>
                  <td>
                    <div className="team-admin-line">
                      <CountryFlag countryName={match.homeTeam?.countryName} />
                      <span>{match.homeTeam?.countryName ?? "A definir"}</span>
                    </div>
                    <span className="muted-text compact">
                      {match.homeTeam?.cartolaTeamName ?? "-"}
                    </span>
                    <input
                      className="score-cell-input"
                      type="number"
                      step="0.01"
                      value={draft.homeScore}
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
                    <span className="muted-text compact">
                      {match.awayTeam?.cartolaTeamName ?? "-"}
                    </span>
                    <input
                      className="score-cell-input"
                      type="number"
                      step="0.01"
                      value={draft.awayScore}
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
                  </td>
                  <td>
                    <button
                      className="ghost-button"
                      disabled={isSaving || !isDirty}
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
