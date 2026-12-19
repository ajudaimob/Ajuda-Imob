import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Calculator, Loader2, Plus, Search } from 'lucide-react';
import * as svc from '../viabilidade/servico';
import { PADROES } from '../viabilidade/orcamento';
import { useAcesso } from '../acesso/acesso';

const R$ = (n?: number) => (n !== undefined && n !== null ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '-');
const pct = (n?: number) => (n !== undefined && n !== null ? `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '-');
type Escopo = 'meus' | 'equipe' | 'todos';

/** Orçamentos preliminares de obra feitos a partir dos estudos, e os estudos que ainda não têm orçamento. */
export function Orcamentos() {
  const { acesso } = useAcesso();
  const gestor = acesso?.papel === 'gestor_equipe' || acesso?.papel === 'gestor_empresa';
  const [escopo, setEscopo] = useState<Escopo>('meus');
  const [linhas, setLinhas] = useState<svc.LinhaVisivel[] | null>(null);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    setLinhas(null); setErro('');
    svc.estudosVisiveis(escopo, 300).then(setLinhas).catch((e) => { setErro(e.message); setLinhas([]); });
  }, [escopo]);

  const abas: { id: Escopo; rotulo: string }[] = [
    { id: 'meus', rotulo: 'Meus' },
    ...(gestor ? [{ id: 'equipe' as Escopo, rotulo: acesso?.papel === 'gestor_empresa' ? 'Da empresa' : 'Da equipe' }] : []),
    ...(acesso?.is_admin ? [{ id: 'todos' as Escopo, rotulo: 'Todos (master)' }] : []),
  ];
  const filtradas = useMemo(() => (linhas || []).filter((l) => !busca || `${l.codigo} ${l.nome_estudo} ${l.endereco} ${l.autor_nome} ${l.resumo?.bairro}`.toLowerCase().includes(busca.toLowerCase())), [linhas, busca]);
  const orcamentos = filtradas.flatMap((l) => (l.resumo?.orcamentos || []).map((o) => ({ ...o, estudo: l }))).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const semOrcamento = filtradas.filter((l) => !(l.resumo?.orcamentos || []).length);
  const nomePadrao = (id: string) => PADROES.find((p) => p.id === id)?.nome || id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Orçamentos de obra</h1>
          <p className="text-gray-500 mt-1">Orçamento preliminar feito a partir de cada estudo de viabilidade: custo da obra, venda, impostos, terreno e lucro.</p>
        </div>
        <Link to="/dashboard/nova-viabilidade"><Button variant="outline" className="gap-2"><Plus className="w-4 h-4" />Novo estudo</Button></Link>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {abas.length > 1 && (
          <div className="inline-flex rounded-lg border bg-white p-1">
            {abas.map((a) => <button key={a.id} onClick={() => setEscopo(a.id)} className={`px-3 py-1.5 rounded-md text-sm ${escopo === a.id ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>{a.rotulo}</button>)}
          </div>
        )}
        <div className="relative flex-1 min-w-[220px] max-w-sm"><Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" /><Input className="pl-9" placeholder="Buscar por estudo, endereço ou bairro" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      </div>

      {!linhas ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>
        : erro ? <p className="text-sm text-red-600">{erro}</p> : (
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              {!orcamentos.length ? (
                <div className="text-center py-12 px-4"><Calculator className="w-10 h-10 mx-auto text-gray-300" /><p className="text-gray-500 mt-2">Nenhum orçamento salvo ainda. Abra um estudo e clique em "Orçamento da obra".</p></div>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs uppercase tracking-wide text-gray-500 bg-gray-50">
                    <th className="px-4 py-3">Orçamento</th><th className="px-4">Estudo</th><th className="px-4">Cenário e padrão</th><th className="px-4 text-right">Custo da obra</th><th className="px-4 text-right">Lucro</th><th className="px-4 text-right">Margem</th><th className="px-4">Data</th>
                  </tr></thead>
                  <tbody>
                    {orcamentos.map((o) => (
                      <tr key={o.codigo + o.estudo.id} className="border-t hover:bg-purple-50/40">
                        <td className="px-4 py-3 font-mono text-xs text-purple-700 whitespace-nowrap"><Link to={`/dashboard/viabilidade/${o.estudo.id}/orcamento`}>{o.codigo}</Link></td>
                        <td className="px-4"><Link to={`/dashboard/viabilidade/${o.estudo.id}`} className="font-medium hover:underline">{o.estudo.nome_estudo}</Link><p className="text-xs text-gray-500">{o.estudo.codigo}{escopo !== 'meus' && o.estudo.autor_nome ? ` · ${o.estudo.autor_nome}` : ''}</p></td>
                        <td className="px-4 text-xs">{o.cenario}<p className="text-gray-500">padrão {nomePadrao(o.padrao).toLowerCase()}</p></td>
                        <td className="px-4 text-right whitespace-nowrap">{R$(o.total)}</td>
                        <td className={`px-4 text-right whitespace-nowrap ${o.lucro !== undefined && o.lucro < 0 ? 'text-red-600' : 'text-green-700'}`}>{R$(o.lucro)}</td>
                        <td className="px-4 text-right whitespace-nowrap">{pct(o.margem)}</td>
                        <td className="px-4 text-gray-500 whitespace-nowrap">{new Date(o.criadoEm).toLocaleDateString('pt-BR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          {!!semOrcamento.length && (
            <div>
              <h2 className="font-semibold text-gray-900 mb-3">Estudos sem orçamento</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {semOrcamento.slice(0, 30).map((l) => (
                  <Card key={l.id}><CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0"><p className="font-mono text-xs text-purple-700">{l.codigo}</p><p className="font-medium truncate">{l.nome_estudo}</p><p className="text-xs text-gray-500 truncate">{l.resumo?.cenario || l.resumo?.bairro || l.endereco}</p></div>
                    <Link to={`/dashboard/viabilidade/${l.id}/orcamento`}><Button size="sm" variant="outline" className="gap-1 shrink-0"><Calculator className="w-4 h-4" />Orçar</Button></Link>
                  </CardContent></Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
