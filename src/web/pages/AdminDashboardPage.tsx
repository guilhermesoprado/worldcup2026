import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { CountryFlag } from "../components/CountryFlag";
import { getPhaseLabel } from "../lib/phases";
import type { Standing, TournamentState } from "../types";

type DashboardResponse = {
  tournament: TournamentState | null;
  groups: Record<string, Standing[]>;
  thirdPlaceRanking: Standing[];
  matches: Array<{
    id: string;
    phase: string;
    roundNumber: number;
    status: string;
  }>;
  knockoutReady: boolean;
};

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  async function load() {
    try {
      await apiFetch("/api/auth/me");
      setIsAuthed(true);
      const payload = await apiFetch<DashboardResponse>("/api/admin/dashboard");
      setData(payload);
    } catch (err) {
      setIsAuthed(false);
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const summary = useMemo(() => {
    if (!data) {
      return null;
    }

    const currentPhase = data.tournament?.currentPhase ?? "GROUP_STAGE";
    const currentRound = data.tournament?.currentRound ?? 1;
    const totalMatches = data.matches.length;
    const completedMatches = data.matches.filter((match) => match.status === "completed").length;
    const pendingMatches = totalMatches - completedMatches;
    const currentRoundMatches = data.matches.filter(
      (match) => match.phase === currentPhase && match.roundNumber === currentRound
    );

    return {
      currentPhase,
      currentRound,
      totalMatches,
      completedMatches,
      pendingMatches,
      currentRoundMatches
    };
  }, [data]);

  if (isAuthed === false) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!data || !summary) {
    return <section className="panel">Carregando resumo...</section>;
  }

  return (
    <div className="stack">
      <section className="admin-hero">
        <div>
          <p className="eyebrow">Painel administrativo</p>
          <h2>Resumo da competição</h2>
          <p className="muted-text">
            Acompanhe o estado atual do campeonato e use os atalhos para operar cada área.
          </p>
        </div>
        <div className="admin-hero-meta">
          <div className="status-box admin-status">
            <span>Fase ativa</span>
            <strong>{getPhaseLabel(summary.currentPhase)}</strong>
          </div>
          <div className="status-box admin-status">
            <span>Rodada ativa</span>
            <strong>{summary.currentRound}a rodada</strong>
          </div>
        </div>
      </section>

      <section className="grid four">
        <div className="panel stat-card">
          <span>Fase</span>
          <strong>{getPhaseLabel(summary.currentPhase)}</strong>
        </div>
        <div className="panel stat-card">
          <span>Rodada</span>
          <strong>{summary.currentRound}a</strong>
        </div>
        <div className="panel stat-card">
          <span>Pendentes</span>
          <strong>{summary.pendingMatches}</strong>
        </div>
        <div className="panel stat-card">
          <span>Concluídos</span>
          <strong>{summary.completedMatches}</strong>
        </div>
      </section>

      {error && <section className="panel error-text">{error}</section>}

      <section className="panel">
        <div className="section-header">
          <div>
            <p className="eyebrow">Atalhos</p>
            <h3>Organização do painel</h3>
          </div>
          <div className="button-row">
            <Link className="ghost-button" to="/admin/jogos">
              Abrir jogos
            </Link>
            <Link className="ghost-button" to="/admin/participantes">
              Abrir participantes
            </Link>
            <Link className="ghost-button" to="/admin/mata-mata">
              Ver mata-mata
            </Link>
            <button
              className="primary-button"
              disabled={!data.knockoutReady || isGenerating}
              onClick={async () => {
                setIsGenerating(true);
                setError(null);

                try {
                  await apiFetch("/api/admin/knockout/generate", { method: "POST" });
                  await load();
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setIsGenerating(false);
                }
              }}
              type="button"
            >
              {isGenerating ? "Gerando..." : "Gerar mata-mata"}
            </button>
          </div>
        </div>

        <div className="summary-grid">
          <div className="summary-card">
            <span>Jogos da rodada ativa</span>
            <strong>{summary.currentRoundMatches.length}</strong>
          </div>
          <div className="summary-card">
            <span>Total de jogos</span>
            <strong>{summary.totalMatches}</strong>
          </div>
          <div className="summary-card">
            <span>Melhores terceiros</span>
            <strong>{data.thirdPlaceRanking.filter((team) => team.qualified).length}</strong>
          </div>
          <div className="summary-card">
            <span>Mata-mata pronto</span>
            <strong>{data.knockoutReady ? "Sim" : "Não"}</strong>
          </div>
        </div>
      </section>

      <section className="group-grid">
        {Object.entries(data.groups).map(([groupCode, teams]) => (
          <div key={groupCode} className="panel">
            <h3>Grupo {groupCode}</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Seleção</th>
                  <th>Pts</th>
                  <th>Saldo</th>
                  <th>Pontos Cartola</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team.teamId}>
                    <td>{team.position}</td>
                    <td>
                      <CountryFlag countryName={team.countryName} />
                      {team.countryName}
                    </td>
                    <td>{team.points}</td>
                    <td>{team.victoryBalance}</td>
                    <td>{team.cumulativeScore.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    </div>
  );
}
