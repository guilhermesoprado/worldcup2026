import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { CountryFlag } from "../components/CountryFlag";
import { getPhaseLabel } from "../lib/phases";
import type { MatchView } from "../types";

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

export function BracketPage({ mode }: { mode: "public" | "admin" }) {
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(mode === "public" ? true : null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<string>("ALL");

  useEffect(() => {
    async function load() {
      try {
        if (mode === "admin") {
          await apiFetch("/api/auth/me");
          setIsAuthed(true);
          const payload = await apiFetch<{ matches: MatchView[] }>("/api/admin/bracket");
          setMatches(payload.matches);
        } else {
          const payload = await apiFetch<{ matches: MatchView[] }>("/api/public/bracket");
          setMatches(payload.matches);
        }
      } catch (err) {
        setError((err as Error).message);
        if (mode === "admin") {
          setIsAuthed(false);
        }
      }
    }

    void load();
  }, [mode]);

  if (mode === "admin" && isAuthed === false) {
    return <Navigate to="/admin/login" replace />;
  }

  const grouped = matches.reduce<Record<string, MatchView[]>>((acc, match) => {
    acc[match.phase] ??= [];
    acc[match.phase].push(match);
    return acc;
  }, {});
  const availablePhases = Object.keys(grouped);
  const visibleGroups =
    selectedPhase === "ALL"
      ? Object.entries(grouped)
      : Object.entries(grouped).filter(([phase]) => phase === selectedPhase);

  return (
    <div className="stack">
      <section className={mode === "admin" ? "admin-hero" : "panel"}>
        <p className="eyebrow">{mode === "admin" ? "Painel administrativo" : "Painel público"}</p>
        <h2>{mode === "admin" ? "Mata-mata" : "Chaveamento do mata-mata"}</h2>
        <p className="muted-text">
          Visualização completa da fase eliminatória até a final.
        </p>
        {mode === "admin" && availablePhases.length > 0 && (
          <div className="filter-row">
            <select
              className="select-input"
              value={selectedPhase}
              onChange={(event) => setSelectedPhase(event.target.value)}
            >
              <option value="ALL">Todas as fases</option>
              {availablePhases.map((phase) => (
                <option key={phase} value={phase}>
                  {getPhaseLabel(phase)}
                </option>
              ))}
            </select>
          </div>
        )}
        {error && <p className="error-text">{error}</p>}
      </section>

      <section className="bracket-grid">
        {visibleGroups.map(([phase, phaseMatches]) => (
          <div key={phase} className="panel bracket-column">
            <h3>{getPhaseLabel(phase)}</h3>
            <div className="match-list">
              {phaseMatches.map((match) => (
                (() => {
                  const displayScore = getDisplayScores(match);

                  return (
                    <article key={match.id} className="match-card bracket-card">
                      <div className="match-meta">
                        <span>{match.bracketSlot}</span>
                        <span>{displayScore.isLive ? "parcial" : match.status}</span>
                      </div>
                      <div className="bracket-team">
                        <span>
                          <CountryFlag countryName={match.homeTeam?.countryName} />
                          {match.homeTeam?.countryName ?? "A definir"}
                        </span>
                        <strong>{formatDisplayScore(displayScore.home)}</strong>
                      </div>
                      <div className="bracket-team">
                        <span>
                          <CountryFlag countryName={match.awayTeam?.countryName} />
                          {match.awayTeam?.countryName ?? "A definir"}
                        </span>
                        <strong>{formatDisplayScore(displayScore.away)}</strong>
                      </div>
                    </article>
                  );
                })()
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
