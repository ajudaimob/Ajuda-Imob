import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { CheckCircle2, CircleDashed, FileText, Loader2, Sparkles, Upload, XCircle, AlertTriangle, Map as MapaIcone } from 'lucide-react';
import { PREMISSAS_PADRAO } from '../viabilidade/legislacao';
import { combinarLotes, precoM2Informado, processarEstudo } from '../viabilidade/estudo';
import { useAcesso } from '../acesso/acesso';
import { consolidarPesquisa } from '../viabilidade/mercado';
import { ANUNCIOS_EXEMPLO, EXEMPLO_INGLESES } from '../viabilidade/exemplo';
import * as svc from '../viabilidade/servico';
import { SeletorTipos } from '../viabilidade/SeletorTipos';
import type { DocumentosLote, EstudoViabilidade } from '../viabilidade/tipos';
import { EXEMPLOS_IDEIA, aplicarIdeiaPremissas, interpretarIdeiaRegras, type IdeiaProjeto } from '../viabilidade/ideia';
import { Lightbulb } from 'lucide-react';

type LoteEscolhido = { inscricao: string; endereco?: string; bairro?: string; area?: number; aneis?: [number, number][][] };
const UNICO = '__unico';

type Estado = 'pendente' | 'rodando' | 'ok' | 'aviso' | 'erro';
const ETAPAS = [
  { id: 'ideia', nome: 'Entendendo a sua ideia' },
  { id: 'upload', nome: 'Enviando documentos' },
  { id: 'extrair', nome: 'Lendo consulta de viabilidade, consulta ambiental e matrícula/contrato' },
  { id: 'geoportal', nome: 'Localizando o terreno no Geoportal da Prefeitura' },
  { id: 'mercado', nome: 'Pesquisando anúncios reais num raio de 10 km' },
  { id: 'motor', nome: 'Aplicando o Plano Diretor, incentivos e outorga' },
  { id: 'parecer', nome: 'Escrevendo o parecer personalizado' },
  { id: 'salvar', nome: 'Numerando e salvando o estudo' },
] as const;

const DOCS: { tipo: svc.TipoDocumento; titulo: string; ajuda: string }[] = [
  { tipo: 'matricula', titulo: 'Matrícula ou contrato de compra e venda', ajuda: 'Certidão de matrícula do Registro de Imóveis ou contrato/escritura de compra e venda' },
  { tipo: 'consulta', titulo: 'Consulta de viabilidade (PMF)', ajuda: 'Consulta Automatizada para Fins de Construção emitida no site da Prefeitura' },
  { tipo: 'ambiental', titulo: 'Consulta ambiental (Floram)', ajuda: 'Consulta Ambiental Automatizada do mesmo imóvel' },
];

export function NovaViabilidade() {
  const navigate = useNavigate();
  const local = useLocation();
  const { acesso } = useAcesso();
  const cobra = !!acesso && !acesso.legado && !acesso.isento && !acesso.is_admin;
  const pix = !!acesso?.cobranca_pix_ativa;
  const semCredito = cobra && !acesso!.pagamento_em_dia && !acesso!.teste_disponivel;
  const [lotes, setLotes] = useState<LoteEscolhido[]>(() => {
    const doEstado = (local.state as any)?.lotes as LoteEscolhido[] | undefined;
    if (doEstado?.length) return doEstado;
    try { return JSON.parse(sessionStorage.getItem('viabilidade-lotes') || '[]'); } catch { return []; }
  });
  const [nome, setNome] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [inscricao, setInscricao] = useState('');
  const [arquivos, setArquivos] = useState<Record<string, Partial<Record<svc.TipoDocumento, File>>>>({});
  const chaves = lotes.length ? lotes.map((l) => l.inscricao) : [UNICO];
  useEffect(() => {
    if (!lotes.length) return;
    if (!nome) setNome(lotes.length > 1 ? `Remembramento ${lotes[0].endereco || lotes[0].inscricao} (${lotes.length} lotes)` : `Terreno ${lotes[0].endereco || lotes[0].inscricao}${lotes[0].bairro ? ` – ${lotes[0].bairro}` : ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tirarLotes = () => { sessionStorage.removeItem('viabilidade-lotes'); setLotes([]); setArquivos({}); };
  const [estados, setEstados] = useState<Record<string, { e: Estado; msg?: string }>>({});
  const [rodando, setRodando] = useState(false);
  const [incluirAnuncios, setIncluirAnuncios] = useState(true);
  const [incluirValores, setIncluirValores] = useState(true);
  const [tipos, setTipos] = useState<string[] | undefined>(undefined);
  const [precos, setPrecos] = useState({ residencial: '', comercial: '', casa: '' });
  const [ideiaTexto, setIdeiaTexto] = useState('');
  const [nivel, setNivel] = useState<'simplificado' | 'completo'>('completo');
  const previaIdeia = ideiaTexto.trim().length > 6 ? interpretarIdeiaRegras(ideiaTexto) : null;
  const [perfil, setPerfil] = useState<Awaited<ReturnType<typeof svc.perfilUsuario>>>(null);

  useEffect(() => { svc.perfilUsuario().then(setPerfil).catch(() => setPerfil(null)); }, []);
  const etapaAtual = { id: '' };
  const marcar = (id: string, e: Estado, msg?: string) => { if (e === 'rodando') etapaAtual.id = id; setEstados((s) => ({ ...s, [id]: { e, msg } })); };

  const abrirExemplo = () => {
    const base = { ...EXEMPLO_INGLESES, codigo: 'VIA-EXEMPLO', criadoEm: new Date().toISOString().slice(0, 10), opcoes: { incluirAnuncios, incluirValores, cenarios: tipos },
      premissas: { ...EXEMPLO_INGLESES.premissas, precoM2VendaManual: Number(precos.residencial) || undefined, precoM2ComercialManual: Number(precos.comercial) || undefined, precoM2CasaManual: Number(precos.casa) || undefined } };
    const ideia = ideiaTexto.trim() ? interpretarIdeiaRegras(ideiaTexto) : undefined;
    const e = processarEstudo({ ...base, ideia, premissas: aplicarIdeiaPremissas(base.premissas, ideia), mercado: consolidarPesquisa(base.geoportal!.centroide!, ANUNCIOS_EXEMPLO, 10) });
    sessionStorage.setItem('viabilidade-exemplo', JSON.stringify(e));
    navigate('/dashboard/viabilidade/exemplo');
  };

  const totalDocs = chaves.length * DOCS.length;
  const faltandoPorLote = chaves.map((k) => ({ k, docs: DOCS.filter((d) => !arquivos[k]?.[d.tipo]) }));
  const faltandoN = faltandoPorLote.reduce((t, x) => t + x.docs.length, 0);
  const descFaltando = faltandoPorLote.filter((x) => x.docs.length).map((x) => (x.k === UNICO ? '' : `lote ${x.k}: `) + x.docs.map((d) => d.titulo.toLowerCase()).join(', '));
  const escolher = (chave: string, tipo: svc.TipoDocumento, f?: File) => {
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) return alert('Envie o documento em PDF.');
    setArquivos((a) => ({ ...a, [chave]: { ...a[chave], [tipo]: f } }));
  };

  const executar = async () => {
    if (!nome || !solicitante) return alert('Informe o nome do estudo e o solicitante.');
    if (faltandoN) return alert(`O estudo só roda com matrícula (ou contrato de compra e venda), consulta de viabilidade e consulta ambiental${chaves.length > 1 ? ' de cada lote' : ''}. Falta enviar: ${descFaltando.join(' · ')}.`);
    setRodando(true); setEstados({});
    const pasta = `${Date.now()}`;
    let estudo: EstudoViabilidade = {
      nomeEstudo: nome, solicitante, perfil: perfil?.tipoAcesso === 'profissional' ? 'profissional' : 'comum',
      responsavelTecnico: perfil?.tipoAcesso === 'profissional' ? { nome: perfil.nome, registro: perfil.registro } : undefined,
      criadoEm: new Date().toISOString(),
      premissas: { ...PREMISSAS_PADRAO, precoM2VendaManual: Number(precos.residencial) || undefined, precoM2ComercialManual: Number(precos.comercial) || undefined, precoM2CasaManual: Number(precos.casa) || undefined },
      opcoes: { incluirAnuncios, incluirValores, cenarios: tipos, nivel },
    };
    try {
      if (ideiaTexto.trim()) {
        marcar('ideia', 'rodando');
        const ideia: IdeiaProjeto = await svc.interpretarIdeia(ideiaTexto.trim());
        estudo = { ...estudo, ideia, premissas: aplicarIdeiaPremissas(estudo.premissas, ideia) };
        marcar('ideia', 'ok', ideia.resumo);
      } else marcar('ideia', 'ok', 'Sem ideia informada: o estudo mostra todas as opções');
      marcar('upload', 'rodando');
      const enviados = await Promise.all(chaves.map((k, i) => Promise.all(DOCS.map((d) =>
        svc.enviarDocumento(arquivos[k]![d.tipo]!, d.tipo, chaves.length > 1 ? `${pasta}/lote-${i + 1}` : pasta).then((r) => ({ tipo: d.tipo, url: r.url }))))));
      marcar('upload', 'ok');

      marcar('extrair', 'rodando');
      const exts = await Promise.all(enviados.map((env) => svc.extrairDocumentos(env, pasta)));
      const erros = exts.flatMap((x, i) => (x.erros || []).map((er) => (chaves.length > 1 ? `Lote ${chaves[i]}: ` : '') + er));
      if (erros.length) throw new Error(`O estudo não pode rodar: ${erros.join(' ')}`);
      const docsLotes: DocumentosLote[] = exts.map((x, i) => ({ inscricao: chaves[i] === UNICO ? (x.consulta?.inscricaoImobiliaria || inscricao) : chaves[i], consulta: x.consulta, ambiental: x.ambiental, matricula: x.matricula }));
      estudo = { ...estudo, ...combinarLotes(docsLotes), lotes: docsLotes.length > 1 ? docsLotes : undefined };
      const ehTeste = exts.some((x) => x.teste);
      marcar('extrair', 'ok', docsLotes.length > 1 ? `${docsLotes.length} lotes lidos (${docsLotes.length * 3} documentos)` : undefined);

      marcar('geoportal', 'rodando');
      const insc = lotes.length ? lotes.map((l) => l.inscricao) : (estudo.consulta?.inscricaoImobiliaria || inscricao);
      try {
        const poligonos = Object.fromEntries(lotes.filter((l) => l.aneis?.length).map((l) => [l.inscricao, l.aneis!]));
        const geo = await svc.consultarGeoportal(Array.isArray(insc) && insc.length === 1 ? insc[0] : insc, poligonos);
        if (lotes.length > 1 && !geo.encontrado) throw new Error(geo.avisos?.join(' ') || 'Lotes não encontrados no Geoportal.');
        estudo.geoportal = geo;
        marcar('geoportal', geo.encontrado ? (geo.avisos?.length ? 'aviso' : 'ok') : 'aviso', geo.avisos?.join(' '));
      } catch (e: any) {
        // Geoportal fora do ar ou lento: com o lote escolhido no mapa, o terreno fica no lugar certo mesmo assim
        const l = lotes.length === 1 ? lotes[0] : null;
        if (l?.aneis?.[0]?.length) {
          const anel = l.aneis[0].map(([lon, lat]) => ({ lon, lat }));
          if (anel.length > 1 && anel[0].lon === anel[anel.length - 1].lon && anel[0].lat === anel[anel.length - 1].lat) anel.pop();
          const centroide = { lon: anel.reduce((t, p) => t + p.lon, 0) / anel.length, lat: anel.reduce((t, p) => t + p.lat, 0) / anel.length };
          estudo.geoportal = { encontrado: true, origemPoligono: 'mapa', inscricao: l.inscricao, endereco: l.endereco, bairro: l.bairro, poligono: anel, centroide, areaPoligono: l.area,
            avisos: ['As camadas do Geoportal não responderam a tempo: o lote foi posicionado pelo mapa e o zoneamento veio da consulta de viabilidade. Restrições ambientais do mapa não foram cruzadas.'] };
          marcar('geoportal', 'aviso', 'Geoportal lento: usamos o lote do mapa e os dados da consulta.');
        } else {
          // com vários lotes o polígono unido é indispensável; com um lote o estudo segue pelos documentos
          if (lotes.length > 1) throw e;
          marcar('geoportal', 'aviso', `${e.message}. O estudo segue só com os documentos.`);
        }
      }

      if (!incluirAnuncios) marcar('mercado', 'ok', 'Não incluída neste estudo');
      else try {
        marcar('mercado', 'rodando');
        const c = estudo.geoportal?.centroide;
        if (!c) throw new Error('sem localização do terreno');
        estudo.mercado = await svc.pesquisarMercado({ endereco: estudo.consulta?.endereco, bairro: estudo.geoportal?.bairro || estudo.consulta?.distrito, centroide: c });
        marcar('mercado', 'ok', `${estudo.mercado.anuncios.length} anúncios`);
      } catch (e: any) { marcar('mercado', 'aviso', `Pesquisa não concluída (${e.message}); usados preços padrão.`); }

      marcar('motor', 'rodando');
      estudo = processarEstudo(estudo);
      marcar('motor', 'ok', `${estudo.resultado!.cenarios.length} cenários avaliados`);

      marcar('parecer', 'rodando');
      try {
        const p = await svc.gerarParecer(estudo);
        estudo.parecer = p.parecer;
        marcar('parecer', p.origem === 'ia' ? 'ok' : 'aviso', p.aviso);
      } catch (e: any) { marcar('parecer', 'aviso', `Usado o parecer automático (${e.message}).`); }

      if (ehTeste) {
        // estudo teste grátis: mostra o resultado, mas só salva (e gera PDF) depois de pagar
        svc.guardarEstudoTeste({ ...estudo, codigo: 'ESTUDO TESTE', modoTeste: true } as EstudoViabilidade);
        marcar('salvar', 'ok', 'Estudo teste pronto para visualizar');
        sessionStorage.removeItem('viabilidade-lotes');
        navigate('/dashboard/viabilidade/teste');
        return;
      }
      marcar('salvar', 'rodando');
      const salvo = await svc.salvarNovo(estudo, pasta);
      marcar('salvar', 'ok', salvo.codigo);
      sessionStorage.removeItem('viabilidade-lotes');
      navigate(`/dashboard/viabilidade/${salvo.id}`);
    } catch (e: any) {
      marcar(etapaAtual.id || 'salvar', 'erro', e.message);
      setRodando(false);
    }
  };

  const icone = (e?: Estado) => e === 'ok' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : e === 'rodando' ? <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
    : e === 'erro' ? <XCircle className="w-5 h-5 text-red-600" /> : e === 'aviso' ? <AlertTriangle className="w-5 h-5 text-amber-500" /> : <CircleDashed className="w-5 h-5 text-gray-300" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Novo estudo de viabilidade</h1>
          <p className="text-gray-500 mt-1">Florianópolis · envie os 3 documentos e o sistema faz o estudo completo, com volumetria, outorga e pesquisa de mercado.</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Button variant="outline" className="gap-2" onClick={() => navigate('/dashboard/mapa-viabilidade')}><MapaIcone className="w-4 h-4" />Escolher no mapa</Button>
        {perfil && <Badge variant={perfil.tipoAcesso === 'profissional' ? 'default' : 'secondary'}>{perfil.tipoAcesso === 'profissional' ? 'Acesso profissional' : 'Acesso padrão'}</Badge>}
        </div>
      </div>

      {cobra && (
        <div className={`rounded-xl border p-4 flex flex-wrap items-center gap-3 text-sm ${semCredito ? 'border-red-200 bg-red-50' : acesso!.teste_disponivel && !acesso!.pagamento_em_dia ? 'border-green-200 bg-green-50' : 'border-purple-200 bg-purple-50'}`}>
          <p className="flex-1 min-w-[260px]">
            {semCredito ? (pix ? <><b>Você não tem créditos de viabilidade.</b> Compre um estudo avulso (R$ 150) ou um pacote para continuar.</> : <><b>Seus créditos de viabilidade acabaram.</b> Fale com o administrador do sistema para continuar.</>)
              : acesso!.teste_disponivel && !acesso!.pagamento_em_dia ? <><b>Seu primeiro estudo é um teste grátis.</b> Você vê o resultado completo na tela; para salvar, baixar o PDF e pedir o orçamento, paga o estudo avulso ou um pacote.</>
              : <>Você tem <b>{acesso!.creditos_estudos} crédito(s) de viabilidade</b>. Este estudo usa 1 crédito.</>}
          </p>
          {pix && <Button size="sm" variant={semCredito ? 'default' : 'outline'} onClick={() => navigate('/dashboard/meu-plano')}>{semCredito ? 'Comprar créditos' : 'Ver planos'}</Button>}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>Dados do estudo</CardTitle><CardDescription>Aparecem na capa do PDF. Todo estudo recebe um número sequencial (VIA-ano-nº).</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>Nome do estudo</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Terreno Rua Luiz Elias Daux – Ingleses" /></div>
          <div className="space-y-2"><Label>Solicitante</Label><Input value={solicitante} onChange={(e) => setSolicitante(e.target.value)} placeholder="Nome de quem pediu o estudo" /></div>
          {!lotes.length && <div className="space-y-2 sm:col-span-2"><Label>Inscrição imobiliária (opcional)</Label><Input value={inscricao} onChange={(e) => setInscricao(e.target.value)} placeholder="Lida da consulta automaticamente; preencha se quiser conferir" /></div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Como você quer o estudo?</CardTitle><CardDescription>Escolha o tamanho do estudo e se ele traz valores. Depois dá para baixar o PDF no outro formato.</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3">
          {([
            ['simplificado', 'Viabilidade simplificada', 'Direto ao ponto: o que dá para construir, quantas unidades, área, outorga, implantação e volumetria. PDF de poucas páginas, sem pesquisa de anúncios.'],
            ['completo', 'Viabilidade completa', 'Tudo: documentação, zoneamento, incentivos, restrições ambientais, todos os cenários detalhados, pesquisa de mercado, valores e riscos.'],
          ] as const).map(([id, titulo, texto]) => (
            <button key={id} type="button" onClick={() => { setNivel(id); if (id === 'simplificado') setIncluirAnuncios(false); }}
              className={`text-left rounded-xl border-2 p-4 transition ${nivel === id ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
              <p className="font-semibold">{titulo}</p><p className="text-sm text-gray-600 mt-1">{texto}</p>
            </button>
          ))}
          <p className="sm:col-span-2 text-sm font-medium text-gray-900 mt-2">O estudo deve trazer valores?</p>
          {([
            [true, 'Com valores potenciais', 'Inclui VGV (venda), custo de obra, impostos, terreno ou permuta, lucro e margem de cada cenário.'],
            [false, 'Só o estudo de obra', 'Apenas o que dá para executar: pavimentos, unidades, áreas, índices, incentivos, outorga, implantação e volumetria. Sem valores de venda nem lucro.'],
          ] as const).map(([v, titulo, texto]) => (
            <button key={titulo} type="button" onClick={() => { setIncluirValores(v); if (!v) setIncluirAnuncios(false); }}
              className={`text-left rounded-xl border-2 p-4 transition ${incluirValores === v ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
              <p className="font-semibold">{titulo}</p><p className="text-sm text-gray-600 mt-1">{texto}</p>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card className="border-amber-200 bg-amber-50/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Lightbulb className="w-5 h-5 text-amber-500" />O que você quer construir?</CardTitle>
          <CardDescription>Escreva a sua ideia do seu jeito. O estudo já calcula com ela e diz se cabe, quantas unidades e em qual cenário. Opcional: em branco, o estudo mostra todas as opções.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <textarea value={ideiaTexto} onChange={(e) => setIdeiaTexto(e.target.value)} rows={3} maxLength={1500}
            className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
            placeholder="Ex.: quero studios de 25 m² para aluguel, com lojas no térreo e sem vaga de garagem" />
          <div className="flex flex-wrap gap-2">
            {EXEMPLOS_IDEIA.map((x) => (
              <button key={x} type="button" onClick={() => setIdeiaTexto(x)} className="text-xs rounded-full border border-amber-300 bg-white px-3 py-1 text-amber-800 hover:bg-amber-100">{x}</button>
            ))}
          </div>
          {previaIdeia && <p className="text-sm text-gray-700"><Sparkles className="w-4 h-4 inline text-purple-600 mr-1" />{previaIdeia.resumo}</p>}
        </CardContent>
      </Card>

      {lotes.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div><CardTitle>{lotes.length === 1 ? 'Terreno escolhido no mapa' : `Remembramento: ${lotes.length} lotes vizinhos`}</CardTitle>
              <CardDescription>{lotes.length > 1 ? 'Os lotes serão estudados como um terreno só (polígono unido no Geoportal, áreas somadas). A unificação das matrículas é necessária antes de aprovar o projeto.' : 'Localizado no cadastro da Prefeitura.'}</CardDescription></div>
            <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => navigate('/dashboard/mapa-viabilidade')}>Alterar no mapa</Button><Button size="sm" variant="ghost" onClick={tirarLotes}>Não usar o mapa</Button></div>
          </CardHeader>
          <CardContent className="text-sm text-gray-600">Área total pelo cadastro: <b>{lotes.reduce((t, l) => t + (l.area || 0), 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²</b></CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Documentos obrigatórios ({totalDocs - faltandoN} de {totalDocs})</CardTitle><CardDescription>Sem a matrícula (ou o contrato de compra e venda), a consulta de viabilidade e a consulta ambiental{chaves.length > 1 ? ' de cada lote' : ''} o estudo não roda. Envie em PDF; o sistema confere se cada arquivo é o documento certo e se é do lote correto.</CardDescription></CardHeader>
        <CardContent className="space-y-5">
          {chaves.map((k, i) => {
            const l = lotes.find((x) => x.inscricao === k);
            return (
              <div key={k}>
                {l && <p className="text-sm font-medium mb-2 flex items-center gap-2">{chaves.length > 1 && <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[11px] flex items-center justify-center">{i + 1}</span>}{l.endereco || 'Lote'} <span className="text-gray-500 font-normal">· inscrição {l.inscricao}{l.area ? ` · ${l.area.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²` : ''}</span></p>}
                <div className="grid sm:grid-cols-3 gap-4">
                  {DOCS.map((d) => {
                    const f = arquivos[k]?.[d.tipo];
                    return (
                      <label key={d.tipo} className={`border-2 border-dashed rounded-xl p-4 cursor-pointer transition hover:border-purple-400 ${f ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                        <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => escolher(k, d.tipo, e.target.files?.[0])} />
                        <div className="flex items-center gap-2 font-medium">{f ? <FileText className="w-5 h-5 text-green-600" /> : <Upload className="w-5 h-5 text-gray-400" />}{d.titulo}<span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-red-600">{f ? '' : 'Obrigatório'}</span></div>
                        <p className="text-xs text-gray-500 mt-2">{f?.name || d.ajuda}</p>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>O que incluir no estudo</CardTitle><CardDescription>O estudo de viabilidade de construção (o que pode ser construído, índices, incentivos, volumetria e outorga) sempre é feito. O resto é opcional.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border p-4">
            <p className="text-sm font-medium mb-1">Tipos de obra no estudo</p>
            <p className="text-xs text-gray-500 mb-3">Marque só o que interessa (ex.: só o prédio de uso misto) ou deixe todos.</p>
            <SeletorTipos valor={tipos} onChange={setTipos} />
          </div>
          <label className="flex items-start gap-3"><Switch checked={incluirAnuncios} onCheckedChange={setIncluirAnuncios} /><span><span className="font-medium">Incluir anúncios (pesquisa de mercado)</span><span className="block text-xs text-gray-500">Busca anúncios reais de venda num raio de 10 km e calcula o R$/m² médio da região.</span></span></label>
          <label className="flex items-start gap-3"><Switch checked={incluirValores} onCheckedChange={setIncluirValores} /><span><span className="font-medium">Incluir estudo de valores</span><span className="block text-xs text-gray-500">VGV, custo de obra, lucro, margem, permuta e valor máximo a pagar pelo terreno.</span></span></label>
          {incluirValores && (
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-sm font-medium">Valor de venda do m² privativo (opcional)</p>
              <p className="text-xs text-gray-500 mb-3">Preencha se quiser usar o seu valor. Em branco, o sistema usa a média dos anúncios{incluirAnuncios ? '' : ' (ou um valor de referência, já que os anúncios estão desligados)'}.</p>
              <div className="grid sm:grid-cols-3 gap-3">
                {([['residencial', 'Apartamentos (R$/m²)'], ['comercial', 'Lojas e salas (R$/m²)'], ['casa', 'Casas (R$/m²)']] as const).map(([k, rot]) => (
                  <div key={k} className="space-y-1"><Label className="text-xs">{rot}</Label><Input inputMode="decimal" value={precos[k]} onChange={(e) => setPrecos({ ...precos, [k]: e.target.value.replace(/[^\d]/g, '') })} placeholder={incluirAnuncios ? 'Média dos anúncios' : 'Ex.: 12000'} />{Number(precos[k]) > 0 && <p className="text-xs text-gray-500">= R$ {(precoM2Informado(Number(precos[k])) || 0).toLocaleString('pt-BR')}/m²</p>}</div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {Object.keys(estados).length > 0 && (
        <Card>
          <CardHeader><CardTitle>Andamento</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {ETAPAS.map((et) => (
              <div key={et.id} className="flex items-start gap-3">
                {icone(estados[et.id]?.e)}
                <div><p className="text-sm font-medium">{et.nome}</p>{estados[et.id]?.msg && <p className="text-xs text-gray-500">{estados[et.id]?.msg}</p>}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={executar} disabled={rodando || faltandoN > 0 || !nome || !solicitante || semCredito} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">
          {rodando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Fazer estudo completo
        </Button>
        {!lotes.length && <Button size="lg" variant="outline" onClick={abrirExemplo} disabled={rodando}>Ver estudo de exemplo (outro terreno)</Button>}
      </div>
      {!rodando && (faltandoN > 0 || !nome || !solicitante) && (
        <p className="text-sm text-red-600">Para liberar o estudo: {[!nome && 'nome do estudo', !solicitante && 'solicitante', ...descFaltando].filter(Boolean).join(' · ')}.</p>
      )}
    </div>
  );
}
