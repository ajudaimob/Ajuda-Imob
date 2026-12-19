import { createBrowserRouter, Navigate } from "react-router";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { RecuperarSenha, RedefinirSenha } from "./pages/RecuperarSenha";
import { Viabilidades } from "./pages/Viabilidades";
import { MapaViabilidade } from "./pages/MapaViabilidade";
import { Cadastro } from "./pages/Cadastro";
import { Usuarios } from "./pages/Usuarios";
import { MeuPlano } from "./pages/MeuPlano";
import { OrcamentoObra } from "./pages/OrcamentoObra";
import { Orcamentos } from "./pages/Orcamentos";
import { MinhaMarca } from "./pages/MinhaMarca";
import { NovaAvaliacao } from "./pages/NovaAvaliacao";
import { AvaliacaoView } from "./pages/AvaliacaoView";
import { AvaliacoesLista } from "./pages/AvaliacoesLista";
import { NovaViabilidade } from "./pages/NovaViabilidade";
import { ViabilidadeEstudo } from "./pages/ViabilidadeEstudo";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Landing,
  },
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/cadastro",
    Component: Cadastro,
  },
  {
    path: "/recuperar-senha",
    Component: RecuperarSenha,
  },
  {
    path: "/redefinir-senha",
    Component: RedefinirSenha,
  },
  {
    // telas do Ajuda Imob antigo (avaliações e contratos) não fazem parte do Viabilidades
    path: "/checkout",
    element: <Navigate to="/dashboard/meu-plano" replace />,
  },
  {
    path: "/dashboard",
    element: (
      <ProtectedRoute>
        <Layout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, Component: Dashboard },
      ...["contratos", "novo-contrato", "contrato/:id"].map((path) => ({ path, element: <Navigate to="/dashboard" replace /> })),
      { path: "avaliacoes", Component: AvaliacoesLista },
      { path: "nova-avaliacao", Component: NovaAvaliacao },
      { path: "avaliacao/:id", Component: AvaliacaoView },
      { path: "orcamentos", Component: Orcamentos },
      { path: "minha-marca", Component: MinhaMarca },
      { path: "viabilidades", Component: Viabilidades },
      { path: "nova-viabilidade", Component: NovaViabilidade },
      { path: "mapa-viabilidade", Component: MapaViabilidade },
      { path: "usuarios", Component: Usuarios },
      { path: "meu-plano", Component: MeuPlano },
      { path: "viabilidade/:id/orcamento", Component: OrcamentoObra },
      { path: "viabilidade/:id", Component: ViabilidadeEstudo },
    ],
  },
]);
