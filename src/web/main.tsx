import React from "react";
import ReactDOM from "react-dom/client";
import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminMatchesPage } from "./pages/AdminMatchesPage";
import { BracketPage } from "./pages/BracketPage";
import { PublicHomePage } from "./pages/PublicHomePage";
import { TeamsPage } from "./pages/TeamsPage";
import "./styles.css";
import { AppLayout } from "./ui/AppLayout";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <PublicHomePage /> },
      { path: "/mata-mata", element: <PublicHomePage initialPhaseHint="ROUND_OF_32" /> },
      { path: "/admin/login", element: <AdminLoginPage /> },
      { path: "/admin", element: <AdminDashboardPage /> },
      { path: "/admin/jogos", element: <AdminMatchesPage /> },
      { path: "/admin/participantes", element: <TeamsPage /> },
      { path: "/admin/times", element: <Navigate replace to="/admin/participantes" /> },
      { path: "/admin/mata-mata", element: <BracketPage mode="admin" /> }
    ]
  }
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
