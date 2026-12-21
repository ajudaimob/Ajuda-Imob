// Painel inicial de cada usuário: comum, profissional (arquiteto/engenheiro) e administrador.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { supabase } from '../../lib/supabase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { ArrowRight, BadgeDollarSign, Building2, ClipboardCheck, ExternalLink, FileText, HardHat, Landmark, Loader2, Map as MapIcon, PenLine, Plus, ShieldCheck, Users, Wallet } from 'lucide-react';
import { formatarReais, useAcesso } from '../acesso/acesso';
import * as svc from '../viabilidade/servico';

const m2 = (v?: number) => (v ? `${Math.round(v).toLocaleString('pt-BR')} m²` : '-');
const reais = (v?: number) => (v ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '-');
const dataCurta = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

interface PainelAdmin { pendentes: number; aprovados_comum: number; aprovados_profissional: number; usuarios_total: number; novos_7_dias: number; estudos_total: number; estudos_30_dias: number; receita_mes_centavos: number; cobrancas_pendentes: number }
interface EstudoAdmin { id: string; codigo: string; nome_estudo: string; endereco: string | null; created_at: string; resumo: svc.ResumoEstudo | null; usuario_nome: string | null; usuario_email: string; perfil: string }

const DOCUMENTOS = [
  { titulo: 'Matrícula atualizada', onde: 'Registro de Imóveis (certidão digital)', url: 'https://www.registrodeimoveis.org.br/servicos-interno/certidao-de-matricula' },
  { titulo: 'Consulta de viabilidade', onde: 'Portal de serviços da Prefeitura – consulta para fins de construção', url: 'https://servicos.floripa.sc.gov.br' },
  { titulo: 'Consulta ambiental', onde: 'Portal de serviços da Prefeitura – Floram', url: 'https://servicos.floripa.sc.gov.br' },
];

function Kpi({ rotulo, valor, icone, destaque }: { rotulo: string; valor: string; icone: React.ReactNode; destaque?: boolean }) {
  return (
    <Card className={destaque ? 'bg-gradient-to-br from-purple-600 to-blue-600 text-white border-0' : ''}>
      <CardContent className="p-5">
        <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${destaque ? 'text-purple-100' : 'text-gray-500'}`}>{icone}{rotulo}</div>
        <p className="text-2xl font-bold mt-2">{valor}</p>
      </CardContent>
    </Card>
  );
}

export function Dashboard() {
  const { acesso } = useAcesso();
  const [estudos, setEstudos] = useState<svc.LinhaResumo[] | null>(null);
  const [registro, setRegistro] = useState('');
  const [painel, setPainel] = useState<PainelAdmin | null>(null);
  const [ultimosTodos, setUltimosTodos] = useState<EstudoAdmin[]>([]);
  const [daEquipe, setDaEquipe] = useState<svc.LinhaVisivel[] | null>(null);

  useEffect(() => {
    svc.listarResumo(50).then(setEstudos).catch(() => setEstudos([]));
    svc.perfilUsuario().then((p) => setRegistro(p?.registro || '')).catch(() => {});
  }, []);
  const gestor = acesso?.papel === 'gestor_equipe' || acesso?.papel === 'gestor_empresa';
  useEffect(() => { if (gestor) svc.estudosVisiveis('equipe', 300).then(setDaEquipe).catch(() => setDaEquipe([])); }, [gestor]);
  useEffect(() => {
    if (!acesso?.is_admin) return;
    supabase.rpc('admin_painel').then(({ data }) => data && setPainel(data as PainelAdmin));
    supabase.rpc('admin_ultimos_estudos', { limite: 8 }).then(({ data }) => setUltimosTodos((data as EstudoAdmin[]) || []));
  }, [acesso?.is_admin]);

  const pro = acesso?.tipo_acesso === 'profissional';
  const primeiroNome = (acesso?.nome || '').split(' ')[0];
  const stats = useMemo(() => {
    const l = estudos || [];
    const agora = new Date();
    return {
      total: l.length,
      mes: l.filter((e) => { const d = new Date(e.created_at); return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear(); }).length,
      area: l.reduce((t, e) => t + (e.resumo?.area || 0), 0),
      outorga: l.reduce((t, e) => t + (e.resumo?.outorga || 0), 0),
      pareceres: l.filter((e) => e.resumo?.comParecerProfissional).length,
    };
  }, [estudos]);
  const semParecer = (estudos || []).filter((e) => !e.resumo?.comParecerProfissional).slice(0, 4);

  return (
    <div className="space-y-8">
      {/* saudação */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {acesso?.is_admin && <Badge className="bg-gray-900 gap-1"><ShieldCheck className="w-3 h-3" />Master</Badge>}
            <Badge variant="secondary" className="gap-1">{pro ? <><HardHat className="w-3 h-3" />Profissional{registro ? ` · ${registro}` : ''}</> : 'Acesso comum'}</Badge>
            {acesso?.empresa_nome && <Badge variant="outline" className="gap-1"><Building2 className="w-3 h-3" />{acesso.empresa_nome}{acesso.equipe_nome ? ` · ${acesso.equipe_nome}` : ''}{acesso.papel === 'gestor_empresa' ? ' · gestor da empresa' : acesso.papel === 'gestor_equipe' ? ' · gestor da equipe' : ''}</Badge>}
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Olá{primeiroNome ? `, ${primeiroNome}` : ''}!</h1>
          <p className="text-gray-500 mt-1">{pro ? 'Faça estudos, ajuste as premissas e assine o parecer técnico.' : 'Descubra o que dá para construir em qualquer terreno de Florianópolis.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/dashboard/mapa-viabilidade"><Button variant="outline" className="gap-2"><MapIcon className="w-4 h-4" />Escolher no mapa</Button></Link>
          <Link to="/dashboard/mapa-viabilidade?para=avaliacao"><Button variant="outline" className="gap-2"><BadgeDollarSign className="w-4 h-4" />Nova avaliação</Button></Link>
          <Link to="/dashboard/nova-viabilidade"><Button className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600"><Plus className="w-4 h-4" />Novo estudo</Button></Link>
        </div>
      </div>

      {/* administração */}
      {acesso?.is_admin && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Visão do sistema</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link to="/dashboard/usuarios">
              <Card className={`h-full transition hover:shadow-md ${painel?.pendentes ? 'border-amber-300 bg-amber-50' : ''}`}>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500"><ClipboardCheck className="w-4 h-4" />Cadastros para aprovar</div>
                  <p className="text-2xl font-bold mt-2">{painel ? painel.pendentes : '–'}</p>
                  <p className="text-xs text-purple-700 mt-1 flex items-center gap-1">Abrir Usuários <ArrowRight className="w-3 h-3" /></p>
                </CardContent>
              </Card>
            </Link>
            <Kpi rotulo="Usuários aprovados" icone={<Users className="w-4 h-4" />} valor={painel ? `${painel.aprovados_comum + painel.aprovados_profissional}` : '–'} />
            <Kpi rotulo="Estudos no sistema" icone={<Landmark className="w-4 h-4" />} valor={painel ? `${painel.estudos_total}` : '–'} />
            <Kpi rotulo={acesso.cobranca_pix_ativa ? 'Receita PIX no mês' : 'Cobrança PIX'} icone={<Wallet className="w-4 h-4" />} valor={acesso.cobranca_pix_ativa ? formatarReais(painel?.receita_mes_centavos || 0) : 'Desligada'} />
          </div>
          {painel && <p className="text-xs text-gray-500">{painel.aprovados_comum} acesso comum · {painel.aprovados_profissional} profissionais · {painel.novos_7_dias} cadastros nos últimos 7 dias · {painel.estudos_30_dias} estudos nos últimos 30 dias</p>}
          {ultimosTodos.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Últimos estudos de todos os usuários</CardTitle></CardHeader>
              <CardContent className="divide-y">
                {ultimosTodos.map((e) => (
                  <div key={e.id} className="py-2.5 flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono text-xs text-gray-500 w-32">{e.codigo}</span>
                    <span className="flex-1 min-w-[200px] font-medium truncate">{e.nome_estudo}</span>
                    <span className="text-gray-500 w-56 truncate">{e.usuario_nome || e.usuario_email}{e.perfil === 'profissional' ? ' · pro' : ''}</span>
                    <span className="text-gray-500 w-28">{e.resumo?.zona || ''}</span>
                    <span className="text-gray-400 w-16 text-right">{dataCurta(e.created_at)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </section>
      )}


      {/* gestor de equipe ou empresa */}
      {gestor && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{acesso?.papel === 'gestor_empresa' ? `Quem você gerencia · ${acesso.empresa_nome || 'empresa'}` : `Quem você gerencia · ${acesso?.equipe_nome || 'equipe'}`}</h2>
            <Link to="/dashboard/viabilidades" className="text-sm text-purple-700 hover:underline">Ver todos</Link>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Kpi rotulo="Estudos da equipe" icone={<Users className="w-4 h-4" />} valor={daEquipe ? `${daEquipe.length}` : '–'} />
            <Kpi rotulo="Pessoas que fizeram estudos" icone={<Users className="w-4 h-4" />} valor={daEquipe ? `${new Set(daEquipe.map((e) => e.user_id)).size}` : '–'} />
            <Kpi rotulo="Terreno estudado" icone={<Building2 className="w-4 h-4" />} valor={daEquipe ? m2(daEquipe.reduce((t, e) => t + (e.resumo?.area || 0), 0)) : '–'} />
          </div>
          {!!daEquipe?.length && (
            <Card>
              <CardContent className="divide-y p-0">
                {daEquipe.slice(0, 8).map((e) => (
                  <Link key={e.id} to={`/dashboard/viabilidade/${e.id}`} className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-sm hover:bg-purple-50/50">
                    <span className="font-mono text-xs text-gray-500 w-32">{e.codigo}</span>
                    <span className="flex-1 min-w-[200px] font-medium truncate">{e.nome_estudo}</span>
                    <span className="text-gray-600 w-48 truncate">{e.autor_nome || e.autor_email}</span>
                    <span className="text-gray-500 w-32 truncate">{e.equipe_nome || ''}</span>
                    <span className="text-gray-400 w-16 text-right">{dataCurta(e.created_at)}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
          {daEquipe && !daEquipe.length && <p className="text-sm text-gray-500">Ninguém da {acesso?.papel === 'gestor_empresa' ? 'empresa' : 'equipe'} fez estudos ainda.</p>}
        </section>
      )}

      {/* números do usuário */}
      <section className="space-y-4">
        {(acesso?.is_admin || gestor) && <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Meus estudos</h2>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi destaque rotulo="Estudos feitos" icone={<FileText className="w-4 h-4" />} valor={estudos ? `${stats.total}` : '–'} />
          <Kpi rotulo="Neste mês" icone={<Plus className="w-4 h-4" />} valor={estudos ? `${stats.mes}` : '–'} />
          <Kpi rotulo="Terreno estudado" icone={<Building2 className="w-4 h-4" />} valor={estudos ? m2(stats.area) : '–'} />
          {pro
            ? <Kpi rotulo="Pareceres assinados" icone={<PenLine className="w-4 h-4" />} valor={estudos ? `${stats.pareceres}` : '–'} />
            : <Kpi rotulo="Outorga estimada (soma)" icone={<Landmark className="w-4 h-4" />} valor={estudos ? reais(stats.outorga) : '–'} />}
        </div>
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* estudos recentes */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Estudos recentes</h2>
            {!!estudos?.length && <Link to="/dashboard/viabilidades" className="text-sm text-purple-700 hover:underline">Ver todos</Link>}
          </div>
          {!estudos ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>
            : !estudos.length ? (
              <Card className="border-dashed">
                <CardContent className="p-8">
                  <p className="font-semibold text-lg">Faça o seu primeiro estudo</p>
                  <ol className="mt-4 space-y-3 text-sm text-gray-600">
                    <li className="flex gap-3"><span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center shrink-0">1</span>Escolha o terreno no mapa (ou vários lotes vizinhos).</li>
                    <li className="flex gap-3"><span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center shrink-0">2</span>Envie a matrícula, a consulta de viabilidade e a consulta ambiental.</li>
                    <li className="flex gap-3"><span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center shrink-0">3</span>Receba o estudo com o que pode ser construído, volumetria, outorga e PDF.</li>
                  </ol>
                  <div className="flex flex-wrap gap-2 mt-6">
                    <Link to="/dashboard/mapa-viabilidade"><Button className="gap-2"><MapIcon className="w-4 h-4" />Abrir o mapa</Button></Link>
                    <Link to="/dashboard/nova-viabilidade"><Button variant="outline">Ver estudo de exemplo</Button></Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {estudos.slice(0, 6).map((e) => (
                  <Link key={e.id} to={`/dashboard/viabilidade/${e.id}`}>
                    <Card className="h-full transition hover:shadow-md hover:border-purple-300">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs text-gray-500"><span className="font-mono">{e.codigo}</span><span>{dataCurta(e.created_at)}</span></div>
                        <p className="font-semibold leading-snug line-clamp-2">{e.nome_estudo}</p>
                        <p className="text-xs text-gray-500 truncate">{[e.resumo?.bairro, e.resumo?.zona, e.resumo?.area ? m2(e.resumo.area) : '', (e.resumo?.lotes || 1) > 1 ? `${e.resumo?.lotes} lotes` : ''].filter(Boolean).join(' · ')}</p>
                        {e.resumo?.cenario && (
                          <div className="rounded-lg bg-gray-50 p-2.5 text-xs space-y-0.5">
                            <p className="font-medium text-gray-800">{e.resumo.cenario}</p>
                            <p className="text-gray-500">{m2(e.resumo.areaConstruida)} construídos · outorga {reais(e.resumo.outorga)}{e.resumo.vgv ? ` · VGV ${reais(e.resumo.vgv)}` : ''}</p>
                          </div>
                        )}
                        {pro && <p className={`text-xs ${e.resumo?.comParecerProfissional ? 'text-green-700' : 'text-amber-700'}`}>{e.resumo?.comParecerProfissional ? 'Parecer profissional incluído' : 'Sem parecer profissional'}</p>}
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
        </div>

        {/* coluna lateral */}
        <div className="space-y-4">
          {pro && semParecer.length > 0 && (
            <Card className="border-blue-200">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><PenLine className="w-4 h-4 text-blue-600" />Aguardando o seu parecer</CardTitle><CardDescription>Abra o estudo e use a aba "Ajustes do profissional".</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {semParecer.map((e) => (
                  <Link key={e.id} to={`/dashboard/viabilidade/${e.id}`} className="block text-sm rounded-lg px-2 py-1.5 hover:bg-blue-50">
                    <span className="font-medium">{e.nome_estudo}</span><span className="text-gray-400"> · {e.codigo}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Wallet className="w-4 h-4 text-purple-600" />Seu acesso</CardTitle></CardHeader>
            <CardContent className="text-sm text-gray-600 space-y-2">
              <p>{pro ? 'Profissional: ajusta premissas, dá palpites e assina o parecer.' : 'Comum: estudo automático a partir dos documentos.'}</p>
              {!acesso || acesso.legado || acesso.isento || acesso.is_admin
                ? <p>Sua conta não usa créditos: estudos e avaliações liberados.</p>
                : <div className="rounded-lg bg-purple-50 p-3">
                    <div className="flex gap-6">
                      <p className="text-2xl font-bold text-gray-900">{acesso.creditos_estudos} <span className="text-sm font-normal text-gray-600">viabilidade(s)</span></p>
                      <p className="text-2xl font-bold text-gray-900">{acesso.creditos_avaliacoes ?? 0} <span className="text-sm font-normal text-gray-600">avaliação(ões)</span></p>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{acesso.teste_disponivel ? 'O seu primeiro estudo é um teste grátis.' : acesso.creditos_estudos || acesso.creditos_avaliacoes ? 'Cada estudo ou avaliação novo usa 1 crédito do seu tipo.' : acesso.cobranca_pix_ativa ? 'Compre créditos para continuar.' : 'Seus créditos acabaram. Fale com o administrador do sistema para continuar.'}</p>
                  </div>}
              {svc.lerEstudoTeste() && <Link to="/dashboard/viabilidade/teste" className="block text-amber-700 hover:underline text-sm font-medium">Você tem um estudo teste para liberar</Link>}
              <Link to="/dashboard/meu-plano" className="text-purple-700 hover:underline text-sm">{acesso?.cobranca_pix_ativa && !acesso.isento && !acesso.is_admin ? 'Comprar créditos (viabilidade R$ 150 · avaliação R$ 100 · pacotes com desconto)' : 'Ver meu plano'}</Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileText className="w-4 h-4 text-purple-600" />Documentos para um estudo</CardTitle><CardDescription>Os três são obrigatórios e devem ser do mesmo imóvel.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {DOCUMENTOS.map((d) => (
                <a key={d.titulo} href={d.url} target="_blank" rel="noreferrer" className="block rounded-lg border p-3 hover:border-purple-300 hover:bg-purple-50 transition">
                  <p className="text-sm font-medium flex items-center gap-1">{d.titulo}<ExternalLink className="w-3 h-3 text-gray-400" /></p>
                  <p className="text-xs text-gray-500">{d.onde}</p>
                </a>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 text-sm text-gray-600 space-y-2">
              <p className="font-medium text-gray-900 flex items-center gap-2"><PenLine className="w-4 h-4 text-purple-600" />Sua marca nos estudos</p>
              <p>Coloque sua logomarca e sua assinatura: elas saem na capa e no fim de cada estudo e orçamento em PDF.</p>
              <Link to="/dashboard/minha-marca" className="text-purple-700 hover:underline">Personalizar meus estudos</Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
