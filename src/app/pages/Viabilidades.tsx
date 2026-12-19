import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Building2, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import * as svc from '../viabilidade/servico';
import { useAcesso } from '../acesso/acesso';

const R$ = (n?: number) => (n ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '-');
type Escopo = 'meus' | 'equipe' | 'todos';

export function Viabilidades() {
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
    { id: 'meus', rotulo: 'Meus estudos' },
    ...(gestor ? [{ id: 'equipe' as Escopo, rotulo: acesso?.papel === 'gestor_empresa' ? `Da empresa${acesso.empresa_nome ? ` (${acesso.empresa_nome})` : ''}` : `Da equipe${acesso?.equipe_nome ? ` (${acesso.equipe_nome})` : ''}` }] : []),
    ...(acesso?.is_admin ? [{ id: 'todos' as Escopo, rotulo: 'Todos (master)' }] : []),
  ];
  const mostrarAutor = escopo !== 'meus';
  const master = !!acesso?.is_admin;
  const excluir = async (l: svc.LinhaVisivel) => {
    if (!window.confirm(`Excluir o estudo ${l.codigo} – ${l.nome_estudo}? Esta ação não pode ser desfeita.`)) return;
    try { await svc.excluir(l.id); setLinhas((x) => (x || []).filter((y) => y.id !== l.id)); } catch (e: any) { alert(e.message); }
  };
  const lista = useMemo(() => (linhas || []).filter((l) => !busca || `${l.codigo} ${l.nome_estudo} ${l.endereco} ${l.autor_nome} ${l.autor_email} ${l.empresa_nome} ${l.equipe_nome} ${l.resumo?.bairro}`.toLowerCase().includes(busca.toLowerCase())), [linhas, busca]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-bold text-gray-900">Estudos de viabilidade</h1><p className="text-gray-500 mt-1">Todos numerados pelo sistema. Você vê os seus{gestor ? ' e os de quem você gerencia' : ''}{acesso?.is_admin ? '; como master, vê todos' : ''}.</p></div>
        <Link to="/dashboard/nova-viabilidade"><Button className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600"><Plus className="w-4 h-4" />Novo estudo</Button></Link>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {abas.length > 1 && (
          <div className="inline-flex rounded-lg border bg-white p-1">
            {abas.map((a) => <button key={a.id} onClick={() => setEscopo(a.id)} className={`px-3 py-1.5 rounded-md text-sm ${escopo === a.id ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>{a.rotulo}</button>)}
          </div>
        )}
        <div className="relative flex-1 min-w-[220px] max-w-sm"><Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" /><Input className="pl-9" placeholder="Buscar por nome, endereço, bairro ou pessoa" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {!linhas ? <div className="p-6 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>
            : erro ? <p className="p-6 text-sm text-red-600">{erro}</p>
            : !lista.length ? <div className="text-center py-12"><Building2 className="w-10 h-10 mx-auto text-gray-300" /><p className="text-gray-500 mt-2">{busca ? 'Nada encontrado.' : 'Nenhum estudo ainda.'}</p></div>
            : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-gray-500 bg-gray-50">
                  <th className="px-4 py-3">Nº</th><th className="px-4">Estudo</th>{mostrarAutor && <th className="px-4">Quem fez</th>}<th className="px-4">Zona</th><th className="px-4">Cenário recomendado</th><th className="px-4 text-right">Outorga</th><th className="px-4 text-right">VGV</th><th className="px-4">Data</th>{master && <th className="px-2" />}
                </tr></thead>
                <tbody>
                  {lista.map((l) => (
                    <tr key={l.id} className="border-t hover:bg-purple-50/40">
                      <td className="px-4 py-3 font-mono text-xs text-purple-700 whitespace-nowrap"><Link to={`/dashboard/viabilidade/${l.id}`}>{l.codigo}</Link></td>
                      <td className="px-4"><Link to={`/dashboard/viabilidade/${l.id}`} className="font-medium hover:underline">{l.nome_estudo}</Link><p className="text-xs text-gray-500">{[l.resumo?.bairro, l.resumo?.area ? `${Math.round(l.resumo.area).toLocaleString('pt-BR')} m²` : '', (l.resumo?.lotes || 1) > 1 ? `${l.resumo?.lotes} lotes` : ''].filter(Boolean).join(' · ') || l.endereco}</p></td>
                      {mostrarAutor && <td className="px-4"><p>{l.autor_nome || l.autor_email}{l.perfil === 'profissional' && <Badge variant="secondary" className="ml-1">Pro</Badge>}</p><p className="text-xs text-gray-500">{[l.empresa_nome, l.equipe_nome].filter(Boolean).join(' · ')}</p></td>}
                      <td className="px-4">{l.resumo?.zona || '-'}</td>
                      <td className="px-4 text-xs">{l.resumo?.cenario || '-'}{l.resumo?.pavimentos ? ` · ${l.resumo.pavimentos} pav.` : ''}</td>
                      <td className="px-4 text-right whitespace-nowrap">{R$(l.resumo?.outorga)}</td>
                      <td className="px-4 text-right whitespace-nowrap">{R$(l.resumo?.vgv)}</td>
                      <td className="px-4 text-gray-500 whitespace-nowrap">{new Date(l.created_at).toLocaleDateString('pt-BR')}</td>
                      {master && <td className="px-2"><button onClick={() => excluir(l)} title="Excluir estudo" className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button></td>}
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
