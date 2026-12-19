// Administração de acessos: aprova cadastros (comum ou arquiteto/engenheiro), recusa e suspende.
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Check, HardHat, Loader2, RefreshCw, Search, ShieldAlert, User, X } from 'lucide-react';
import { useAcesso } from '../acesso/acesso';

interface Linha {
  id: string; email: string; nome?: string; telefone?: string; criado_em: string; status_acesso: string; tipo_acesso: string;
  tipo_solicitado: string; profissao?: string; registro_profissional?: string; is_admin: boolean; aprovado_em?: string;
  motivo_recusa?: string; acesso_ate?: string; creditos_estudos: number; ultimo_login?: string;
}

const COR_STATUS: Record<string, string> = { pendente: 'bg-amber-100 text-amber-800', aprovado: 'bg-green-100 text-green-800', recusado: 'bg-red-100 text-red-800', suspenso: 'bg-gray-200 text-gray-700' };
const data = (s?: string) => (s ? new Date(s).toLocaleDateString('pt-BR') : '-');

export function Usuarios() {
  const { acesso } = useAcesso();
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<'pendente' | 'todos'>('pendente');
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [pixAtivo, setPixAtivo] = useState<boolean | null>(null);

  const carregar = async () => {
    setCarregando(true); setErro('');
    const { data: d, error } = await supabase.rpc('admin_listar_usuarios');
    if (error) setErro(error.message); else setLinhas(d as Linha[]);
    const { data: cfg } = await supabase.from('configuracoes').select('valor').eq('chave', 'cobranca_pix_ativa').maybeSingle();
    setPixAtivo(cfg ? cfg.valor === true || cfg.valor === 'true' : null);
    setCarregando(false);
  };
  useEffect(() => { carregar(); }, []);

  const definir = async (l: Linha, status: string, tipo: string) => {
    let motivo: string | null = null;
    if (status === 'recusado' || status === 'suspenso') { motivo = window.prompt(`Motivo (aparece para ${l.nome || l.email}):`, '') ; if (motivo === null) return; }
    setOcupado(l.id);
    const { error } = await supabase.rpc('admin_definir_acesso', { alvo: l.id, novo_status: status, novo_tipo: tipo, registro: null, motivo });
    setOcupado(null);
    if (error) return alert(error.message);
    carregar();
  };

  const alternarPix = async (v: boolean) => {
    if (v && !window.confirm('Ligar a cobrança via PIX? A partir daí, contas sem pagamento em dia não conseguem fazer novos estudos.')) return;
    const { error } = await supabase.from('configuracoes').update({ valor: v, atualizado_em: new Date().toISOString() }).eq('chave', 'cobranca_pix_ativa');
    if (error) return alert(error.message);
    setPixAtivo(v);
  };

  const lista = useMemo(() => linhas.filter((l) => (filtro === 'todos' || l.status_acesso === 'pendente')
    && (!busca || `${l.nome} ${l.email} ${l.registro_profissional}`.toLowerCase().includes(busca.toLowerCase()))), [linhas, filtro, busca]);
  const nPend = linhas.filter((l) => l.status_acesso === 'pendente').length;

  if (acesso && !acesso.is_admin) return <p className="text-gray-600">Esta área é só para administradores.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Usuários e acessos</h1>
          <p className="text-gray-500 mt-1">Cadastros novos chegam aqui para aprovação. Você escolhe se a conta entra como acesso comum ou profissional.</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={carregar}><RefreshCw className="w-4 h-4" />Atualizar</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border bg-white p-1">
          <button onClick={() => setFiltro('pendente')} className={`px-3 py-1.5 rounded-md text-sm ${filtro === 'pendente' ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>Aguardando aprovação ({nPend})</button>
          <button onClick={() => setFiltro('todos')} className={`px-3 py-1.5 rounded-md text-sm ${filtro === 'todos' ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>Todos ({linhas.length})</button>
        </div>
        <div className="relative flex-1 min-w-[220px] max-w-sm"><Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" /><Input className="pl-9" placeholder="Nome, e-mail ou CAU/CREA" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {pixAtivo !== null && (
          <label className="ml-auto flex items-center gap-2 text-sm bg-white border rounded-lg px-3 py-2"><Switch checked={pixAtivo} onCheckedChange={alternarPix} />Cobrança via PIX {pixAtivo ? 'ligada' : 'desligada'}</label>
        )}
      </div>

      {erro && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex gap-2"><ShieldAlert className="w-4 h-4 mt-0.5" />{/Apenas administradores/.test(erro) ? 'Sua conta não é administradora.' : /admin_listar_usuarios|function/.test(erro) ? 'Rode o script ACESSO_SUPABASE.sql no Supabase para ativar a aprovação de cadastros.' : erro}</div>}

      {carregando ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div> : (
        <div className="space-y-3">
          {!lista.length && <p className="text-gray-500 text-sm">{filtro === 'pendente' ? 'Nenhum cadastro aguardando aprovação.' : 'Nenhum usuário encontrado.'}</p>}
          {lista.map((l) => (
            <Card key={l.id}>
              <CardContent className="p-4 flex flex-wrap items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${l.tipo_solicitado === 'profissional' ? 'bg-blue-100' : 'bg-purple-100'}`}>
                  {l.tipo_solicitado === 'profissional' ? <HardHat className="w-5 h-5 text-blue-700" /> : <User className="w-5 h-5 text-purple-700" />}
                </div>
                <div className="flex-1 min-w-[240px]">
                  <p className="font-semibold">{l.nome || '(sem nome)'} {l.is_admin && <Badge className="ml-1">admin</Badge>}</p>
                  <p className="text-sm text-gray-600">{l.email}{l.telefone ? ` · ${l.telefone}` : ''}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Pediu: <b>{l.tipo_solicitado === 'profissional' ? `${l.profissao === 'engenheiro' ? 'Engenheiro' : 'Arquiteto'} (${l.registro_profissional || 'sem registro'})` : 'acesso comum'}</b>
                    {' · '}cadastro {data(l.criado_em)}{l.ultimo_login ? ` · último acesso ${data(l.ultimo_login)}` : ''}
                    {l.status_acesso === 'aprovado' && ` · acesso ${l.tipo_acesso === 'profissional' ? 'profissional' : 'comum'}`}
                    {l.motivo_recusa ? ` · motivo: ${l.motivo_recusa}` : ''}
                  </p>
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${COR_STATUS[l.status_acesso] || ''}`}>{l.status_acesso}</span>
                <div className="flex flex-wrap gap-2">
                  {ocupado === l.id ? <Loader2 className="w-5 h-5 animate-spin text-purple-600" /> : <>
                    {(l.status_acesso !== 'aprovado' || l.tipo_acesso !== 'comum') && <Button size="sm" variant="outline" className="gap-1" onClick={() => definir(l, 'aprovado', 'comum')}><Check className="w-4 h-4" />Aprovar comum</Button>}
                    {(l.status_acesso !== 'aprovado' || l.tipo_acesso !== 'profissional') && <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700" onClick={() => definir(l, 'aprovado', 'profissional')}><HardHat className="w-4 h-4" />Aprovar profissional</Button>}
                    {l.status_acesso === 'pendente' && <Button size="sm" variant="ghost" className="gap-1 text-red-600" onClick={() => definir(l, 'recusado', l.tipo_acesso)}><X className="w-4 h-4" />Recusar</Button>}
                    {l.status_acesso === 'aprovado' && !l.is_admin && <Button size="sm" variant="ghost" className="text-gray-600" onClick={() => definir(l, 'suspenso', l.tipo_acesso)}>Suspender</Button>}
                  </>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
