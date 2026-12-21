// Nova avaliação: imóvel no mapa + matrícula ou contrato de compra e venda + características + solicitante → pesquisa de anúncios (10 km),
// cálculo pela NBR 14653-2 e PTAM assinado pelo corretor que está fazendo a avaliação.
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { BadgeDollarSign, BadgeCheck, Camera, ImagePlus, PenLine, CheckCircle2, CircleDashed, FileText, Loader2, Map as MapaIcone, MapPin, Upload, X, XCircle } from 'lucide-react';
import { useAcesso } from '../acesso/acesso';
import { minhaMarca, prepararImagem, salvarMinhaMarca, type MarcaUsuario } from '../viabilidade/marca';
import { calcularAvaliacao } from '../avaliacao/calculo';
import * as av from '../avaliacao/servico';
import { APARENCIA_PADRAO, SeletorAparencia } from '../avaliacao/SeletorAparencia';
import { CONSERVACAO, DIFERENCIAIS, FINALIDADES, PADRAO, PROFISSOES, TIPOS_IMOVEL, type Aparencia, type Avaliacao, type CaracteristicasImovel, type TipoImovel } from '../avaliacao/tipos';

type LoteAvaliacao = { inscricao: string; endereco?: string; bairro?: string; area?: number; aneis?: [number, number][][]; ponto?: { lon: number; lat: number } | null };
type Etapa = { id: string; nome: string; estado: 'pendente' | 'rodando' | 'ok' | 'erro'; detalhe?: string };

const numero = (s: string) => { const v = Number(String(s).replace(/\./g, '').replace(',', '.')); return Number.isFinite(v) && s.trim() !== '' ? v : undefined; };
const sel = 'w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm';

function pastaNova() { return `avaliacao-${Date.now()}`; }

export function NovaAvaliacao() {
  const navigate = useNavigate();
  const local = useLocation();
  const { acesso } = useAcesso();
  const cobra = !!acesso && !acesso.legado && !acesso.isento && !acesso.is_admin;
  const pix = !!acesso?.cobranca_pix_ativa;
  const avEmDia = acesso?.avaliacao_em_dia ?? acesso?.pagamento_em_dia;
  const testeAv = acesso?.teste_avaliacao_disponivel ?? acesso?.teste_disponivel;
  const semCredito = cobra && !avEmDia && !testeAv;
  const [lote] = useState<LoteAvaliacao | null>(() => {
    const doEstado = (local.state as any)?.lote as LoteAvaliacao | undefined;
    if (doEstado) return doEstado;
    try { return JSON.parse(sessionStorage.getItem('avaliacao-lote') || 'null'); } catch { return null; }
  });
  // a mesma pasta (referência de cobrança) vale enquanto a pessoa estiver nesta avaliação
  const [pasta] = useState(() => { const k = `avaliacao-pasta-${lote?.inscricao || ''}`; const v = sessionStorage.getItem(k) || pastaNova(); sessionStorage.setItem(k, v); return v; });
  const [marca, setMarca] = useState<MarcaUsuario | null>(null);
  useEffect(() => { minhaMarca().then(setMarca).catch(() => null); }, []);

  const [tipo, setTipo] = useState<TipoImovel>('apartamento');
  const [endereco, setEndereco] = useState(lote?.endereco || '');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState(lote?.bairro || '');
  const [area, setArea] = useState('');
  const [areaTotal, setAreaTotal] = useState('');
  const [dorm, setDorm] = useState(''); const [suites, setSuites] = useState(''); const [banheiros, setBanheiros] = useState('');
  const [vagas, setVagas] = useState(''); const [andar, setAndar] = useState(''); const [idade, setIdade] = useState('');
  const [conservacao, setConservacao] = useState<CaracteristicasImovel['conservacao']>();
  const [padrao, setPadrao] = useState<CaracteristicasImovel['padrao']>();
  const [diferenciais, setDiferenciais] = useState<string[]>([]);
  const [descricao, setDescricao] = useState('');
  const [pretendido, setPretendido] = useState('');
  const [solic, setSolic] = useState({ nome: '', documento: '', telefone: '', email: '' });
  const [finalidade, setFinalidade] = useState(FINALIDADES[0]);
  const [dataVistoria, setDataVistoria] = useState(new Date().toISOString().slice(0, 10));
  // avaliador: dados que saem no parecer (vêm de "Minha marca" e voltam para lá ao gerar)
  const [avl, setAvl] = useState<MarcaUsuario>({});
  const [cnai, setCnai] = useState('');
  const [tipoRegistro, setTipoRegistro] = useState<'CNAI' | 'CRECI'>('CNAI');
  const [art, setArt] = useState('');
  const [msgArq, setMsgArq] = useState('');
  useEffect(() => {
    if (!marca) return;
    setAvl((x) => ({ ...marca, ...x }));
    if (!cnai) {
      if (marca.cnai) { setTipoRegistro('CNAI'); setCnai(marca.cnai); }
      else if (marca.registro && (marca.profissao || 'corretor') === 'corretor') { setTipoRegistro('CRECI'); setCnai(marca.registro.replace(/^\s*CRECI[\s/:-]*/i, '')); }
    }
  }, [marca]); // eslint-disable-line react-hooks/exhaustive-deps
  const [aparencia, setAparencia] = useState<Aparencia>(APARENCIA_PADRAO);
  useEffect(() => { if (marca?.aparencia) setAparencia(marca.aparencia); }, [marca]);
  const profissao = avl.profissao || 'corretor';
  const prof = PROFISSOES.find((p) => p.id === profissao)!;
  const campoAvl = (k: keyof MarcaUsuario, v: string) => setAvl((x) => ({ ...x, [k]: v }));
  const lerArquivo = (f: File) => new Promise<string>((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(f); });
  async function enviarCarteira(f?: File) {
    if (!f) return; setMsgArq('');
    if (f.size > 3 * 1024 * 1024) { setMsgArq('A carteira deve ter até 3 MB.'); return; }
    try { campoAvl('carteira', f.type.startsWith('image/') ? await av.prepararFoto(f) : await lerArquivo(f)); } catch (e: any) { setMsgArq(e.message); }
  }
  async function enviarLogo(f?: File) {
    if (!f) return; setMsgArq('');
    try { campoAvl('logo', await prepararImagem(f, 900, 360, true)); } catch (e: any) { setMsgArq(e.message); }
  }
  const [observacoes, setObservacoes] = useState('');
  const [fotos, setFotos] = useState<{ url: string; legenda?: string }[]>([]);
  const [arqMatricula, setArqMatricula] = useState<File | null>(null);
  const [matricula, setMatricula] = useState<Avaliacao['matricula']>();
  const [possuiMatricula, setPossuiMatricula] = useState<boolean | null>(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const rodando = etapas.some((e) => e.estado === 'rodando');
  const terreno = tipo === 'terreno';
  const rotArea = terreno ? 'Área do terreno (m²)' : /casa|galp/.test(tipo) ? 'Área construída (m²)' : 'Área privativa (m²)';

  // lê a matrícula assim que ela é escolhida: preenche área, endereço e tipo
  async function escolherMatricula(f: File | null) {
    setArqMatricula(f); setMatricula(undefined); setErro('');
    if (!f) return;
    setLendo(true);
    try {
      const r = await av.lerMatricula(f, pasta);
      const m = r.matricula; setMatricula(m);
      if (m) {
        const t = (m.tipoImovel || '').toLowerCase();
        if (/apart/.test(t)) setTipo('apartamento'); else if (/casa/.test(t)) setTipo('casa'); else if (/sala/.test(t)) setTipo('sala comercial'); else if (/loja/.test(t)) setTipo('loja'); else if (/terreno|lote/.test(t)) setTipo('terreno'); else if (/galp/.test(t)) setTipo('galpão');
        const priv = m.areaPrivativa || (/terreno|lote/.test(t) ? m.area : undefined);
        if (priv && !area) setArea(String(priv).replace('.', ','));
        if (m.areaTotal && !areaTotal) setAreaTotal(String(m.areaTotal).replace('.', ','));
        if (m.unidade && !complemento) setComplemento(m.unidade);
        if (!endereco && m.endereco) setEndereco(m.endereco);
      }
    } catch (e: any) { setErro(e.message); setArqMatricula(null); } finally { setLendo(false); }
  }

  async function addFotos(lista: FileList | null) {
    if (!lista) return;
    const novas: { url: string }[] = [];
    for (const f of Array.from(lista).slice(0, 12 - fotos.length)) { try { novas.push({ url: await av.prepararFoto(f) }); } catch { /* ignora a que não abriu */ } }
    setFotos((x) => [...x, ...novas]);
  }

  const faltando = useMemo(() => {
    const f: string[] = [];
    if (!lote?.ponto) f.push('localização no mapa');
    if (possuiMatricula === null) f.push('informar se o imóvel tem matrícula');
    else if (possuiMatricula && (!arqMatricula || !matricula)) f.push('matrícula do imóvel');
    if (!numero(area)) f.push(rotArea.toLowerCase());
    if (!endereco.trim()) f.push('endereço');
    if (!solic.nome.trim()) f.push('nome do solicitante');
    if (!avl.nome?.trim()) f.push('nome do avaliador');
    if (!avl.registro?.trim()) f.push(`nº do ${prof.registro}`);
    if (!avl.carteira) f.push('carteira profissional do avaliador');
    return f;
  }, [lote, possuiMatricula, arqMatricula, matricula, area, endereco, solic.nome, rotArea, avl, prof]);

  const marcar = (id: string, estado: Etapa['estado'], detalhe?: string) => setEtapas((l) => l.map((e) => (e.id === id ? { ...e, estado, detalhe } : e)));

  async function gerar() {
    if (faltando.length || !lote?.ponto) return;
    setErro('');
    setEtapas([
      { id: 'pesquisa', nome: 'Buscando anúncios parecidos num raio de 10 km', estado: 'pendente' },
      { id: 'calculo', nome: 'Homogeneizando e calculando (NBR 14653-2)', estado: 'pendente' },
      { id: 'salvar', nome: 'Salvando a avaliação', estado: 'pendente' },
    ]);
    const a: Avaliacao = {
      criadoEm: new Date().toISOString(), modelo: prof.modelo, finalidade,
      objetivo: `Determinar o valor de mercado para venda do imóvel descrito, para fins de ${finalidade.toLowerCase()}.`,
      solicitante: { nome: solic.nome.trim(), documento: solic.documento.trim() || undefined, telefone: solic.telefone.trim() || undefined, email: solic.email.trim() || undefined },
      imovel: {
        tipo, endereco: endereco.trim(), complemento: complemento.trim() || undefined, bairro: bairro.trim() || undefined, cidade: 'Florianópolis', inscricao: lote.inscricao,
        area: numero(area)!, areaTotal: numero(areaTotal), areaTerreno: terreno ? numero(area) : lote.area,
        dormitorios: numero(dorm), suites: numero(suites), banheiros: numero(banheiros), vagas: numero(vagas), andar: numero(andar), idade: numero(idade),
        conservacao, padrao, diferenciais, descricao: descricao.trim() || undefined,
      },
      localizacao: lote.ponto, aneisLote: lote.aneis, matricula, possuiMatricula: possuiMatricula ?? undefined, fotos, valorPretendido: numero(pretendido),
      dataVistoria, amostras: [], raioKm: 10, responsavel: { profissao, cnai: profissao === 'corretor' ? cnai.trim() || undefined : undefined, tipoRegistro, art: profissao !== 'corretor' ? art.trim() || undefined : undefined }, observacoes: observacoes.trim() || undefined,
      aparencia,
      marca: { ...avl, profissao, aparencia, cnai: profissao === 'corretor' && tipoRegistro === 'CNAI' ? cnai.trim() || avl.cnai : avl.cnai },
    };
    // os dados do avaliador ficam guardados para as próximas avaliações
    salvarMinhaMarca({ ...(marca || {}), ...a.marca }).then(() => setMarca(a.marca!)).catch(() => null);
    try {
      marcar('pesquisa', 'rodando');
      const p = await av.pesquisarComparaveis(a, pasta);
      a.amostras = p.amostras; a.dataPesquisa = p.dataPesquisa;
      marcar('pesquisa', 'ok', `${p.amostras.length} anúncio(s) encontrado(s)`);
      marcar('calculo', 'rodando');
      a.resultado = calcularAvaliacao(a);
      marcar('calculo', 'ok', a.resultado.valorMercado ? `${a.resultado.amostrasUsadas} comparáveis · ${a.resultado.valorMercado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}` : 'poucos comparáveis: complete na próxima tela');
      marcar('salvar', 'rodando');
      if (p.teste) {
        av.guardarTeste({ ...a, modoTeste: true });
        marcar('salvar', 'ok', 'Avaliação teste pronta para ver');
        navigate('/dashboard/avaliacao/teste');
        return;
      }
      const salva = await av.salvarNova(a, pasta);
      sessionStorage.removeItem(`avaliacao-pasta-${lote.inscricao}`); sessionStorage.removeItem('avaliacao-lote');
      marcar('salvar', 'ok', salva.codigo);
      navigate(`/dashboard/avaliacao/${salva.id}`);
    } catch (e: any) {
      setEtapas((l) => l.map((x) => (x.estado === 'rodando' ? { ...x, estado: 'erro', detalhe: e.message } : x)));
      setErro(e.message);
    }
  }

  const num = (rot: string, v: string, set: (s: string) => void, ph = '') => (
    <div className="space-y-1.5"><Label>{rot}</Label><Input inputMode="decimal" value={v} onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, ''))} placeholder={ph} /></div>
  );

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Nova avaliação</h1>
          <p className="text-gray-500 mt-1">Avaliação pronta em minutos: pesquisa de anúncios num raio de 10 km e cálculo pela NBR 14653-2. PTAM para corretores (Resolução COFECI 1.066/2007) ou laudo para engenheiros e arquitetos, com a sua marca, assinatura e carteira profissional.</p>
        </div>
        <Badge variant="secondary" className="gap-1"><BadgeDollarSign className="w-3.5 h-3.5" />Florianópolis/SC</Badge>
      </div>

      {cobra && (
        <div className={`rounded-xl border p-4 flex flex-wrap items-center gap-3 text-sm ${semCredito ? 'border-red-200 bg-red-50' : 'border-purple-200 bg-purple-50'}`}>
          <p className="flex-1 min-w-[260px]">
            {semCredito ? (pix ? <><b>Você não tem créditos de avaliação.</b> Compre uma avaliação avulsa (R$ 100) ou um pacote para continuar.</> : <><b>Seus créditos de avaliação acabaram.</b> Fale com o administrador do sistema para continuar.</>)
              : testeAv && !avEmDia ? <><b>Sua primeira avaliação é grátis para ver.</b> O resultado completo aparece na tela; para salvar e baixar o PDF, é preciso comprar uma avaliação.</>
              : <>Você tem <b>{acesso!.creditos_avaliacoes ?? 0} crédito(s) de avaliação</b>. Esta avaliação usa 1 crédito.</>}
          </p>
          {pix && <Button size="sm" variant={semCredito ? 'default' : 'outline'} onClick={() => navigate('/dashboard/meu-plano')}>{semCredito ? 'Comprar créditos' : 'Ver planos'}</Button>}
        </div>
      )}

      {/* 1. mapa */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div><CardTitle className="flex items-center gap-2"><MapPin className="w-5 h-5 text-purple-600" />1. Onde fica o imóvel</CardTitle>
            <CardDescription>Escolha o lote no mapa da Prefeitura. Para apartamento ou sala, clique no prédio.</CardDescription></div>
          <Button variant={lote ? 'outline' : 'default'} size="sm" className="gap-2" onClick={() => navigate('/dashboard/mapa-viabilidade?para=avaliacao')}><MapaIcone className="w-4 h-4" />{lote ? 'Alterar no mapa' : 'Escolher no mapa'}</Button>
        </CardHeader>
        {lote && <CardContent className="text-sm text-gray-700"><b>{lote.endereco || lote.inscricao}</b>{lote.bairro ? ` · ${lote.bairro}` : ''} · inscrição {lote.inscricao}{lote.area ? ` · lote de ${lote.area.toLocaleString('pt-BR')} m²` : ''}</CardContent>}
      </Card>

      {/* 2. matrícula */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5 text-purple-600" />2. Documento do imóvel</CardTitle>
          <CardDescription>O imóvel possui matrícula no Registro de Imóveis?</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={possuiMatricula === true ? 'default' : 'outline'} onClick={() => setPossuiMatricula(true)}>Sim, possui matrícula</Button>
            <Button type="button" variant={possuiMatricula === false ? 'default' : 'outline'} onClick={() => setPossuiMatricula(false)}>Não possui matrícula</Button>
          </div>
          {possuiMatricula === false && (
            <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">O PTAM vai registrar como ressalva que o imóvel não possui matrícula no Registro de Imóveis. Se tiver, envie o contrato (promessa ou escritura) de compra e venda: ele ajuda a identificar o imóvel e os compradores. É opcional.</p>
          )}
          {possuiMatricula !== null && <>
          <label className="flex items-center gap-3 rounded-xl border-2 border-dashed p-4 cursor-pointer hover:bg-purple-50/50">
            {lendo ? <Loader2 className="w-5 h-5 animate-spin text-purple-600" /> : matricula ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <Upload className="w-5 h-5 text-gray-400" />}
            <span className="text-sm flex-1">{lendo ? 'Lendo o documento…' : arqMatricula ? arqMatricula.name : possuiMatricula ? 'Clique para escolher o PDF da certidão de matrícula (ou do contrato de compra e venda)' : 'Clique para escolher o PDF do contrato de compra e venda (opcional)'}</span>
            <input type="file" accept="application/pdf" className="hidden" disabled={lendo} onChange={(e) => escolherMatricula(e.target.files?.[0] || null)} />
          </label>
          {matricula && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm space-y-1">
              {matricula.origem === 'contrato'
                ? <p><b>Contrato de compra e venda</b>{matricula.dataContrato ? ` · ${matricula.dataContrato}` : ''}{matricula.numero ? ` · matrícula ${matricula.numero}` : ''}</p>
                : <p><b>Matrícula {matricula.numero || '-'}</b>{matricula.cartorio ? ` · ${matricula.cartorio}` : ''}</p>}
              {matricula.proprietarios?.length ? <p>{matricula.origem === 'contrato' ? 'Comprador(es)' : 'Proprietário(s)'}: {matricula.proprietarios.map((p) => p.nome).join('; ')}</p> : null}
              {matricula.vendedores?.length ? <p>Vendedor(es): {matricula.vendedores.map((p) => p.nome).join('; ')}</p> : null}
              <p className="text-gray-600">{[matricula.areaPrivativa && `privativa ${matricula.areaPrivativa} m²`, matricula.areaTotal && `total ${matricula.areaTotal} m²`, matricula.area && `área ${matricula.area} m²`].filter(Boolean).join(' · ')}</p>
              {matricula.onusAtivos?.length ? <p className="text-amber-700">Ônus ativos: {matricula.onusAtivos.join('; ')}</p> : matricula.origem === 'contrato' ? <p className="text-amber-700">Contrato não mostra ônus registrados; o parecer vai ressalvar que a certidão não foi conferida.</p> : <p className="text-green-700">Sem ônus ativos identificados.</p>}
            </div>
          )}
          </>}
        </CardContent>
      </Card>

      {/* 3. características */}
      <Card>
        <CardHeader><CardTitle>3. Características do imóvel</CardTitle><CardDescription>Quanto mais completo, maior o grau de fundamentação da avaliação.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {TIPOS_IMOVEL.map((t) => <Button key={t.id} type="button" size="sm" variant={tipo === t.id ? 'default' : 'outline'} onClick={() => setTipo(t.id)}>{t.nome}</Button>)}
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5 sm:col-span-2"><Label>Endereço</Label><Input value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número" /></div>
            <div className="space-y-1.5"><Label>Complemento</Label><Input value={complemento} onChange={(e) => setComplemento(e.target.value)} placeholder="Apto 302, bloco B" /></div>
            <div className="space-y-1.5"><Label>Bairro</Label><Input value={bairro} onChange={(e) => setBairro(e.target.value)} /></div>
            {num(rotArea, area, setArea, 'Ex.: 72,5')}
            {!terreno && num('Área total (m²)', areaTotal, setAreaTotal, 'opcional')}
            {!terreno && <>
              {num('Dormitórios', dorm, setDorm)}{num('Suítes', suites, setSuites)}{num('Banheiros', banheiros, setBanheiros)}
              {num('Vagas de garagem', vagas, setVagas)}{num('Andar', andar, setAndar)}{num('Idade aparente (anos)', idade, setIdade)}
              <div className="space-y-1.5"><Label>Estado de conservação</Label><select className={sel} value={conservacao || ''} onChange={(e) => setConservacao((e.target.value || undefined) as any)}><option value="">Escolha</option>{CONSERVACAO.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="space-y-1.5"><Label>Padrão construtivo</Label><select className={sel} value={padrao || ''} onChange={(e) => setPadrao((e.target.value || undefined) as any)}><option value="">Escolha</option>{PADRAO.map((c) => <option key={c}>{c}</option>)}</select></div>
            </>}
            {num('Valor pretendido pelo proprietário (R$)', pretendido, setPretendido, 'opcional')}
          </div>
          <div className="flex flex-wrap gap-2">
            {DIFERENCIAIS.map((d) => { const on = diferenciais.includes(d); return <button key={d} type="button" onClick={() => setDiferenciais((l) => (on ? l.filter((x) => x !== d) : [...l, d]))} className={`text-xs rounded-full border px-3 py-1.5 ${on ? 'bg-purple-600 text-white border-purple-600' : 'hover:bg-gray-50'}`}>{d}</button>; })}
          </div>
          <div className="space-y-1.5"><Label>Vistoria: acabamentos, benfeitorias, vista, insolação, entorno</Label><Textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: piso porcelanato, armários planejados na cozinha e dormitórios, sol da manhã, vista parcial para o mar, prédio com piscina e salão de festas." /></div>
        </CardContent>
      </Card>

      {/* 4. fotos */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Camera className="w-5 h-5 text-purple-600" />4. Fotos da vistoria</CardTitle><CardDescription>Entram no relatório fotográfico (recomendado pelo COFECI). Até 12 fotos.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {fotos.map((f, i) => (
              <div key={i} className="relative aspect-square rounded-lg overflow-hidden border">
                <img src={f.url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                <button className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5" onClick={() => setFotos((l) => l.filter((_, k) => k !== i))} aria-label="Tirar foto"><X className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            {fotos.length < 12 && (
              <label className="aspect-square rounded-lg border-2 border-dashed flex flex-col items-center justify-center text-xs text-gray-500 cursor-pointer hover:bg-purple-50/50">
                <Camera className="w-5 h-5 mb-1" />Adicionar
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFotos(e.target.files)} />
              </label>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 5. solicitante */}
      <Card>
        <CardHeader><CardTitle>5. Solicitante e finalidade</CardTitle><CardDescription>Quem pediu a avaliação. Aparece na capa e na identificação do parecer.</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5"><Label>Nome do solicitante</Label><Input value={solic.nome} onChange={(e) => setSolic({ ...solic, nome: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>CPF ou CNPJ</Label><Input value={solic.documento} onChange={(e) => setSolic({ ...solic, documento: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Telefone</Label><Input value={solic.telefone} onChange={(e) => setSolic({ ...solic, telefone: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>E-mail</Label><Input type="email" value={solic.email} onChange={(e) => setSolic({ ...solic, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Finalidade</Label><select className={sel} value={finalidade} onChange={(e) => setFinalidade(e.target.value)}>{FINALIDADES.map((f) => <option key={f}>{f}</option>)}</select></div>
          <div className="space-y-1.5"><Label>Data da vistoria</Label><Input type="date" value={dataVistoria} onChange={(e) => setDataVistoria(e.target.value)} /></div>
        </CardContent>
      </Card>

      {/* 6. avaliador */}
      <Card className="border-purple-200">
        <CardHeader><CardTitle className="flex items-center gap-2"><BadgeCheck className="w-5 h-5 text-purple-600" />6. Avaliador responsável</CardTitle>
          <CardDescription>A avaliação sai em seu nome, com seus dados, sua logomarca, sua assinatura e a sua carteira profissional anexada. Eles ficam guardados para as próximas.</CardDescription></CardHeader>
        <CardContent className="space-y-5 text-sm">
          <div className="flex flex-wrap gap-2">
            {PROFISSOES.map((p) => (
              <button key={p.id} type="button" onClick={() => campoAvl('profissao', p.id)} className={`rounded-xl border px-4 py-2.5 text-left ${profissao === p.id ? 'border-purple-600 bg-purple-50 ring-1 ring-purple-600' : 'hover:bg-gray-50'}`}>
                <p className="font-semibold">{p.nome}</p><p className="text-xs text-gray-500">{p.registro} · emite {p.documento}</p>
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5"><Label>Nome completo</Label><Input value={avl.nome || ''} onChange={(e) => campoAvl('nome', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>CPF</Label><Input value={avl.cpf || ''} onChange={(e) => campoAvl('cpf', e.target.value)} placeholder="000.000.000-00" /></div>
            <div className="space-y-1.5"><Label>Nº do {prof.registro}</Label><Input value={avl.registro || ''} onChange={(e) => campoAvl('registro', e.target.value)} placeholder={profissao === 'corretor' ? 'CRECI/SC 12345-F' : profissao === 'engenheiro' ? 'CREA-SC 000000-0' : 'CAU A00000-0'} /></div>
            {profissao === 'corretor' ? (
              <div className="space-y-1.5"><Label>Registro de avaliador</Label>
                <div className="flex gap-2">
                  <div className="flex rounded-md border overflow-hidden shrink-0">{(['CNAI', 'CRECI'] as const).map((k) => <button key={k} type="button" onClick={() => setTipoRegistro(k)} className={`px-3 text-sm ${tipoRegistro === k ? 'bg-purple-600 text-white' : 'bg-white hover:bg-gray-50'}`}>{k}</button>)}</div>
                  <Input value={cnai} onChange={(e) => setCnai(e.target.value)} placeholder={tipoRegistro === 'CNAI' ? 'Nº do CNAI' : 'Nº do CRECI'} />
                </div></div>
            ) : (
              <div className="space-y-1.5"><Label>Nº da {profissao === 'engenheiro' ? 'ART' : 'RRT'} (opcional)</Label><Input value={art} onChange={(e) => setArt(e.target.value)} /></div>
            )}
            <div className="space-y-1.5"><Label>Imobiliária / empresa</Label><Input value={avl.empresa || ''} onChange={(e) => campoAvl('empresa', e.target.value)} placeholder="Opcional" /></div>
            <div className="space-y-1.5"><Label>Telefone</Label><Input value={avl.telefone || ''} onChange={(e) => campoAvl('telefone', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>E-mail</Label><Input value={avl.email || ''} onChange={(e) => campoAvl('email', e.target.value)} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Endereço profissional</Label><Input value={avl.enderecoProfissional || ''} onChange={(e) => campoAvl('enderecoProfissional', e.target.value)} /></div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            {/* carteira (obrigatória) */}
            <div className={`rounded-xl border-2 p-4 space-y-2 ${avl.carteira ? 'border-green-300 bg-green-50/50' : 'border-dashed border-purple-300'}`}>
              <p className="font-semibold flex items-center gap-1.5">{avl.carteira ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <FileText className="w-4 h-4 text-purple-600" />}Carteira profissional <span className="text-red-600">*</span></p>
              <p className="text-xs text-gray-500">{profissao === 'corretor' ? 'CRECI ou CNAI' : profissao === 'engenheiro' ? 'Carteira do CREA' : 'Carteira do CAU'} em PDF ou foto. Sai anexada no arquivo da avaliação.</p>
              {avl.carteira && !avl.carteira.startsWith('data:application/pdf') && <img src={avl.carteira} alt="Carteira" className="max-h-28 rounded border" />}
              {avl.carteira?.startsWith('data:application/pdf') && <p className="text-xs text-green-700">PDF da carteira enviado.</p>}
              <label className="inline-flex"><input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => enviarCarteira(e.target.files?.[0])} />
                <span className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-xs cursor-pointer hover:bg-gray-50"><Upload className="w-3.5 h-3.5" />{avl.carteira ? 'Trocar' : 'Enviar carteira'}</span></label>
            </div>
            {/* logomarca */}
            <div className={`rounded-xl border p-4 space-y-2 ${avl.logo ? 'border-green-300 bg-green-50/50' : ''}`}>
              <p className="font-semibold flex items-center gap-1.5"><ImagePlus className="w-4 h-4 text-purple-600" />Sua logomarca</p>
              <p className="text-xs text-gray-500">Sai na capa e no topo de todas as páginas. PNG ou JPG.</p>
              {avl.logo && <div className="rounded border bg-white p-2 flex justify-center"><img src={avl.logo} alt="Logomarca" className="max-h-14" /></div>}
              <div className="flex gap-2">
                <label className="inline-flex"><input type="file" accept="image/*" className="hidden" onChange={(e) => enviarLogo(e.target.files?.[0])} />
                  <span className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-xs cursor-pointer hover:bg-gray-50"><Upload className="w-3.5 h-3.5" />{avl.logo ? 'Trocar' : 'Enviar logomarca'}</span></label>
                {avl.logo && <Button size="sm" variant="ghost" className="h-7 text-xs text-red-600" onClick={() => campoAvl('logo', '')}>Tirar</Button>}
              </div>
            </div>
            {/* assinatura */}
            <div className={`rounded-xl border p-4 space-y-2 ${avl.assinatura ? 'border-green-300 bg-green-50/50' : ''}`}>
              <p className="font-semibold flex items-center gap-1.5"><PenLine className="w-4 h-4 text-purple-600" />Sua assinatura</p>
              <p className="text-xs text-gray-500">Desenhada na tela ou foto da assinatura, em "Minha marca e assinatura".</p>
              {avl.assinatura ? <div className="rounded border bg-white p-2 flex justify-center"><img src={avl.assinatura} alt="Assinatura" className="max-h-12" /></div> : <p className="text-xs text-amber-700">Sem assinatura: o PDF sai com a linha para assinar à mão.</p>}
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => navigate('/dashboard/minha-marca')}>{avl.assinatura ? 'Trocar assinatura' : 'Cadastrar assinatura'}</Button>
            </div>
          </div>
          {msgArq && <p className="text-sm text-red-600">{msgArq}</p>}
          <div className="space-y-1.5"><Label>Observações para o parecer (opcional)</Label><Textarea rows={2} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} /></div>
          <p className="text-xs text-gray-500">Depois da pesquisa, você vê os anúncios e o valor indicado pela amostra e informa o <b>valor final da sua avaliação</b>, que é o que vai no documento.</p>
        </CardContent>
      </Card>

      {/* 7. aparência */}
      <Card>
        <CardHeader><CardTitle>7. Aparência do documento</CardTitle><CardDescription>Escolha o modelo e as cores do PDF. Fica guardado para as próximas avaliações, e dá para trocar depois na tela da avaliação.</CardDescription></CardHeader>
        <CardContent><SeletorAparencia valor={aparencia} onChange={setAparencia} /></CardContent>
      </Card>

      {erro && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erro}</div>}
      {etapas.length > 0 && (
        <Card><CardContent className="p-4 space-y-2">
          {etapas.map((e) => (
            <div key={e.id} className="flex items-center gap-2 text-sm">
              {e.estado === 'rodando' ? <Loader2 className="w-4 h-4 animate-spin text-purple-600" /> : e.estado === 'ok' ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : e.estado === 'erro' ? <XCircle className="w-4 h-4 text-red-600" /> : <CircleDashed className="w-4 h-4 text-gray-300" />}
              <span>{e.nome}</span>{e.detalhe && <span className="text-gray-500">– {e.detalhe}</span>}
            </div>
          ))}
          {rodando && <p className="text-xs text-gray-500">A pesquisa de anúncios leva de 1 a 3 minutos.</p>}
        </CardContent></Card>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600" disabled={!!faltando.length || rodando || lendo || semCredito} onClick={gerar}>
          {rodando ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeDollarSign className="w-4 h-4" />}Gerar avaliação
        </Button>
        {faltando.length > 0 && <span className="text-sm text-gray-500">Falta: {faltando.join(', ')}.</span>}
      </div>
    </div>
  );
}
