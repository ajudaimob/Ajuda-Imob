import { useState, useEffect } from "react";
import { Link } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Plus, FileText, MapPin, Calendar, Download, Eye, User } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import type { Avaliacao } from "../../lib/supabase";

export function Avaliacoes() {
  const { user } = useAuth();
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadAvaliacoes();
    }
  }, [user]);

  const loadAvaliacoes = async () => {
    try {
      const { data, error } = await supabase
        .from('avaliacoes')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setAvaliacoes(data || []);
    } catch (error) {
      console.error('Erro ao carregar avaliações:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalAvaliacoes = avaliacoes.length;
  const avaliacoesEsteMes = avaliacoes.filter(a => {
    const dataAvaliacao = new Date(a.created_at);
    const hoje = new Date();
    return dataAvaliacao.getMonth() === hoje.getMonth() &&
           dataAvaliacao.getFullYear() === hoje.getFullYear();
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Avaliações</h1>
          <p className="text-gray-500 mt-1">
            Gerencie suas avaliações de imóveis
          </p>
        </div>
        <Link to="/dashboard/nova-avaliacao">
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Nova Avaliação
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total de Avaliações
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAvaliacoes}</div>
            <p className="text-xs text-muted-foreground">
              {avaliacoesEsteMes > 0 ? `+${avaliacoesEsteMes} este mês` : 'Nenhuma este mês'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Valor Médio
            </CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {avaliacoes.length > 0 ? 'Calculando...' : 'R$ 0'}
            </div>
            <p className="text-xs text-muted-foreground">
              Média das avaliações
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Este Mês
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avaliacoesEsteMes}</div>
            <p className="text-xs text-muted-foreground">
              Avaliações realizadas
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Avaliações Recentes</CardTitle>
          <CardDescription>
            Últimas avaliações de imóveis realizadas
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-gray-500">
              Carregando avaliações...
            </div>
          ) : avaliacoes.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">
                Você ainda não criou nenhuma avaliação
              </p>
              <Link to="/dashboard/nova-avaliacao">
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Criar primeira avaliação
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {avaliacoes.map((avaliacao) => (
                <div
                  key={avaliacao.id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-6 h-6 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900">
                          {avaliacao.endereco}
                        </h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {avaliacao.cidade}
                          </span>
                          <span>Matrícula: {avaliacao.matricula}</span>
                          <span>{avaliacao.data}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-1 text-sm text-gray-600">
                          <User className="w-3 h-3" />
                          <span>Solicitante: {avaliacao.solicitante}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="font-semibold text-blue-600">
                            {avaliacao.valor}
                          </span>
                          <Badge
                            variant={
                              avaliacao.status === "Concluída"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {avaliacao.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Link to={`/dashboard/avaliacao/${avaliacao.id}`}>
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
