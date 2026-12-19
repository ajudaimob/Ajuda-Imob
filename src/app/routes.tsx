import { createBrowserRouter } from "react-router";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Checkout } from "./pages/Checkout";
import { Dashboard } from "./pages/Dashboard";
import { Avaliacoes } from "./pages/Avaliacoes";
import { RecuperarSenha, RedefinirSenha } from "./pages/RecuperarSenha";
import { NewEvaluation } from "./pages/NewEvaluation";
import { EvaluationView } from "./pages/EvaluationView";
import { Contracts } from "./pages/Contracts";
import { NewContract } from "./pages/NewContract";
import { ContractView } from "./pages/ContractView";
import { Viabilidades } from "./pages/Viabilidades";
import { MapaViabilidade } from "./pages/MapaViabilidade";
import { Cadastro } from "./pages/Cadastro";
import { Usuarios } from "./pages/Usuarios";
import { MeuPlano } from "./pages/MeuPlano";
import { OrcamentoObra } from "./pages/OrcamentoObra";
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
    path: "/checkout",
    Component: Checkout,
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
      { path: "avaliacoes", Component: Avaliacoes },
      { path: "nova-avaliacao", Component: NewEvaluation },
      { path: "avaliacao/:id", Component: EvaluationView },
      { path: "contratos", Component: Contracts },
      { path: "novo-contrato", Component: NewContract },
      { path: "contrato/:id", Component: ContractView },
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
