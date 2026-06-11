import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { CountryFlag } from "../components/CountryFlag";

type Team = {
  id: string;
  cartoleiroName: string;
  cartolaTeamName: string;
  cartolaTeamId?: number | null;
  cartolaSlug?: string | null;
  cartolaShieldUrl?: string | null;
  countryName: string;
  groupCode: string;
  groupPosition: number;
};

export function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);

  async function load() {
    try {
      await apiFetch("/api/auth/me");
      setIsAuthed(true);
      const response = await apiFetch<{ teams: Team[] }>("/api/admin/teams");
      setTeams(response.teams);
    } catch {
      setIsAuthed(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (isAuthed === false) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <div className="stack">
      <section className="admin-hero full-span">
        <div>
          <p className="eyebrow">Cadastro administrativo</p>
          <h2>Participantes</h2>
          <p className="muted-text">
            Base oficial travada com os cartoleiros, seleções representadas e vínculos do Cartola.
          </p>
        </div>
      </section>

      <section className="panel full-span">
        <p className="eyebrow">Participantes</p>
        <h2>Lista cadastrada</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Cartoleiro</th>
              <th>Seleção</th>
              <th>Grupo</th>
              <th>Pos.</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((team) => (
              <tr key={team.id}>
                <td>{team.cartoleiroName}</td>
                <td>
                  <CountryFlag countryName={team.countryName} />
                  {team.countryName}
                </td>
                <td>{team.groupCode}</td>
                <td>{team.groupPosition}</td>
                <td>{team.cartolaTeamName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
