// Painel master: aprova cadastros, define o tipo de acesso e organiza as pessoas em empresas e equipes.
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Building2, Check, Copy, HardHat, KeyRound, Link2, Loader2, MessageCircle, Plus, RefreshCw, Search, ShieldAlert, Trash2, User, UserPlus, Users, X } from 'lucide-react';
import { useAcesso } from '../acesso/acesso';

interface Linha {
  id: string; email: string; nome?: string; telefone?: string; criado_em: string; status_acesso: string; tipo_acesso: string;
  tipo_solicitado: string; profissao?: string; registro_profissional?: string; is_admin: boolean; aprovado_em?: string;
  motivo_recusa?: string; acesso_ate?: string; creditos_estudos: number; ultimo_login?: string;
  empresa_id?: string | null; empresa_nome?: string | null; equipe_id?: string | null; equipe_nome?: string | null; papel: string; codigo_empresa_cadastro?: string | null;
  isento_cobranca?: boolean; isento_efetivo?: boolean; teste_usado?: boolean;
  creditos_avaliacoes?: number; teste_avaliacao_usado?: boolean;
}
interface Empresa { id: string; nome: string; codigo_convite: string; ativa: boolean }
interface Equipe { id: string; empresa_id: string; nome: string }

const COR_STATUS: Record<string, string> = { pendente: 'bg-amber-100 text-amber-800', aprovado: 'bg-green-100 text-green-800', recusado: 'bg-red-100 text-red-800', suspenso: 'bg-gray-200 text-gray-700' };
const PAPEIS: Record<string, string> = { membro: 'Membro', gestor_equipe: 'Gestor da equipe', gestor_empresa: 'Gestor da empresa' };
const data = (s?: string) => (s ? new Date(s).toLocaleDateString('pt-BR') : '-');
const sel = 'h-8 rounded-md border bg-white px-2 text-sm';

function Vinculo({ l, empresas, equipes, onSalvo }: { l: Linha; empresas: Empresa[]; equipes: Equipe[]; onSalvo: () => void }) {
  const [emp, setEmp] = useState(l.empresa_id || '');
  const [eq, setEq] = useState(l.equipe_id || '');
  const [papel, setPapel] = useState(l.papel || 'membro');
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { setEmp(l.empresa_id || ''); setEq(l.equipe_id || ''); setPapel(l.papel || 'membro'); }, [l.empresa_id, l.equipe_id, l.papel]);
  const mudou = emp !== (l.empresa_id || '') || eq !== (l.equipe_id || '') || papel !== (l.papel || 'membro');
  const doEmp = equipes.filter((q) => q.empresa_id === emp);
  const salvar = async () => {
    setSalvando(true);
    const { error } = await supabase.rpc('admin_definir_vinculo', { alvo: l.id, empresa: emp || null, equipe: eq || null, novo_papel: emp ? papel : 'membro' });
    setSalvando(false);
    if (error) return alert(error.message);
    onSalvo();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Building2 className="w-4 h-4 text-gray-400" />
      <select aria-label="Empresa" className={sel} value={emp} onChange={(e) => { setEmp(e.target.value); setEq(''); if (!e.target.value) setPapel('membro'); }}>
        <option value="">Sem imobiliária</option>
        {empresas.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.ativa ? '' : ' (inativa)'}</option>)}
      </select>
      <select aria-label="Equipe" className={sel} value={eq} disabled={!emp} onChange={(e) => { setEq(e.target.value); if (!e.target.value && papel === 'gestor_equipe') setPapel('membro'); }}>
        <option value="">Sem equipe</option>
        {doEmp.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
      </select>
      <select aria-label="Papel" className={sel} value={papel} disabled={!emp} onChange={(e) => setPapel(e.target.value)}>
        <option value="membro">Membro (vê os seus)</option>
        <option value="gestor_equipe" disabled={!eq}>Gestor da equipe (vê a equipe)</option>
        <option value="gestor_empresa">Gestor da imobiliária (vê tudo dela)</option>
      </select>
      {mudou && <Button size="sm" className="h-8" onClick={salvar} disabled={salvando}>{salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Salvar'}</Button>}
      {!l.empresa_id && l.codigo_empresa_cadastro && <span className="text-xs text-amber-700">Informou o código {l.codigo_empresa_cadastro} no cadastro</span>}
    </div>
  );
}


async function apiUsuarios(corpo: Record<string, unknown>) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch('/api/viabilidade/usuarios', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ ...corpo, origem: window.location.origin }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Erro ${r.status}`);
  return j as { id?: string; link: string };
}

/** Mostra o link para a pessoa criar a senha, com copiar e enviar pelo WhatsApp. */
function LinkAcesso({ nome, telefone, link, onFechar }: { nome: string; telefone?: string; link: string; onFechar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const msg = `Olá, ${nome.split(' ')[0]}! Seu acesso ao Ajuda Imob Viabilidades está pronto. Abra este link para criar sua senha: ${link}\n\nDepois é só entrar em ${window.location.origin}/login com o seu e-mail.`;
  const fone = (telefone || '').replace(/\D/g, '');
  return (
    <div className="rounded-lg border border-green-200 bg-green-50 p-3 space-y-2 text-sm">
      <p className="font-medium text-green-900 flex items-center gap-2"><KeyRound className="w-4 h-4" />Link para {nome} criar a senha</p>
      <p className="text-xs text-green-800">Envie para a pessoa. O link vale por tempo limitado e só pode ser usado uma vez; se expirar, gere outro em "Link de acesso".</p>
      <div className="flex flex-wrap gap-2">
        <Input readOnly value={link} className="h-8 flex-1 min-w-[240px] bg-white font-mono text-xs" onFocus={(e) => e.target.select()} />
        <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => { navigator.clipboard.writeText(msg); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}><Copy className="w-3.5 h-3.5" />{copiado ? 'Copiado!' : 'Copiar mensagem'}</Button>
        <a className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-green-600 text-white text-sm hover:bg-green-700" target="_blank" rel="noreferrer" href={`https://wa.me/${fone.length >= 10 ? (fone.length <= 11 ? '55' + fone : fone) : ''}?text=${encodeURIComponent(msg)}`}><MessageCircle className="w-3.5 h-3.5" />WhatsApp</a>
        <Button size="sm" variant="ghost" className="h-8" onClick={onFechar}>Fechar</Button>
      </div>
    </div>
  );
}

function NovoUsuario({ empresas, equipes, onCriado }: { empresas: Empresa[]; equipes: Equipe[]; onCriado: () => void }) {
  const vazio = { nome: '', email: '', telefone: '', tipo: 'comum', profissao: 'arquiteto', registro: '', empresa_id: '', equipe_id: '', papel: 'membro', isento: false, creditos_estudos: '0', creditos_avaliacoes: '0' };
  const [f, setF] = useState(vazio);
  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [pronto, setPronto] = useState<{ nome: string; telefone: string; link: string } | null>(null);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const doEmp = equipes.filter((q) => q.empresa_id === f.empresa_id);
  const salvar = async () => {
    setErro(''); setSalvando(true);
    try {
      const r = await apiUsuarios({ ...f, empresa_id: f.empresa_id || null, equipe_id: f.equipe_id || null });
      setPronto({ nome: f.nome, telefone: f.telefone, link: r.link }); setF(vazio); setAberto(false); onCriado();
    } catch (e: any) { setErro(e.message); }
    setSalvando(false);
  };
  return (
    <div className="space-y-3">
      {pronto && <LinkAcesso {...pronto} onFechar={() => setPronto(null)} />}
      {!aberto ? <Button className="gap-2" onClick={() => setAberto(true)}><UserPlus className="w-4 h-4" />Cadastrar novo usuário</Button> : (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><UserPlus className="w-5 h-5 text-purple-600" />Novo usuário</CardTitle>
            <CardDescription>A conta já nasce aprovada. Você recebe um link para enviar à pessoa, que cria a própria senha.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid md:grid-cols-3 gap-3">
              <Input placeholder="Nome completo" value={f.nome} onChange={(e) => set('nome', e.target.value)} />
              <Input type="email" placeholder="E-mail" value={f.email} onChange={(e) => set('email', e.target.value)} />
              <Input placeholder="WhatsApp (opcional)" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-600">Acesso:</span>
              <select aria-label="Tipo de acesso" className={sel} value={f.tipo} onChange={(e) => set('tipo', e.target.value)}>
                <option value="comum">Comum (corretor / imobiliária)</option><option value="profissional">Profissional (arquiteto / engenheiro)</option>
              </select>
              {f.tipo === 'profissional' && <>
                <select aria-label="Profissão" className={sel} value={f.profissao} onChange={(e) => set('profissao', e.target.value)}><option value="arquiteto">Arquiteto (CAU)</option><option value="engenheiro">Engenheiro (CREA)</option></select>
                <Input className="h-8 w-40" placeholder="Nº do registro" value={f.registro} onChange={(e) => set('registro', e.target.value)} />
              </>}
              <label className="flex items-center gap-2 ml-auto"><Switch checked={f.isento} onCheckedChange={(v) => set('isento', v)} />Não paga</label>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {f.isento ? <span className="text-xs text-green-700">Não paga: estudos e avaliações liberados, sem limite de créditos.</span> : <>
                <span className="text-gray-600">Créditos iniciais:</span>
                <Input type="number" min={0} className="h-8 w-20" value={f.creditos_estudos} onChange={(e) => set('creditos_estudos', e.target.value)} /><span className="text-gray-600">viabilidade(s)</span>
                <Input type="number" min={0} className="h-8 w-20 ml-2" value={f.creditos_avaliacoes} onChange={(e) => set('creditos_avaliacoes', e.target.value)} /><span className="text-gray-600">avaliação(ões)</span>
                <span className="text-xs text-gray-500">Quando acabarem, a pessoa é avisada para falar com você (ou paga via PIX, quando a cobrança estiver ligada).</span>
              </>}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Building2 className="w-4 h-4 text-gray-400" />
              <select aria-label="Imobiliária" className={sel} value={f.empresa_id} onChange={(e) => { set('empresa_id', e.target.value); set('equipe_id', ''); if (!e.target.value) set('papel', 'membro'); }}>
                <option value="">Sem imobiliária</option>{empresas.filter((x) => x.ativa).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
              <select aria-label="Equipe" className={sel} value={f.equipe_id} disabled={!f.empresa_id} onChange={(e) => { set('equipe_id', e.target.value); if (!e.target.value && f.papel === 'gestor_equipe') set('papel', 'membro'); }}>
                <option value="">Sem equipe</option>{doEmp.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
              <select aria-label="Papel" className={sel} value={f.papel} disabled={!f.empresa_id} onChange={(e) => set('papel', e.target.value)}>
                <option value="membro">Membro (vê os seus)</option>
                <option value="gestor_equipe" disabled={!f.equipe_id}>Gestor da equipe (vê a equipe)</option>
                <option value="gestor_empresa">Gestor da imobiliária (vê tudo dela)</option>
              </select>
              <span className="text-xs text-gray-500">A imobiliária ou equipe ainda não existe? Crie na aba "Imobiliárias e equipes".</span>
            </div>
            {erro && <p className="text-sm text-red-700">{erro}</p>}
            <div className="flex gap-2">
              <Button className="gap-2" disabled={salvando || !f.nome.trim() || !f.email.trim()} onClick={salvar}>{salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}Cadastrar e gerar link</Button>
              <Button variant="ghost" onClick={() => { setAberto(false); setErro(''); }}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BotaoLink({ l }: { l: Linha }) {
  const [link, setLink] = useState(''); const [gerando, setGerando] = useState(false);
  const gerar = async () => { setGerando(true); try { setLink((await apiUsuarios({ acao: 'link', email: l.email })).link); } catch (e: any) { alert(e.message); } setGerando(false); };
  return link ? <div className="basis-full"><LinkAcesso nome={l.nome || l.email} telefone={l.telefone} link={link} onFechar={() => setLink('')} /></div>
    : <Button size="sm" variant="ghost" className="h-7 gap-1 text-gray-600" onClick={gerar} disabled={gerando}>{gerando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}Link de acesso</Button>;
}

function AbaEmpresas({ empresas, equipes, linhas, recarregar }: { empresas: Empresa[]; equipes: Equipe[]; linhas: Linha[]; recarregar: () => void }) {
  const [nova, setNova] = useState('');
  const [novaEquipe, setNovaEquipe] = useState<Record<string, string>>({});
  const [copiado, setCopiado] = useState('');
  const rpc = async (fn: string, args: Record<string, unknown>) => { const { error } = await supabase.rpc(fn, args); if (error) alert(error.message); else recarregar(); };
  const link = (c: string) => `${window.location.origin}/cadastro?empresa=${c}`;
  const copiar = (c: string) => { navigator.clipboard.writeText(link(c)); setCopiado(c); setTimeout(() => setCopiado(''), 2000); };
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-2">
          <Input className="max-w-sm" placeholder="Nome da imobiliária (ex.: SC Imóveis)" value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && nova.trim()) { rpc('admin_salvar_empresa', { empresa: null, nome_empresa: nova, ativa_empresa: true }); setNova(''); } }} />
          <Button className="gap-2" disabled={!nova.trim()} onClick={() => { rpc('admin_salvar_empresa', { empresa: null, nome_empresa: nova, ativa_empresa: true }); setNova(''); }}><Plus className="w-4 h-4" />Cadastrar imobiliária</Button>
          <p className="text-xs text-gray-500 basis-full">Cada imobiliária ganha um link de convite: quem se cadastra por ele já entra ligado a ela (e continua passando pela sua aprovação). Depois crie as equipes dentro de cada imobiliária.</p>
        </CardContent>
      </Card>
      {!empresas.length && <p className="text-sm text-gray-500">Nenhuma imobiliária cadastrada ainda.</p>}
      <div className="grid lg:grid-cols-2 gap-4">
        {empresas.map((emp) => {
          const pessoas = linhas.filter((l) => l.empresa_id === emp.id);
          const gestores = pessoas.filter((l) => l.papel === 'gestor_empresa');
          return (
            <Card key={emp.id} className={emp.ativa ? '' : 'opacity-60'}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2"><Building2 className="w-5 h-5 text-purple-600" />{emp.nome}</CardTitle>
                    <CardDescription>{pessoas.length} pessoa(s){gestores.length ? ` · gestor: ${gestores.map((g) => g.nome || g.email).join(', ')}` : ' · sem gestor'}</CardDescription>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-gray-500"><Switch checked={emp.ativa} onCheckedChange={(v) => rpc('admin_salvar_empresa', { empresa: emp.id, nome_empresa: emp.nome, ativa_empresa: v })} />Ativa</label>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg bg-purple-50 p-3 flex flex-wrap items-center gap-2 text-sm">
                  <Link2 className="w-4 h-4 text-purple-600" />Código de convite <b className="font-mono tracking-widest">{emp.codigo_convite}</b>
                  <Button size="sm" variant="outline" className="h-7 gap-1 ml-auto" onClick={() => copiar(emp.codigo_convite)}><Copy className="w-3.5 h-3.5" />{copiado === emp.codigo_convite ? 'Link copiado!' : 'Copiar link'}</Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => { if (window.confirm('Gerar um código novo? O link antigo deixa de funcionar.')) rpc('admin_novo_codigo_empresa', { empresa: emp.id }); }}>Novo código</Button>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Equipes</p>
                  {equipes.filter((q) => q.empresa_id === emp.id).map((q) => {
                    const membros = pessoas.filter((l) => l.equipe_id === q.id);
                    const gq = membros.filter((l) => l.papel === 'gestor_equipe');
                    return (
                      <div key={q.id} className="flex items-center gap-2 text-sm border rounded-lg px-3 py-2">
                        <Users className="w-4 h-4 text-gray-400" />
                        <span className="font-medium">{q.nome}</span>
                        <span className="text-gray-500 text-xs">{membros.length} pessoa(s){gq.length ? ` · gestor: ${gq.map((g) => g.nome || g.email).join(', ')}` : ''}</span>
                        <button className="ml-auto text-gray-400 hover:text-red-600" aria-label={`Excluir a equipe ${q.nome}`} onClick={() => { if (window.confirm(`Excluir a equipe ${q.nome}? As pessoas continuam na empresa, sem equipe.`)) rpc('admin_excluir_equipe', { equipe: q.id }); }}><Trash2 className="w-4 h-4" /></button>
                      </div>
                    );
                  })}
                  <div className="flex gap-2">
                    <Input className="h-8" placeholder="Nova equipe (ex.: Equipe Centro)" value={novaEquipe[emp.id] || ''} onChange={(e) => setNovaEquipe({ ...novaEquipe, [emp.id]: e.target.value })} />
                    <Button size="sm" variant="outline" className="h-8 gap-1" disabled={!novaEquipe[emp.id]?.trim()} onClick={() => { rpc('admin_salvar_equipe', { equipe: null, empresa: emp.id, nome_equipe: novaEquipe[emp.id] }); setNovaEquipe({ ...novaEquipe, [emp.id]: '' }); }}><Plus className="w-4 h-4" />Adicionar</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function Usuarios() {
  const { acesso } = useAcesso();
  const [aba, setAba] = useState<'pessoas' | 'empresas'>('pessoas');
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [equipes, setEquipes] = useState<Equipe[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<'pendente' | 'todos'>('pendente');
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [pixAtivo, setPixAtivo] = useState<boolean | null>(null);
  const [autoAprovar, setAutoAprovar] = useState<boolean | null>(null);
  const [dominios, setDominios] = useState('');
  const [dominiosSalvos, setDominiosSalvos] = useState('');

  const carregar = async () => {
    setCarregando(true); setErro('');
    const [{ data: d, error }, { data: emps }, { data: eqs }, { data: cfg }] = await Promise.all([
      supabase.rpc('admin_listar_usuarios'),
      supabase.from('empresas').select('id, nome, codigo_convite, ativa').order('nome'),
      supabase.from('equipes').select('id, empresa_id, nome').order('nome'),
      supabase.from('configuracoes').select('valor').eq('chave', 'cobranca_pix_ativa').maybeSingle(),
    ]);
    const { data: cfgs } = await supabase.from('configuracoes').select('chave, valor').in('chave', ['aprovacao_automatica', 'dominios_isentos']);
    const mapa = Object.fromEntries(((cfgs as { chave: string; valor: unknown }[]) || []).map((c) => [c.chave, c.valor]));
    setAutoAprovar(mapa.aprovacao_automatica === undefined ? null : mapa.aprovacao_automatica === true || mapa.aprovacao_automatica === 'true');
    const doms = Array.isArray(mapa.dominios_isentos) ? (mapa.dominios_isentos as string[]).join(', ') : '';
    setDominios(doms); setDominiosSalvos(doms);
    if (error) setErro(error.message); else setLinhas(d as Linha[]);
    setEmpresas((emps as Empresa[]) || []); setEquipes((eqs as Equipe[]) || []);
    setPixAtivo(cfg ? cfg.valor === true || cfg.valor === 'true' : null);
    setCarregando(false);
  };
  useEffect(() => { carregar(); }, []);

  const definir = async (l: Linha, status: string, tipo: string) => {
    let motivo: string | null = null;
    if (status === 'recusado' || status === 'suspenso') { motivo = window.prompt(`Motivo (aparece para ${l.nome || l.email}):`, ''); if (motivo === null) return; }
    setOcupado(l.id);
    const { error } = await supabase.rpc('admin_definir_acesso', { alvo: l.id, novo_status: status, novo_tipo: tipo, registro: null, motivo });
    setOcupado(null);
    if (error) return alert(error.message);
    carregar();
  };

  const salvarConfig = async (chave: string, valor: unknown) => {
    const { error } = await supabase.from('configuracoes').upsert({ chave, valor, atualizado_em: new Date().toISOString() });
    if (error) alert(error.message);
    return !error;
  };
  const isentar = async (l: Linha, v: boolean) => { const { error } = await supabase.rpc('admin_definir_isencao', { alvo: l.id, isento: v }); if (error) alert(error.message); else carregar(); };
  const darCreditos = async (l: Linha, tipo: 'estudo' | 'avaliacao') => {
    const atual = (tipo === 'avaliacao' ? l.creditos_avaliacoes : l.creditos_estudos) || 0;
    const nome = tipo === 'avaliacao' ? 'avaliação' : 'viabilidade';
    const q = window.prompt(`Com quantos créditos de ${nome} ${l.nome || l.email} deve ficar?\nSaldo atual: ${atual}. Digite o novo saldo (ex.: 5 deixa com 5; 0 zera).`, String(atual));
    if (q === null || q.trim() === '') return;
    const novo = Math.trunc(Number(q.replace(',', '.')));
    if (!Number.isFinite(novo) || novo < 0) return alert('Digite um número inteiro igual ou maior que zero.');
    if (novo === atual) return;
    const { error } = await supabase.rpc('admin_ajustar_creditos', { alvo: l.id, quantidade: novo - atual, tipo });
    if (error) alert(error.message); else carregar();
  };

  const alternarPix = async (v: boolean) => {
    if (v && !window.confirm('Ligar a cobrança via PIX? Quem paga e ficar sem créditos poderá comprar pelo PIX (e ganha 1 estudo e 1 avaliação de teste). Quem está como "Não paga" e os domínios isentos continuam sem pagar.')) return;
    const { error } = await supabase.from('configuracoes').update({ valor: v, atualizado_em: new Date().toISOString() }).eq('chave', 'cobranca_pix_ativa');
    if (error) return alert(error.message);
    setPixAtivo(v);
  };

  const lista = useMemo(() => linhas.filter((l) => (filtro === 'todos' || l.status_acesso === 'pendente')
    && (!filtroEmpresa || (filtroEmpresa === '-' ? !l.empresa_id : l.empresa_id === filtroEmpresa))
    && (!busca || `${l.nome} ${l.email} ${l.registro_profissional} ${l.empresa_nome} ${l.equipe_nome}`.toLowerCase().includes(busca.toLowerCase()))), [linhas, filtro, filtroEmpresa, busca]);
  const nPend = linhas.filter((l) => l.status_acesso === 'pendente').length;

  if (acesso && !acesso.is_admin) return <p className="text-gray-600">Esta área é só para o administrador master.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Usuários, imobiliárias e equipes</h1>
          <p className="text-gray-500 mt-1">Aprove cadastros, escolha o tipo de acesso e organize as pessoas. Cada um vê os próprios estudos; gestores veem os da equipe ou da empresa; você vê todos.</p>
        </div>
        <div className="flex items-center gap-2">
          {pixAtivo !== null && <label className="flex items-center gap-2 text-sm bg-white border rounded-lg px-3 py-2"><Switch checked={pixAtivo} onCheckedChange={alternarPix} />Cobrança via PIX {pixAtivo ? 'ligada' : 'desligada'}</label>}
          <Button variant="outline" className="gap-2" onClick={carregar}><RefreshCw className="w-4 h-4" />Atualizar</Button>
        </div>
      </div>

      {(autoAprovar !== null || dominiosSalvos) && (
        <Card>
          <CardContent className="p-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            {autoAprovar !== null && <label className="flex items-center gap-2"><Switch checked={autoAprovar} onCheckedChange={async (v) => { if (await salvarConfig('aprovacao_automatica', v)) setAutoAprovar(v); }} />Aprovar cadastros comuns na hora <span className="text-xs text-gray-500">(profissional continua esperando você)</span></label>}
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[320px]">
              <span className="whitespace-nowrap">Domínios que não pagam:</span>
              <Input className="h-8 flex-1 min-w-[220px]" value={dominios} onChange={(e) => setDominios(e.target.value)} placeholder="scimoveis.com.br, construtorasc.com.br" />
              {dominios !== dominiosSalvos && <Button size="sm" className="h-8" onClick={async () => { const lista = dominios.split(/[\s,;]+/).map((d) => d.trim().replace(/^@/, '').toLowerCase()).filter(Boolean); if (await salvarConfig('dominios_isentos', lista)) { setDominios(lista.join(', ')); setDominiosSalvos(lista.join(', ')); carregar(); } }}>Salvar</Button>}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="inline-flex rounded-lg border bg-white p-1">
        <button onClick={() => setAba('pessoas')} className={`px-4 py-1.5 rounded-md text-sm flex items-center gap-2 ${aba === 'pessoas' ? 'bg-gray-900 text-white' : 'text-gray-600'}`}><User className="w-4 h-4" />Pessoas{nPend ? <span className="bg-amber-400 text-gray-900 rounded-full text-xs px-1.5">{nPend}</span> : null}</button>
        <button onClick={() => setAba('empresas')} className={`px-4 py-1.5 rounded-md text-sm flex items-center gap-2 ${aba === 'empresas' ? 'bg-gray-900 text-white' : 'text-gray-600'}`}><Building2 className="w-4 h-4" />Imobiliárias e equipes ({empresas.length})</button>
      </div>

      {erro && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex gap-2"><ShieldAlert className="w-4 h-4 mt-0.5" />{/Apenas administradores/.test(erro) ? 'Sua conta não é administradora.' : /admin_listar_usuarios|function/.test(erro) ? 'Rode o script ACESSO_SUPABASE.sql no Supabase para ativar esta tela.' : erro}</div>}

      {carregando && !linhas.length && !empresas.length ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>
        : aba === 'empresas' ? <AbaEmpresas empresas={empresas} equipes={equipes} linhas={linhas} recarregar={carregar} />
        : (
          <>
            <NovoUsuario empresas={empresas} equipes={equipes} onCriado={() => { setFiltro('todos'); carregar(); }} />
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border bg-white p-1">
                <button onClick={() => setFiltro('pendente')} className={`px-3 py-1.5 rounded-md text-sm ${filtro === 'pendente' ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>Aguardando aprovação ({nPend})</button>
                <button onClick={() => setFiltro('todos')} className={`px-3 py-1.5 rounded-md text-sm ${filtro === 'todos' ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>Todos ({linhas.length})</button>
              </div>
              <select aria-label="Filtrar por empresa" className="h-9 rounded-md border bg-white px-3 text-sm" value={filtroEmpresa} onChange={(e) => setFiltroEmpresa(e.target.value)}>
                <option value="">Todas as imobiliárias</option><option value="-">Sem imobiliária</option>
                {empresas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
              <div className="relative flex-1 min-w-[220px] max-w-sm"><Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" /><Input className="pl-9" placeholder="Nome, e-mail, CAU/CREA, empresa" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
            </div>
            <div className="space-y-3">
              {!lista.length && <p className="text-gray-500 text-sm">{filtro === 'pendente' ? 'Nenhum cadastro aguardando aprovação.' : 'Nenhum usuário encontrado.'}</p>}
              {lista.map((l) => (
                <Card key={l.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${l.tipo_solicitado === 'profissional' ? 'bg-blue-100' : 'bg-purple-100'}`}>
                        {l.tipo_solicitado === 'profissional' ? <HardHat className="w-5 h-5 text-blue-700" /> : <User className="w-5 h-5 text-purple-700" />}
                      </div>
                      <div className="flex-1 min-w-[240px]">
                        <p className="font-semibold">{l.nome || '(sem nome)'} {l.is_admin && <Badge className="ml-1">master</Badge>}</p>
                        <p className="text-sm text-gray-600">{l.email}{l.telefone ? ` · ${l.telefone}` : ''}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Pediu: <b>{l.tipo_solicitado === 'profissional' ? `${l.profissao === 'engenheiro' ? 'Engenheiro' : 'Arquiteto'} (${l.registro_profissional || 'sem registro'})` : 'acesso comum'}</b>
                          {' · '}cadastro {data(l.criado_em)}{l.ultimo_login ? ` · último acesso ${data(l.ultimo_login)}` : ''}
                          {l.status_acesso === 'aprovado' && ` · acesso ${l.tipo_acesso === 'profissional' ? 'profissional' : 'comum'}`}
                          {l.empresa_nome ? ` · ${l.empresa_nome}${l.equipe_nome ? ` / ${l.equipe_nome}` : ''} (${PAPEIS[l.papel] || l.papel})` : ''}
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
                    </div>
                    <div className="border-t pt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <Vinculo l={l} empresas={empresas} equipes={equipes} onSalvo={carregar} />
                      <BotaoLink l={l} />
                      {pixAtivo !== null && (
                        <div className="flex flex-wrap items-center gap-3 text-sm ml-auto">
                          <label className="flex items-center gap-2"><Switch checked={!!l.isento_cobranca} onCheckedChange={(v) => isentar(l, v)} />Não paga</label>
                          {l.isento_efetivo && !l.isento_cobranca && <span className="text-xs text-green-700">isento ({l.is_admin ? 'master' : 'domínio que não paga'})</span>}
                          {l.isento_efetivo ? <span className="text-xs text-gray-500">sem limite de créditos</span> : <>
                            <span className={`text-xs ${l.creditos_estudos ? 'text-gray-700' : 'text-red-600'}`}><b>{l.creditos_estudos}</b> viabilidade(s)</span>
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-purple-700" onClick={() => darCreditos(l, 'estudo')}>Alterar</Button>
                            <span className={`text-xs ${l.creditos_avaliacoes ? 'text-gray-700' : 'text-red-600'}`}><b>{l.creditos_avaliacoes ?? 0}</b> avaliação(ões)</span>
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-purple-700" onClick={() => darCreditos(l, 'avaliacao')}>Alterar</Button>
                          </>}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
    </div>
  );
}
