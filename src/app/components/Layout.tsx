import { Outlet, Link, useNavigate } from "react-router";
import { Button } from "./ui/button";
import { Building2, Home, Plus, LogOut, User, FileText, Landmark, Map as MapIcon, Users, CreditCard } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useAcesso } from "../acesso/acesso";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";

export function Layout() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { acesso } = useAcesso();
  const nome = acesso?.nome || (user?.user_metadata as any)?.nome || user?.email || "Minha conta";
  const iniciais = nome.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p: string) => p[0]?.toUpperCase()).join("");

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-8">
              <Link to="/dashboard" className="flex items-center gap-2">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-blue-600 rounded-lg flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <span className="text-xl font-semibold text-gray-900">
                  Ajuda Imob
                </span>
              </Link>
              <nav className="hidden md:flex gap-4">
                <Link to="/dashboard">
                  <Button variant="ghost" className="gap-2">
                    <Home className="w-4 h-4" />
                    Dashboard
                  </Button>
                </Link>
                <Link to="/dashboard/nova-avaliacao">
                  <Button variant="ghost" className="gap-2">
                    <Plus className="w-4 h-4" />
                    Nova Avaliação
                  </Button>
                </Link>
                <Link to="/dashboard/viabilidades">
                  <Button variant="ghost" className="gap-2">
                    <Landmark className="w-4 h-4" />
                    Viabilidade
                  </Button>
                </Link>
                <Link to="/dashboard/mapa-viabilidade">
                  <Button variant="ghost" className="gap-2">
                    <MapIcon className="w-4 h-4" />
                    Mapa
                  </Button>
                </Link>
                <Link to="/dashboard/contratos">
                  <Button variant="ghost" className="gap-2">
                    <FileText className="w-4 h-4" />
                    Contratos
                  </Button>
                </Link>
                {acesso?.is_admin && (
                  <Link to="/dashboard/usuarios">
                    <Button variant="ghost" className="gap-2">
                      <Users className="w-4 h-4" />
                      Usuários
                    </Button>
                  </Link>
                )}
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2">
                    <Avatar className="w-8 h-8">
                      <AvatarFallback>{iniciais || "?"}</AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline max-w-[160px] truncate">{nome}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Minha Conta</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled>
                    <User className="mr-2 h-4 w-4" />
                    <span>{acesso?.tipo_acesso === "profissional" ? "Acesso profissional" : "Acesso comum"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/dashboard/meu-plano")}>
                    <CreditCard className="mr-2 h-4 w-4" />
                    <span>Meu plano</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sair</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
