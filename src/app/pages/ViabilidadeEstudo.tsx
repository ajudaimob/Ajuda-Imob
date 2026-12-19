import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAcesso, recarregarAcesso } from '../acesso/acesso';
import { Lock, Unlock } from 'lucide-react';
import { Calculator } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Switch } from '../components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { AlertTriangle, Box, Download, Loader2, MapPin, RefreshCw, Save, Sparkles, Trash2 } from 'lucide-react';
import { opcoesDe, processarEstudo } from '../viabilidade/estudo';
import { VERSAO_REGRAS } from '../viabilidade/motor';
import { desenhoCorte, desenhoImplantacao } from '../viabilidade/desenhos';
import { parecerAutomatico, SECOES_PARECER } from '../viabilidade/parecer';
import { CORES_USO, montarVisualizador } from '../viabilidade/volumetria';
import { prepararFoto } from '../viabilidade/satelite';
import * as svc from '../viabilidade/servico';
import { SeletorTipos } from '../viabilidade/SeletorTipos';
import type { EstudoViabilidade, PremissasEstudo } from '../viabilidade/tipos';

const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 2) => (n ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
const pct = (n?: number) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const COR_ADEQ: Record<string, string> = { adequado: 'bg-green-100 text-green-800', condicionado: 'bg-amber-100 text-amber-800', verificar: 'bg-blue-100 text-blue-800', inadequado: 'bg-red-100 text-red-700' };
const NOME_ADEQ: Record<string, string> = { adequado: 'Adequado', condicionado: 'Condicionado', verificar: 'Verificar', inadequado: 'Não viável' };

const CAMPOS_PREMISSAS: { k: keyof PremissasEstudo; rotulo: string; passo?: number; pct?: boolean }[] = [
  { k: 'areaUnidade', rotulo: 'Área privativa da unidade (m²)' }, { k: 'eficienciaPrivativa', rotulo: 'Eficiência privativa', pct: true },
  { k: 'vagasPorUnidade', rotulo: 'Vagas por unidade', passo: 0.5 }, { k: 'cub', rotulo: 'CUB/SC (R$/m²)' }, { k: 'fatorPadrao', rotulo: 'Fator de padrão (1 = normal)', passo: 0.05 },
  { k: 'peDireito', rotulo: 'Piso a piso (m)', passo: 0.05 }, { k: 'valorTerreno', rotulo: 'Valor do terreno (R$) – vazio = permuta' },
  { k: 'permutaPercentual', rotulo: 'Permuta (% do VGV)', pct: true }, { k: 'ieOutorga', rotulo: 'IE da outorga (0 a 1)', passo: 0.05 },
  { k: 'usarSustentabilidade', rotulo: 'Acréscimo de TO por sustentabilidade', pct: true }, { k: 'areaTerrenoManual', rotulo: 'Área do terreno ajustada (m²)' },
  { k: 'pavimentosManual', rotulo: 'Pavimentos no cenário com incentivos' }, { k: 'margemAlvo', rotulo: 'Margem-alvo', pct: true },
];

export function ViabilidadeEstudo() {
  const { id } = useParams();
  const [estudo, setEstudo] = useState<EstudoViabilidade | null>(null);
  const [erro, setErro] = useState('');
  const [sel, setSel] = useState<string>('');
  const [avisoRegras, setAvisoRegras] = useState(false);
  const navegar = useNavigate();
  const { acesso: acessoMaster } = useAcesso();
  const [gerando, setGerando] = useState(false);
  const [ocupado, setOcupado] = useState('');
  const [modoPro, setModoPro] = useState(false);
  const [podePro, setPodePro] = useState(false);
  const [estilo3d, setEstilo3d] = useState<'estrutural' | 'fachada'>('estrutural');
  const ref3d = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try {
        let e: EstudoViabilidade | null;
        if (id === 'exemplo') { e = JSON.parse(sessionStorage.getItem('viabilidade-exemplo') || 'null'); setPodePro(true); }
        else if (id === 'teste') { e = svc.lerEstudoTeste(); if (!e) throw new Error('Nenhum estudo teste neste navegador. Faça um novo estudo.'); }
        else { e = await svc.obter(id!); const p = await svc.perfilUsuario(); setPodePro(p?.tipoAcesso === 'profissional'); setModoPro(p?.tipoAcesso === 'profissional'); }
        if (!e) throw new Error('Estudo não encontrado.');
        // estudo feito com regras antigas: recalcula com as atuais e, se for meu, salva
        if (e.resultado && (e.resultado.versaoRegras ?? 1) < VERSAO_REGRAS) {
          e = processarEstudo(e, true);
          setAvisoRegras(true);
          if (id !== 'exemplo' && id !== 'teste' && !(e as any).somenteLeitura) svc.atualizar(e).catch(() => undefined);
        }
        setEstudo(e); setSel(e.resultado?.recomendado || '');
      } catch (er: any) { setErro(er.message); }
    })();
  }, [id]);

  const r = estudo?.resultado;
  const op = estudo ? opcoesDe(estudo) : { incluirAnuncios: true, incluirValores: true };
  const cen = r?.cenarios.find((c) => c.id === sel) || r?.cenarios[0];
  // foto de satélite do local (lote escolhido no mapa): carrega e redesenha a volumetria e a implantação
  const [fotoVersao, setFotoVersao] = useState(0);
  useEffect(() => { let vivo = true; if (r?.lote.origem) prepararFoto(r).then((f) => { if (vivo && f) setFotoVersao((v) => v + 1); }); return () => { vivo = false; }; }, [r?.lote.origem?.lon, r?.lote.origem?.lat]);
  const parecer = useMemo(() => (estudo && r ? { ...parecerAutomatico(estudo, r), ...(estudo.parecer || {}) } : {}), [estudo, r]);
  const imagens = useMemo(() => (r && cen && cen.niveis.length ? {
    implantacao: desenhoImplantacao(r, cen, 1400, 1000, (estudo?.consulta?.via || estudo?.geoportal?.via)?.nome || 'Via'),
    corte: desenhoCorte(r, cen, 1400, 900),
  } : null), [r, cen, estudo, fotoVersao]);

  useEffect(() => {
    if (!ref3d.current || !r || !cen || !cen.niveis.length) return;
    return montarVisualizador(ref3d.current, r, cen, estilo3d);
  }, [r, cen, estilo3d, fotoVersao]);

  const [nivelPDF, setNivelPDF] = useState<'simplificado' | 'completo'>('completo');
  useEffect(() => { if (estudo) setNivelPDF(opcoesDe(estudo).nivel || 'completo'); }, [estudo?.id]);
  if (erro) return <p className="text-red-600">{erro}</p>;
  if (!estudo || !r || !cen) return <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Carregando estudo…</div>;

  const mudarPremissa = (k: keyof PremissasEstudo, v: string, ehPct?: boolean) => {
    const n = v === '' ? undefined : Number(v.replace(',', '.'));
    setEstudo({ ...estudo, premissas: { ...estudo.premissas, [k]: n === undefined ? undefined : ehPct ? n / 100 : n } });
  };
  const recalcular = () => { const novo = processarEstudo(estudo, true); setEstudo(novo); if (!novo.resultado!.cenarios.find((c) => c.id === sel)) setSel(novo.resultado!.recomendado); };
  const mudarTipos = (v: string[] | undefined) => {
    const novo = processarEstudo({ ...estudo, opcoes: { ...op, cenarios: v }, parecer: undefined }, false);
    setEstudo(novo); if (!novo.resultado!.cenarios.find((c) => c.id === sel)) setSel(novo.resultado!.recomendado);
  };
  const mudarOpcao = (k: 'incluirAnuncios' | 'incluirValores', v: boolean) => {
    // o parecer da IA citava os números anteriores: volta ao automático até ser reescrito
    const novo = processarEstudo({ ...estudo, opcoes: { ...op, [k]: v }, parecer: undefined }, false);
    setEstudo(novo); setSel(novo.resultado!.recomendado);
  };
  const mudarPreco = (k: 'precoM2VendaManual' | 'precoM2ComercialManual' | 'precoM2CasaManual', v: string) =>
    setEstudo({ ...estudo, premissas: { ...estudo.premissas, [k]: Number(v) > 0 ? Number(v) : undefined } });
  const aplicarPrecos = () => { const novo = processarEstudo({ ...estudo, parecer: undefined }, false); setEstudo(novo); };
  const buscarAnuncios = async () => {
    const c = estudo.geoportal?.centroide;
    if (!c) return alert('Terreno sem localização no Geoportal.');
    setOcupado('mercado');
    try { const m = await svc.pesquisarMercado({ endereco: estudo.consulta?.endereco, bairro: estudo.geoportal?.bairro, centroide: c }); setEstudo(processarEstudo({ ...estudo, mercado: m }, false)); }
    catch (e: any) { alert(`Pesquisa não concluída: ${e.message}`); } finally { setOcupado(''); }
  };
  const modoTeste = id === 'teste';
  const somenteLeitura = !!(estudo as any)?.somenteLeitura || modoTeste;
  const salvar = async () => { if (id === 'exemplo' || somenteLeitura) return; setOcupado('salvar'); try { await svc.atualizar(estudo); } finally { setOcupado(''); } };
  const novoParecer = async () => {
    setOcupado('parecer');
    try { const novo = processarEstudo(estudo, true); const p = await svc.gerarParecer({ ...novo, perfil: modoPro ? 'profissional' : novo.perfil }); setEstudo({ ...novo, parecer: p.parecer }); }
    catch (e: any) { alert(`Não foi possível gerar o parecer com IA: ${e.message}`); }
    finally { setOcupado(''); }
  };
  const baixarPDF = async () => {
    setGerando(true);
    try {
      const { gerarPDF } = await import('../viabilidade/pdf');
      const doc = await gerarPDF({ ...estudo, perfil: modoPro ? 'profissional' : estudo.perfil, opcoes: { ...opcoesDe(estudo), nivel: nivelPDF } });
      doc.save(`${estudo.codigo || 'estudo'} - ${estudo.nomeEstudo}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, ''));
    } finally { setGerando(false); }
  };

  const alertas = [...r.alertasDocumentos, ...r.divergenciasArea, ...(estudo.geoportal?.avisos || [])];
  return (
    <div className="space-y-6">
      {somenteLeitura && !modoTeste && <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-800">Estudo de outra pessoa da sua equipe ou empresa: você pode consultar e baixar o PDF, mas as alterações não são salvas.</div>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-purple-700">{estudo.codigo}</p>
          <h1 className="text-3xl font-bold text-gray-900">{estudo.nomeEstudo}</h1>
          <p className="text-gray-500 mt-1 flex items-center gap-1"><MapPin className="w-4 h-4" />{estudo.consulta?.endereco || estudo.geoportal?.endereco} · {estudo.geoportal?.bairro || estudo.consulta?.distrito} · Solicitante: {estudo.solicitante}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {podePro && <label className="flex items-center gap-2 text-sm"><Switch checked={modoPro} onCheckedChange={setModoPro} />Modo profissional</label>}
          {!modoTeste && <Link to={`/dashboard/viabilidade/${id}/orcamento`}><Button variant="outline" className="gap-2 border-amber-300 text-amber-800 hover:bg-amber-50"><Calculator className="w-4 h-4" />Orçamento da obra{estudo.orcamentos?.length ? ` (${estudo.orcamentos.length})` : ''}</Button></Link>}
          {!modoTeste && (
            <div className="inline-flex rounded-lg border bg-white p-0.5 text-sm">
              {(['simplificado', 'completo'] as const).map((n) => <button key={n} onClick={() => setNivelPDF(n)} className={`px-3 py-1.5 rounded-md ${nivelPDF === n ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>{n === 'simplificado' ? 'Simplificado' : 'Completo'}</button>)}
            </div>
          )}
          {acessoMaster?.is_admin && id !== 'exemplo' && id !== 'teste' && (
            <Button variant="outline" className="gap-2 text-red-600 border-red-200 hover:bg-red-50" onClick={async () => {
              if (!window.confirm(`Excluir o estudo ${estudo.codigo} – ${estudo.nomeEstudo}? Esta ação não pode ser desfeita.`)) return;
              try { await svc.excluir(id!); navegar('/dashboard/viabilidades'); } catch (e: any) { alert(e.message); }
            }}><Trash2 className="w-4 h-4" />Excluir</Button>
          )}
          {!modoTeste && <Button onClick={baixarPDF} disabled={gerando} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">{gerando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Baixar PDF</Button>}
        </div>
      </div>
      {modoTeste && <BannerTeste estudo={estudo} />}
      {avisoRegras && <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-800">Este estudo foi recalculado com as regras mais recentes do sistema (incentivos de ADI e uso misto, piso intermediário e esquinas).</div>}
      {id === 'exemplo' && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-red-800">
          <p className="font-bold">ESTUDO DE EXEMPLO – outro terreno (Rua Luiz Elias Daux, Ingleses, 941 m²)</p>
          <p className="text-sm">Os números abaixo NÃO são do seu terreno. Para o estudo do seu lote, volte em "Novo estudo" e envie os 3 documentos dele.</p>
        </div>
      )}

      {alertas.length > 0 && (
        <Card className="border-amber-300 bg-amber-50"><CardContent className="pt-6 space-y-2">
          {alertas.map((a, i) => <p key={i} className="text-sm text-amber-900 flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{a}</p>)}
        </CardContent></Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[['Área do terreno', `${num(r.areaReferencia)} m²`], ['Zoneamento', r.zonaPrincipal.nome], ['Pavimentos máx.', `${r.pavimentosMaximosIncentivados} (base ${r.zonaPrincipal.pavimentos})`], op.incluirValores ? ['VGV do recomendado', R$(r.cenarios.find((c) => c.id === r.recomendado)?.financeiro.vgv)] : ['Área construída (recom.)', `${num(r.cenarios.find((c) => c.id === r.recomendado)?.areaConstruidaTotal, 0)} m²`], ['Outorga aprox.', R$(r.cenarios.find((c) => c.id === r.recomendado)?.outorga.valor)]].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-5"><p className="text-xs text-gray-500">{k}</p><p className="text-lg font-bold text-purple-700">{v}</p></CardContent></Card>
        ))}
      </div>

      {estudo.ideia?.texto && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="pt-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">A sua ideia</p>
            <p className="italic text-gray-700">“{estudo.ideia.texto}”</p>
            {estudo.ideia.resumo && <p className="text-xs text-gray-500">{estudo.ideia.resumo}</p>}
            {estudo.ideia.atendimento && <p className="font-medium text-gray-900"><Sparkles className="w-4 h-4 inline text-purple-600 mr-1" />{estudo.ideia.atendimento}</p>}
            {estudo.ideia.cenarioAtende && sel !== estudo.ideia.cenarioAtende && <Button size="sm" variant="outline" onClick={() => setSel(estudo.ideia!.cenarioAtende!)}>Ver o cenário da sua ideia</Button>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>O que pode ser construído</CardTitle><CardDescription>Clique num cenário para ver a volumetria, a implantação e o corte.</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {r.cenarios.map((c) => (
            <button key={c.id} onClick={() => setSel(c.id)} className={`text-left rounded-xl border p-3 transition ${c.id === cen.id ? 'border-purple-500 ring-2 ring-purple-200' : 'border-gray-200 hover:border-purple-300'}`}>
              <div className="flex items-center justify-between gap-2"><span className={`text-xs px-2 py-0.5 rounded ${COR_ADEQ[c.adequacao]}`}>{NOME_ADEQ[c.adequacao]}</span>{c.id === r.recomendado && <Badge>{r.criterioRecomendacao === 'ideia' ? 'Atende a sua ideia' : r.criterioRecomendacao === 'aproveitamento' ? 'Maior aproveitamento' : 'Recomendado'}</Badge>}</div>
              <p className="font-semibold mt-2 text-sm">{c.nome}</p>
              <p className="text-xs text-gray-500 mt-1">{c.descricaoUnidades}</p>
              {op.incluirValores && c.financeiro.vgv > 0 && <p className="text-xs mt-2">VGV {R$(c.financeiro.vgv)} · margem {pct(c.financeiro.margem)}</p>}
              {c.outorga.valor > 0 && <p className="text-xs text-gray-500">Outorga {R$(c.outorga.valor)}</p>}
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Box className="w-5 h-5" />{cen.nome}</CardTitle>
          <CardDescription>{cen.pavimentos} pavimento(s) · {num(cen.alturaTotal, 1)} m · {num(cen.areaConstruidaTotal)} m² construídos · CA {num(cen.caUtilizado)} · {cen.vagas} vagas · incentivos: {cen.incentivos.join(', ') || 'nenhum'}</CardDescription></CardHeader>
        <CardContent>
          {cen.niveis.length ? (
            <Tabs defaultValue="3d">
              <TabsList><TabsTrigger value="3d">Volumetria 3D</TabsTrigger><TabsTrigger value="implantacao">Implantação</TabsTrigger><TabsTrigger value="corte">Corte</TabsTrigger></TabsList>
              <TabsContent value="3d" forceMount className="data-[state=inactive]:hidden">
                <div className="relative">
                  <div ref={ref3d} className="w-full h-[460px] rounded-xl overflow-hidden bg-slate-50" />
                  <div className="absolute top-3 right-3 flex rounded-lg bg-white/90 shadow text-xs overflow-hidden">
                    {(['estrutural', 'fachada'] as const).map((k) => <button key={k} onClick={() => setEstilo3d(k)} className={`px-3 py-1.5 ${estilo3d === k ? 'bg-purple-600 text-white' : 'text-gray-700'}`}>{k === 'estrutural' ? 'Estrutural' : 'Fachada'}</button>)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-600">{Object.entries(CORES_USO).map(([u, c]) => <span key={u} className="flex items-center gap-1"><span className="w-3 h-3 rounded" style={{ background: `#${c.toString(16).padStart(6, '0')}` }} />{u}</span>)}<span>· arraste para girar, role para aproximar</span></div>
              </TabsContent>
              <TabsContent value="implantacao">{imagens && <img src={imagens.implantacao} className="w-full rounded-xl border" />}</TabsContent>
              <TabsContent value="corte">{imagens && <img src={imagens.corte} className="w-full rounded-xl border" />}</TabsContent>
            </Tabs>
          ) : <p className="text-sm text-gray-600">{cen.observacoes.join(' ')}</p>}
          <div className="grid md:grid-cols-2 gap-4 mt-4 text-sm">
            <table className="w-full"><tbody>
              {cen.niveis.map((n) => <tr key={n.nivel} className="border-b"><td className="py-1">{n.nivel}</td><td>{n.uso}</td><td className="text-right">{num(n.areaPiso)} m²</td></tr>)}
            </tbody></table>
            <table className="w-full"><tbody>
              {(op.incluirValores ? [['Outorga onerosa', R$(cen.outorga.valor)], ['VGV', R$(cen.financeiro.vgv)], ['Custo de obra', R$(cen.financeiro.custoObra)], ['Terreno / permuta', R$(cen.financeiro.terreno)], ['Lucro', R$(cen.financeiro.lucro)], ['Margem / ROI', `${pct(cen.financeiro.margem)} / ${pct(cen.financeiro.roi)}`], ['Valor máx. do terreno', R$(cen.financeiro.valorResidualTerreno)]]
                : [['Outorga onerosa', R$(cen.outorga.valor)], ['Área computável', `${num(cen.areaComputavel)} m²`], ['Acima do CA básico', `${num(cen.outorga.areaExcedente)} m²`], ['Área privativa', `${num(cen.areaPrivativa)} m²`], ['Unidades', String(cen.unidades)]]).map(([k, v]) => <tr key={k} className="border-b"><td className="py-1 text-gray-600">{k}</td><td className="text-right font-medium">{v}</td></tr>)}
            </tbody></table>
          </div>
          <p className="text-xs text-gray-500 mt-3">{cen.outorga.formula}</p>
          {cen.observacoes.length > 0 && <ul className="text-xs text-gray-500 mt-2 list-disc pl-5">{cen.observacoes.map((o) => <li key={o}>{o}</li>)}</ul>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Conteúdo e valores do estudo</CardTitle><CardDescription>Escolha o que entra no estudo e no PDF. A viabilidade de construção e a outorga sempre aparecem.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border p-4"><p className="text-sm font-medium mb-2">Tipos de obra salvos no estudo e no PDF</p><SeletorTipos valor={op.cenarios} onChange={mudarTipos} /></div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2"><Switch checked={op.incluirAnuncios} onCheckedChange={(b) => mudarOpcao('incluirAnuncios', b)} />Incluir anúncios (pesquisa de mercado)</label>
            <label className="flex items-center gap-2"><Switch checked={op.incluirValores} onCheckedChange={(b) => mudarOpcao('incluirValores', b)} />Incluir estudo de valores</label>
          </div>
          {op.incluirValores && (
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Valor de venda do m² privativo. Deixe em branco para usar {op.incluirAnuncios && estudo.mercado ? 'a média dos anúncios' : 'o valor de referência'}.</p>
              <div className="grid sm:grid-cols-4 gap-3 items-end">
                {([['precoM2VendaManual', 'Apartamentos (R$/m²)', estudo.mercado?.medianaM2Apartamento], ['precoM2ComercialManual', 'Lojas e salas (R$/m²)', estudo.mercado?.medianaM2Comercial], ['precoM2CasaManual', 'Casas (R$/m²)', estudo.mercado?.medianaM2Casa]] as const).map(([k, rot, med]) => (
                  <div key={k} className="space-y-1"><Label className="text-xs">{rot}</Label><Input type="number" min={0} value={estudo.premissas[k] ?? ''} onChange={(e) => mudarPreco(k, e.target.value)} placeholder={op.incluirAnuncios && med ? `Anúncios: ${Math.round(med).toLocaleString('pt-BR')}` : 'Referência'} /></div>
                ))}
                <Button variant="outline" onClick={aplicarPrecos} className="gap-2"><RefreshCw className="w-4 h-4" />Aplicar valores</Button>
              </div>
            </div>
          )}
          {id !== 'exemplo' && <div className="flex flex-wrap gap-3">
            <Button size="sm" variant="outline" onClick={novoParecer} disabled={!!ocupado} className="gap-2">{ocupado === 'parecer' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}Reescrever parecer com IA</Button>
            {!somenteLeitura && <Button size="sm" onClick={salvar} disabled={!!ocupado} className="gap-2"><Save className="w-4 h-4" />Salvar alterações</Button>}
          </div>}
        </CardContent>
      </Card>

      <Tabs defaultValue="parecer">
        <TabsList className="flex-wrap h-auto"><TabsTrigger value="parecer">Parecer</TabsTrigger><TabsTrigger value="incentivos">Incentivos</TabsTrigger><TabsTrigger value="indices">Índices</TabsTrigger>{op.incluirAnuncios && <TabsTrigger value="mercado">Mercado</TabsTrigger>}{modoPro && <TabsTrigger value="pro">Ajustes do profissional</TabsTrigger>}</TabsList>
        <TabsContent value="parecer"><Card><CardContent className="pt-6 space-y-5">
          {SECOES_PARECER.map((s) => parecer[s.chave] ? <div key={s.chave}><h3 className="font-semibold text-purple-800">{s.titulo}</h3>{parecer[s.chave].split('\n').map((l, i) => <p key={i} className="text-sm text-gray-700 mt-1">{l}</p>)}</div> : null)}
        </CardContent></Card></TabsContent>
        <TabsContent value="incentivos"><Card><CardContent className="pt-6"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500"><th>Incentivo</th><th>Base legal</th><th>Aplica</th><th>Efeito</th></tr></thead><tbody>
          {r.incentivosAplicaveis.map((i) => <tr key={i.nome} className="border-t align-top"><td className="py-2 font-medium">{i.nome}</td><td className="text-gray-500">{i.artigo}</td><td>{i.aplica ? <Badge>Sim</Badge> : <Badge variant="secondary">Não</Badge>}</td><td className="text-gray-700">{i.efeito} <span className="text-gray-500">{i.observacao}</span></td></tr>)}
        </tbody></table></CardContent></Card></TabsContent>
        <TabsContent value="indices"><Card><CardContent className="pt-6 grid sm:grid-cols-3 gap-3 text-sm">
          {[['Zona', `${r.zonaPrincipal.nome} – ${r.zonaPrincipal.descricao}`], ['Pavimentos', r.zonaPrincipal.pavimentos], ['TO', pct(r.zonaPrincipal.taxaOcupacao)], ['TI', pct(r.zonaPrincipal.taxaImpermeabilizacao)], ['Altura fachada / cumeeira', `${r.zonaPrincipal.alturaFachada} / ${r.zonaPrincipal.alturaCumeeira} m`], ['CA mín / básico / máx', `${r.zonaPrincipal.caMinimo} / ${r.zonaPrincipal.caBasico} / ${r.zonaPrincipal.caMaximo}`], ['CA outorga', r.zonaPrincipal.caOODC], ['CA subsolo (TDC)', r.zonaPrincipal.caSubsolo], ['Área útil', `${num(r.areaUtil)} m²`], ['Testada / profundidade', `${num(r.lote.testada)} / ${num(r.lote.profundidade)} m`], ['Via', `${(estudo.consulta?.via || estudo.geoportal?.via)?.nome || '-'} (${(estudo.consulta?.via || estudo.geoportal?.via)?.hierarquia || ''})`], ['Restrições ambientais', (estudo.geoportal?.restricoes || []).map((x) => x.camada).join(', ') || 'Nenhuma no Geoportal']].map(([k, v]) => <div key={String(k)} className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">{k}</p><p className="font-medium">{String(v)}</p></div>)}
        </CardContent></Card></TabsContent>
        <TabsContent value="mercado"><Card><CardContent className="pt-6">
          {!estudo.mercado && id !== 'exemplo' && <Button onClick={buscarAnuncios} disabled={!!ocupado} className="mb-3 gap-2">{ocupado === 'mercado' && <Loader2 className="w-4 h-4 animate-spin" />}Buscar anúncios agora</Button>}
          {estudo.mercado ? <>
            <p className="text-sm mb-3">Medianas (raio {estudo.mercado.raioKm} km): apartamentos <b>{R$(estudo.mercado.medianaM2Apartamento)}/m²</b> · salas/lojas <b>{R$(estudo.mercado.medianaM2Comercial)}/m²</b> · casas <b>{R$(estudo.mercado.medianaM2Casa)}/m²</b> · {estudo.mercado.anuncios.length} anúncios</p>
            <div className="max-h-96 overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-white"><tr className="text-left text-gray-500"><th>Anúncio</th><th>Bairro</th><th>Área</th><th>Preço</th><th>R$/m²</th></tr></thead><tbody>
              {estudo.mercado.anuncios.map((a, i) => <tr key={i} className="border-t"><td className="py-1"><a href={a.url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">{a.titulo}</a> <span className="text-xs text-gray-400">{a.portal}</span></td><td>{a.bairro}</td><td>{num(a.areaPrivativa, 0)} m²</td><td>{R$(a.preco)}</td><td>{R$(a.precoM2)}</td></tr>)}
            </tbody></table></div></> : <p className="text-sm text-gray-500">Sem pesquisa de mercado.</p>}
        </CardContent></Card></TabsContent>
        {modoPro && <TabsContent value="pro"><Card><CardHeader><CardTitle>Ajustes e palpites do profissional</CardTitle><CardDescription>Mude as premissas, recalcule e atualize o parecer. As notas entram no PDF como “Parecer do profissional”.</CardDescription></CardHeader><CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            {CAMPOS_PREMISSAS.map((c) => { const v = estudo.premissas[c.k] as number | undefined; return (
              <div key={c.k} className="space-y-1"><Label className="text-xs">{c.rotulo}</Label><Input type="number" step={c.passo ?? (c.pct ? 1 : 'any')} value={v === undefined || v === null ? '' : c.pct ? Math.round(v * 1000) / 10 : v} onChange={(e) => mudarPremissa(c.k, e.target.value, c.pct)} /></div>
            ); })}
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2"><Switch checked={estudo.premissas.usarArtePublica} onCheckedChange={(b) => setEstudo({ ...estudo, premissas: { ...estudo.premissas, usarArtePublica: b } })} />Arte pública (+2% TO)</label>
            <label className="flex items-center gap-2"><Switch checked={estudo.premissas.permitirSubsolo} onCheckedChange={(b) => setEstudo({ ...estudo, premissas: { ...estudo.premissas, permitirSubsolo: b } })} />Permitir subsolo</label>
            <label className="flex items-center gap-2"><Switch checked={estudo.premissas.descontoOutorgaNaoPecuniaria} onCheckedChange={(b) => setEstudo({ ...estudo, premissas: { ...estudo.premissas, descontoOutorgaNaoPecuniaria: b } })} />Outorga não pecuniária (−20%)</label>
          </div>
          <div className="space-y-1"><Label>Notas e palpites do profissional</Label><Textarea rows={5} value={estudo.notasProfissional || ''} onChange={(e) => setEstudo({ ...estudo, notasProfissional: e.target.value })} placeholder="Ex.: térreo em pilotis com 2 lojas e mezanino; propor studios de 25 m² para renda; confirmar recuo viário no levantamento…" /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Responsável técnico</Label><Input value={estudo.responsavelTecnico?.nome || ''} onChange={(e) => setEstudo({ ...estudo, responsavelTecnico: { ...estudo.responsavelTecnico, nome: e.target.value } })} /></div>
            <div className="space-y-1"><Label>CAU / CREA</Label><Input value={estudo.responsavelTecnico?.registro || ''} onChange={(e) => setEstudo({ ...estudo, responsavelTecnico: { nome: estudo.responsavelTecnico?.nome || '', registro: e.target.value } })} /></div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={recalcular} className="gap-2"><RefreshCw className="w-4 h-4" />Recalcular</Button>
            <Button variant="outline" onClick={novoParecer} disabled={!!ocupado} className="gap-2">{ocupado === 'parecer' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}Atualizar parecer com IA</Button>
            {id !== 'exemplo' && !somenteLeitura && <Button onClick={salvar} disabled={!!ocupado} className="gap-2"><Save className="w-4 h-4" />Salvar</Button>}
          </div>
        </CardContent></Card></TabsContent>}
      </Tabs>
    </div>
  );
}

/** Estudo teste: mostra o resultado e oferece o pagamento (avulso ou pacotes) para salvar e liberar o PDF. */
function BannerTeste({ estudo }: { estudo: EstudoViabilidade }) {
  const navigate = useNavigate();
  const { acesso } = useAcesso();
  const [liberando, setLiberando] = useState(false);
  const temCredito = !!acesso?.pagamento_em_dia;
  const liberar = async () => {
    setLiberando(true);
    try { const salvo = await svc.liberarEstudoTeste(estudo); recarregarAcesso(); navigate(`/dashboard/viabilidade/${salvo.id}`); }
    catch (e: any) { alert(e.message); } finally { setLiberando(false); }
  };
  const PLANOS: [string, string, string][] = [['estudo-avulso', 'Viabilidade avulsa', 'R$ 150'], ['pacote-5', '5 viabilidades + 1 avaliação', 'R$ 499'], ['pacote-10', '10 viabilidades + 2 avaliações', 'R$ 850']];
  return (
    <Card className="border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-white">
      <CardContent className="p-5 flex flex-wrap items-center gap-4">
        <div className="w-11 h-11 rounded-full bg-amber-100 flex items-center justify-center">{temCredito ? <Unlock className="w-5 h-5 text-amber-700" /> : <Lock className="w-5 h-5 text-amber-700" />}</div>
        <div className="flex-1 min-w-[260px]">
          <p className="font-semibold text-gray-900">Este é o seu estudo teste</p>
          <p className="text-sm text-gray-600">{temCredito ? 'Você já tem crédito: libere o estudo para salvar com número, baixar o PDF e pedir o orçamento da obra.' : 'Você pode ver tudo aqui. Para salvar com número, baixar o PDF e pedir o orçamento da obra, escolha uma opção e pague com PIX.'}</p>
        </div>
        {temCredito ? (
          <Button onClick={liberar} disabled={liberando} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">{liberando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}Liberar este estudo (usa 1 crédito)</Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {PLANOS.map(([pid, nome, preco], i) => (
              <Button key={pid} variant={i === 0 ? 'default' : 'outline'} onClick={() => navigate(`/dashboard/meu-plano?plano=${pid}&voltar=teste`)} className="flex-col h-auto py-1.5 px-4">
                <span className="text-sm font-semibold">{preco}</span><span className="text-[11px] opacity-80">{nome}</span>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
