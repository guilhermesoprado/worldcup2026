import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api";

const adminRoutes = [
  "/admin",
  "/admin/jogos",
  "/admin/participantes",
  "/admin/times",
  "/admin/mata-mata"
];

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminArea = adminRoutes.some((route) => location.pathname.startsWith(route));
  const [authState, setAuthState] = useState<"loading" | "authenticated" | "public">("loading");
  const [username, setUsername] = useState<string>("");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    apiFetch<{ user?: { username: string } }>("/api/auth/me")
      .then((payload) => {
        if (!mounted) {
          return;
        }

        setAuthState("authenticated");
        setUsername(payload.user?.username ?? "admin");
      })
      .catch(() => {
        if (!mounted) {
          return;
        }

        setAuthState("public");
        setUsername("");
      });

    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    setIsDrawerOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setAuthState("public");
    setUsername("");
    setIsDrawerOpen(false);
    navigate("/", { replace: true });
  }

  const showAdminMenu = authState === "authenticated";
  const adminNavItems = [
    {
      to: "/admin",
      label: "Resumo"
    },
    {
      to: "/admin/jogos",
      label: "Jogos"
    },
    {
      to: "/admin/participantes",
      label: "Participantes"
    },
    {
      to: "/admin/mata-mata",
      label: "Mata-mata"
    }
  ];

  return (
    <div className={showAdminMenu ? "shell shell-admin" : "shell"}>
      {showAdminMenu ? (
        <>
          <header className="mobile-shell-header">
            <button
              aria-expanded={isDrawerOpen}
              aria-label="Abrir menu"
              className="mobile-menu-button"
              onClick={() => setIsDrawerOpen((current) => !current)}
              type="button"
            >
              <span />
              <span />
              <span />
            </button>

            <Link className="mobile-brand-link" to="/">
              <span className="mobile-brand-title">Copa do Mundo 2026</span>
              <span className="mobile-brand-subtitle">
                {isAdminArea ? "Painel do organizador" : "Central da competição"}
              </span>
            </Link>
          </header>

          <div
            className={isDrawerOpen ? "mobile-drawer-backdrop visible" : "mobile-drawer-backdrop"}
            onClick={() => setIsDrawerOpen(false)}
          />

          <aside
            className={isDrawerOpen ? "admin-sidebar drawer-open" : "admin-sidebar"}
            aria-label="Navegação principal"
          >
            <div className="admin-sidebar-top">
              <Link className="admin-sidebar-brand-block" to="/">
                <span className="admin-sidebar-brand-copy">
                  <span className="admin-sidebar-brand-overline">Liga oficial</span>
                  <strong>Copa do Mundo 2026</strong>
                  <span className="admin-sidebar-brand-subtitle">
                    {isAdminArea ? "Painel do organizador" : "Central da competição"}
                  </span>
                </span>
              </Link>

              <button
                aria-label="Fechar menu"
                className="admin-sidebar-close"
                onClick={() => setIsDrawerOpen(false)}
                type="button"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <nav className="admin-sidebar-nav">
              {adminNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  className={({ isActive }) =>
                    isActive ? "admin-sidebar-link active" : "admin-sidebar-link"
                  }
                  end={item.to === "/admin"}
                  to={item.to}
                >
                  <span className="admin-sidebar-copy">
                    <strong>{item.label}</strong>
                  </span>
                </NavLink>
              ))}

              <button
                className="admin-sidebar-link admin-sidebar-action"
                onClick={() => void handleLogout()}
                type="button"
              >
                <span className="admin-sidebar-copy">
                  <strong>Sair</strong>
                </span>
              </button>
            </nav>
          </aside>
        </>
      ) : null}

      <main className={showAdminMenu ? "page admin-page-shell" : "page"}>
        <Outlet />
      </main>
    </div>
  );
}
