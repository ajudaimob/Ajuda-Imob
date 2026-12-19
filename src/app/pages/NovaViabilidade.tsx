import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { CheckCircle2, CircleDashed, FileText, Loader2, Sparkles, Upload, XCircle, AlertTriangle } from 'lucide-react';
import { PREMISSAS_PADRAO } from '../viabilidade/legislacao';
import { processarEstudo } from '../viabilidade/estudo';
import { consolidarPesquisa } from '../viabilidade/mercado';
import { ANUNCIOS_EXEMPLO, EXEMPLO_INGLESES } from '../viabilidade/exemplo';
import * as svc from '../viabilidade/servico';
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
  { tipo: 'consulta', titulo: 'Consulta de viabilidade (PMF)', ajuda: 'Consulta Automatizada para Fins de Construção emitida no site da Prefeitura' },
  { tipo: 'ambiental', titulo: 'Consulta ambiental (Floram)', ajuda: 'Consulta Ambiental Automatizada do mesmo imóvel' },
  { tipo: 'matricula', titulo: 'Matrícula atualizada', ajuda: 'Certidão de matrícula do Registro de Imóveis' },
];

export function NovaViabilidade() {
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [inscricao, setInscricao] = useState('');
  const [arquivos, setArquivos] = useState<Partial<Record<svc.TipoDocumento, File>>>({});
  const [estados, setEstados] = useState<Record<string, { e: Estado; msg?: string }>>({});
  const [rodando, setRodando] = useState(false);
  const [perfil, setPerfil] = useState<Awaited<ReturnType<typeof svc.perfilUsuario>>>(null);

  useEffect(() => { svc.perfilUsuario().then(setPerfil).catch(() => setPerfil(null)); }, []);
  const etapaAtual = { id: '' };
  const marcar = (id: string, e: Estado, msg?: string) => { if (e === 'rodando') etapaAtual.id = id; setEstados((s) => ({ ...s, [id]: { e, msg } })); };

  const abrirExemplo = () => {
    const base = { ...EXEMPLO_INGLESES, codigo: 'VIA-EXEMPLO', criadoEm: new Date().toISOString().slice(0, 10) };
    const e = processarEstudo({ ...base, mercado: consolidarPesquisa(base.geoportal!.centroide!, ANUNCIOS_EXEMPLO, 10) });
    sessionStorage.setItem('viabilidade-exemplo', JSON.stringify(e));
    navigate('/dashboard/viabilidade/exemplo');
  };

  const executar = async () => {
    if (!nome || !solicitante) return alert('Informe o nome do estudo e o solicitante.');
    if (!arquivos.consulta || !arquivos.ambiental || !arquivos.matricula) return alert('Envie os três documentos: consulta de viabilidade, consulta ambiental e matrícula.');
    setRodando(true); setEstados({});
    const pasta = `${Date.now()}`;
    let estudo: EstudoViabilidade = {
      nomeEstudo: nome, solicitante, perfil: perfil?.tipoAcesso === 'profissional' ? 'profissional' : 'comum',
      responsavelTecnico: perfil?.tipoAcesso === 'profissional' ? { nome: perfil.nome, registro: perfil.registro } : undefined,
      criadoEm: new Date().toISOString(), premissas: { ...PREMISSAS_PADRAO },
    };
    try {
      marcar('upload', 'rodando');
      const enviados = await Promise.all(DOCS.map((d) => svc.enviarDocumento(arquivos[d.tipo]!, d.tipo, pasta).then((r) => ({ tipo: d.tipo, url: r.url }))));
      marcar('upload', 'ok');

      marcar('extrair', 'rodando');
      const ext = await svc.extrairDocumentos(enviados);
      estudo = { ...estudo, consulta: ext.consulta, ambiental: ext.ambiental, matricula: ext.matricula };
      marcar('extrair', ext.erros.length ? 'aviso' : 'ok', ext.erros.join(' '));

      marcar('geoportal', 'rodando');
      const insc = estudo.consulta?.inscricaoImobiliaria || inscricao;
      try {
        const geo = await svc.consultarGeoportal(insc);
        estudo.geoportal = geo;
        marcar('geoportal', geo.encontrado ? (geo.avisos?.length ? 'aviso' : 'ok') : 'aviso', geo.avisos?.join(' '));
      } catch (e: any) { marcar('geoportal', 'aviso', `${e.message}. O estudo segue só com os documentos.`); }

      marcar('mercado', 'rodando');
      try {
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
        <CardHeader><CardTitle>Documentos</CardTitle><CardDescription>Os três são obrigatórios e devem ser do mesmo imóvel. O sistema confere as inscrições e avisa se não baterem.</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
          {DOCS.map((d) => (
            <label key={d.tipo} className={`border-2 border-dashed rounded-xl p-4 cursor-pointer transition hover:border-purple-400 ${arquivos[d.tipo] ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setArquivos((a) => ({ ...a, [d.tipo]: f })); }} />
              <div className="flex items-center gap-2 font-medium">{arquivos[d.tipo] ? <FileText className="w-5 h-5 text-green-600" /> : <Upload className="w-5 h-5 text-gray-400" />}{d.titulo}</div>
              <p className="text-xs text-gray-500 mt-2">{arquivos[d.tipo]?.name || d.ajuda}</p>
            </label>
          ))}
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
        <Button size="lg" onClick={executar} disabled={rodando} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">
          {rodando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Fazer estudo completo
        </Button>
        <Button size="lg" variant="outline" onClick={abrirExemplo} disabled={rodando}>Ver estudo de exemplo (Ingleses)</Button>
      </div>
    </div>
  );
}
