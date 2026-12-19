// Lista de avaliações (minhas, da equipe ou todas que posso ver).
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { BadgeDollarSign, Loader2, Plus, Trash2 } from 'lucide-react';
import { useAcesso } from '../acesso/acesso';
import * as av from '../avaliacao/servico';

const R$ = (n?: number) => (n ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '–');

export function AvaliacoesLista() {
  const navigate = useNavigate();
  const { acesso } = useAcesso();
  const gestor = !!acesso?.is_admin || acesso?.papel === 'gestor_equipe' || acesso?.papel === 'gestor_empresa';
  const [escopo, setEscopo] = useState<'meus' | 'equipe' | 'todos'>('meus');
  const [linhas, setLinhas] = useState<av.LinhaAvaliacao[] | null>(null);
  const [erro, setErro] = useState('');
  const teste = av.lerTeste();

  useEffect(() => { setLinhas(null); av.avaliacoesVisiveis(escopo).then(setLinhas).catch((e) => { setErro(e.message); setLinhas([]); }); }, [escopo]);

  const excluir = async (l: av.LinhaAvaliacao) => {
    if (!confirm(`Excluir a avaliação ${l.codigo}? Não dá para desfazer.`)) return;
    try { await av.excluirAvaliacao(l.id); setLinhas((x) => x?.filter((y) => y.id !== l.id) || null); } catch (e: any) { setErro(e.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Avaliações</h1>
          <p className="text-gray-500 mt-1">PTAMs com pesquisa de mercado, cálculo pela NBR 14653-2 e a sua assinatura.</p>
        </div>
        <Button className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600" onClick={() => navigate('/dashboard/mapa-viabilidade?para=avaliacao')}><Plus className="w-4 h-4" />Nova avaliação</Button>
      </div>
      {gestor && (
        <div className="flex gap-2">{([['meus', 'Minhas'], ['equipe', 'Da equipe'], ['todos', 'Todas']] as const).map(([k, r]) => <Button key={k} size="sm" variant={escopo === k ? 'default' : 'outline'} onClick={() => setEscopo(k)}>{r}</Button>)}</div>
      )}
      {teste && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm flex items-center justify-between gap-3"><span>Você tem uma avaliação teste ainda não salva.</span><Button size="sm" variant="outline" onClick={() => navigate('/dashboard/avaliacao/teste')}>Abrir</Button></div>}
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {!linhas ? <div className="p-6 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>
            : !linhas.length ? (
              <div className="p-10 text-center space-y-3">
                <BadgeDollarSign className="w-10 h-10 text-purple-300 mx-auto" />
                <p className="text-gray-600">Nenhuma avaliação ainda.</p>
                <Button onClick={() => navigate('/dashboard/mapa-viabilidade?para=avaliacao')}>Fazer a primeira avaliação</Button>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-gray-500 border-b"><th className="p-3">Nº</th><th className="p-3">Imóvel</th><th className="p-3">Solicitante</th><th className="p-3 text-right">Valor</th><th className="p-3">Grau</th><th className="p-3">Data</th>{escopo !== 'meus' && <th className="p-3">Autor</th>}{acesso?.is_admin && <th />}</tr></thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.id} className="border-b last:border-0 hover:bg-purple-50/40 cursor-pointer" onClick={() => navigate(`/dashboard/avaliacao/${l.id}`)}>
                      <td className="p-3 font-mono text-xs">{l.codigo}</td>
                      <td className="p-3"><p className="font-medium">{l.titulo}</p><p className="text-xs text-gray-500">{l.resumo?.area ? `${l.resumo.area.toLocaleString('pt-BR')} m²` : ''}</p></td>
                      <td className="p-3">{l.solicitante}</td>
                      <td className="p-3 text-right font-semibold">{R$(l.resumo?.valor)}</td>
                      <td className="p-3">{l.resumo?.grau && l.resumo.grau !== 'fora' ? <Badge variant="secondary">Grau {l.resumo.grau}</Badge> : '–'}</td>
                      <td className="p-3 text-gray-500">{new Date(l.created_at).toLocaleDateString('pt-BR')}</td>
                      {escopo !== 'meus' && <td className="p-3 text-gray-500">{l.autor_nome || l.autor_email}</td>}
                      {acesso?.is_admin && <td className="p-3"><button aria-label="Excluir" onClick={(e) => { e.stopPropagation(); excluir(l); }}><Trash2 className="w-4 h-4 text-gray-400 hover:text-red-600" /></button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
