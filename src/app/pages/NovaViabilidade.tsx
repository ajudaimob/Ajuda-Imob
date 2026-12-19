import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { CheckCircle2, CircleDashed, FileText, Loader2, Sparkles, Upload, XCircle, AlertTriangle } from 'lucide-react';
import { PREMISSAS_PADRAO } from '../viabilidade/legislacao';
import { processarEstudo } from '../viabilidade/estudo';
import { consolidarPesquisa } from '../viabilidade/mercado';
import { ANUNCIOS_EXEMPLO, EXEMPLO_INGLESES } from '../viabilidade/exemplo';
import * as svc from '../viabilidade/servico';
import { SeletorTipos } from '../viabilidade/SeletorTipos';
import type { EstudoViabilidade } from '../viabilidade/tipos';

type Estado = 'pendente' | 'rodando' | 'ok' | 'aviso' | 'erro';
const ETAPAS = [
  { id: 'upload', nome: 'Enviando documentos' },
  { id: 'extrair', nome: 'Lendo consulta de viabilidade, consulta ambiental e matrícula' },
  { id: 'geoportal', nome: 'Localizando o terreno no Geoportal da Prefeitura' },
  { id: 'mercado', nome: 'Pesquisando anúncios reais num raio de 10 km' },
  { id: 'motor', nome: 'Aplicando o Plano Diretor, incentivos e outorga' },
  { id: 'parecer', nome: 'Escrevendo o parecer personalizado' },
  { id: 'salvar', nome: 'Numerando e salvando o estudo' },
] as const;

const DOCS: { tipo: svc.TipoDocumento; titulo: string; ajuda: string }[] = [
  { tipo: 'matricula', titulo: 'Matrícula atualizada', ajuda: 'Certidão de matrícula do Registro de Imóveis' },
  { tipo: 'consulta', titulo: 'Consulta de viabilidade (PMF)', ajuda: 'Consulta Automatizada para Fins de Construção emitida no site da Prefeitura' },
  { tipo: 'ambiental', titulo: 'Consulta ambiental (Floram)', ajuda: 'Consulta Ambiental Automatizada do mesmo imóvel' },
];

export function NovaViabilidade() {
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [inscricao, setInscricao] = useState('');
  const [arquivos, setArquivos] = useState<Partial<Record<svc.TipoDocumento, File>>>({});
  const [estados, setEstados] = useState<Record<string, { e: Estado; msg?: string }>>({});
  const [rodando, setRodando] = useState(false);
  const [incluirAnuncios, setIncluirAnuncios] = useState(true);
  const [incluirValores, setIncluirValores] = useState(true);
  const [tipos, setTipos] = useState<string[] | undefined>(undefined);
  const [precos, setPrecos] = useState({ residencial: '', comercial: '', casa: '' });
  const [perfil, setPerfil] = useState<Awaited<ReturnType<typeof svc.perfilUsuario>>>(null);

  useEffect(() => { svc.perfilUsuario().then(setPerfil).catch(() => setPerfil(null)); }, []);
  const etapaAtual = { id: '' };
  const marcar = (id: string, e: Estado, msg?: string) => { if (e === 'rodando') etapaAtual.id = id; setEstados((s) => ({ ...s, [id]: { e, msg } })); };

  const abrirExemplo = () => {
    const base = { ...EXEMPLO_INGLESES, codigo: 'VIA-EXEMPLO', criadoEm: new Date().toISOString().slice(0, 10), opcoes: { incluirAnuncios, incluirValores, cenarios: tipos },
      premissas: { ...EXEMPLO_INGLESES.premissas, precoM2VendaManual: Number(precos.residencial) || undefined, precoM2ComercialManual: Number(precos.comercial) || undefined, precoM2CasaManual: Number(precos.casa) || undefined } };
    const e = processarEstudo({ ...base, mercado: consolidarPesquisa(base.geoportal!.centroide!, ANUNCIOS_EXEMPLO, 10) });
    sessionStorage.setItem('viabilidade-exemplo', JSON.stringify(e));
    navigate('/dashboard/viabilidade/exemplo');
  };

  const faltando = DOCS.filter((d) => !arquivos[d.tipo]);
  const escolher = (tipo: svc.TipoDocumento, f?: File) => {
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) return alert('Envie o documento em PDF.');
    setArquivos((a) => ({ ...a, [tipo]: f }));
  };

  const executar = async () => {
    if (!nome || !solicitante) return alert('Informe o nome do estudo e o solicitante.');
    if (faltando.length) return alert(`O estudo só roda com os três documentos. Falta enviar: ${faltando.map((d) => d.titulo).join(', ')}.`);
    setRodando(true); setEstados({});
    const pasta = `${Date.now()}`;
    let estudo: EstudoViabilidade = {
      nomeEstudo: nome, solicitante, perfil: perfil?.tipoAcesso === 'profissional' ? 'profissional' : 'comum',
      responsavelTecnico: perfil?.tipoAcesso === 'profissional' ? { nome: perfil.nome, registro: perfil.registro } : undefined,
      criadoEm: new Date().toISOString(),
      premissas: { ...PREMISSAS_PADRAO, precoM2VendaManual: Number(precos.residencial) || undefined, precoM2ComercialManual: Number(precos.comercial) || undefined, precoM2CasaManual: Number(precos.casa) || undefined },
      opcoes: { incluirAnuncios, incluirValores, cenarios: tipos },
    };
    try {
      marcar('upload', 'rodando');
      const enviados = await Promise.all(DOCS.map((d) => svc.enviarDocumento(arquivos[d.tipo]!, d.tipo, pasta).then((r) => ({ tipo: d.tipo, url: r.url }))));
      marcar('upload', 'ok');

      marcar('extrair', 'rodando');
      const ext = await svc.extrairDocumentos(enviados);
      estudo = { ...estudo, consulta: ext.consulta, ambiental: ext.ambiental, matricula: ext.matricula };
      if (ext.erros?.length) throw new Error(`O estudo não pode rodar: ${ext.erros.join(' ')}`);
      marcar('extrair', 'ok');

      marcar('geoportal', 'rodando');
      const insc = estudo.consulta?.inscricaoImobiliaria || inscricao;
      try {
        const geo = await svc.consultarGeoportal(insc);
        estudo.geoportal = geo;
        marcar('geoportal', geo.encontrado ? (geo.avisos?.length ? 'aviso' : 'ok') : 'aviso', geo.avisos?.join(' '));
      } catch (e: any) { marcar('geoportal', 'aviso', `${e.message}. O estudo segue só com os documentos.`); }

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

      marcar('salvar', 'rodando');
      const salvo = await svc.salvarNovo(estudo);
      marcar('salvar', 'ok', salvo.codigo);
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
        {perfil && <Badge variant={perfil.tipoAcesso === 'profissional' ? 'default' : 'secondary'}>{perfil.tipoAcesso === 'profissional' ? 'Acesso profissional' : 'Acesso padrão'}</Badge>}
      </div>

      <Card>
        <CardHeader><CardTitle>Dados do estudo</CardTitle><CardDescription>Aparecem na capa do PDF. Todo estudo recebe um número sequencial (VIA-ano-nº).</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>Nome do estudo</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Terreno Rua Luiz Elias Daux – Ingleses" /></div>
          <div className="space-y-2"><Label>Solicitante</Label><Input value={solicitante} onChange={(e) => setSolicitante(e.target.value)} placeholder="Nome de quem pediu o estudo" /></div>
          <div className="space-y-2 sm:col-span-2"><Label>Inscrição imobiliária (opcional)</Label><Input value={inscricao} onChange={(e) => setInscricao(e.target.value)} placeholder="Lida da consulta automaticamente; preencha se quiser conferir" /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Documentos obrigatórios ({3 - faltando.length} de 3)</CardTitle><CardDescription>Sem a matrícula, a consulta de viabilidade e a consulta ambiental o estudo não roda. Os três devem ser PDFs do mesmo imóvel; o sistema confere se cada arquivo é o documento certo e se as inscrições batem.</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
          {DOCS.map((d) => (
            <label key={d.tipo} className={`border-2 border-dashed rounded-xl p-4 cursor-pointer transition hover:border-purple-400 ${arquivos[d.tipo] ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => escolher(d.tipo, e.target.files?.[0])} />
              <div className="flex items-center gap-2 font-medium">{arquivos[d.tipo] ? <FileText className="w-5 h-5 text-green-600" /> : <Upload className="w-5 h-5 text-gray-400" />}{d.titulo}<span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-red-600">{arquivos[d.tipo] ? '' : 'Obrigatório'}</span></div>
              <p className="text-xs text-gray-500 mt-2">{arquivos[d.tipo]?.name || d.ajuda}</p>
            </label>
          ))}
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
                  <div key={k} className="space-y-1"><Label className="text-xs">{rot}</Label><Input type="number" min={0} value={precos[k]} onChange={(e) => setPrecos({ ...precos, [k]: e.target.value })} placeholder={incluirAnuncios ? 'Média dos anúncios' : 'Referência'} /></div>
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
        <Button size="lg" onClick={executar} disabled={rodando || faltando.length > 0 || !nome || !solicitante} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">
          {rodando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Fazer estudo completo
        </Button>
        <Button size="lg" variant="outline" onClick={abrirExemplo} disabled={rodando}>Ver estudo de exemplo (Ingleses)</Button>
      </div>
      {!rodando && (faltando.length > 0 || !nome || !solicitante) && (
        <p className="text-sm text-red-600">Para liberar o estudo: {[!nome && 'nome do estudo', !solicitante && 'solicitante', ...faltando.map((d) => d.titulo.toLowerCase())].filter(Boolean).join(' · ')}.</p>
      )}
    </div>
  );
}
