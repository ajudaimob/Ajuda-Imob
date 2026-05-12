import { useState, useEffect } from "react";
import { Link } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Plus, FileText, Calendar, Download, Eye, User, Home } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import type { Contrato } from "../../lib/supabase";

export function Contracts() {
  const { user } = useAuth();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadContratos();
    }
  }, [user]);

  const loadContratos = async () => {
    try {
      const { data, error } = await supabase
        .from('contratos')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setContratos(data || []);
    } catch (error) {
      console.error('Erro ao carregar contratos:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalContratos = contratos.length;
  const contratosAssinados = contratos.filter(c => c.status === "Assinado").length;
  const contratosEmAnalise = contratos.filter(c => c.status === "Em Análise").length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Contratos</h1>
          <p className="text-gray-500 mt-1">
            Gerencie contratos de compra, venda e aluguel
          </p>
        </div>
        <Link to="/dashboard/novo-contrato">
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Novo Contrato
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total de Contratos
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalContratos}</div>
            <p className="text-xs text-muted-foreground">
              {totalContratos > 0 ? 'Todos os períodos' : 'Nenhum ainda'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Assinados
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{contratosAssinados}</div>
            <p className="text-xs text-muted-foreground">
              {totalContratos > 0 ? `${Math.round((contratosAssinados / totalContratos) * 100)}% dos contratos` : '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Em Análise
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{contratosEmAnalise}</div>
            <p className="text-xs text-muted-foreground">
              Aguardando aprovação
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Contratos Recentes</CardTitle>
          <CardDescription>
            Últimos contratos criados e gerenciados
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-gray-500">
              Carregando contratos...
            </div>
          ) : contratos.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">
                Você ainda não criou nenhum contrato
              </p>
              <Link to="/dashboard/novo-contrato">
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Criar primeiro contrato
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {contratos.map((contrato) => (
                <div
                  key={contrato.id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-6 h-6 text-purple-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900">
                            Contrato de {contrato.tipo}
                          </h3>
                          <Badge
                            variant={
                              contrato.status === "Assinado"
                                ? "default"
                                : contrato.status === "Em Análise"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {contrato.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 mt-1 text-sm text-gray-600">
                          <Home className="w-3 h-3" />
                          <span>{contrato.imovel}</span>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                          {contrato.tipo === "Compra e Venda" ? (
                            <>
                              {contrato.comprador && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  Comprador: {contrato.comprador}
                                </span>
                              )}
                              {contrato.vendedor && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  Vendedor: {contrato.vendedor}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              {contrato.locatario && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  Locatário: {contrato.locatario}
                                </span>
                              )}
                              {contrato.locador && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  Locador: {contrato.locador}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-4 mt-2">
                          <span className="font-semibold text-purple-600">
                            {contrato.valor}
                          </span>
                          <span className="text-sm text-gray-500">
                            Comissão: {contrato.comissao}
                          </span>
                          <span className="text-sm text-gray-500">{contrato.data}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Link to={`/dashboard/contrato/${contrato.id}`}>
                      <Button variant="outline" size="sm" className="gap-2">
                        <Eye className="w-4 h-4" />
                        Ver
                      </Button>
                    </Link>
                    <Button variant="outline" size="sm" className="gap-2">
                      <Download className="w-4 h-4" />
                      PDF
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
