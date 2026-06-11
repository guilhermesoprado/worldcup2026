import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api";

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      navigate("/admin");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="auth-shell">
      <form className="panel auth-form" onSubmit={handleSubmit}>
        <p className="eyebrow">Acesso administrativo</p>
        <h2>Entrar no painel</h2>
        <p className="muted-text">
          Acesse a central de gerenciamento para lançar resultados, organizar participantes e
          acompanhar o mata-mata.
        </p>
        <label>
          Usuário
          <input value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label>
          Senha
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="error-text">{error}</p>}
        <button className="primary-button" disabled={isLoading} type="submit">
          {isLoading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </section>
  );
}
