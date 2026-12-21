// Tela da avaliação: valor, faixa e graus da NBR; amostras (tirar/incluir à mão, com recálculo) e PDF do PTAM.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { ArrowLeft, Download, ExternalLink, Loader2, Plus, Save, Trash2, PenLine } from 'lucide-react';
import { Textarea } from '../components/ui/textarea';
import { useAcesso } from '../acesso/acesso';
import { calcularAvaliacao, selecionarAmostras } from '../avaliacao/calculo';
import * as av from '../avaliacao/servico';
import { numeroDocumento, pdfAvaliacaoBlob, SIGLA_MODELO } from '../avaliacao/pdfAvaliacao';
import type { Amostra, Aparencia, Avaliacao } from '../avaliacao/tipos';
import { docImovel } from '../viabilidade/tipos';
import { APARENCIA_PADRAO, SeletorAparencia } from '../avaliacao/SeletorAparencia';

const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = (n?: number) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const n0 = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const numero = (s: string) => { const v = Number(String(s).replace(/\./g, '').replace(',', '.')); return Number.isFinite(v) && s.trim() !== '' ? v : undefined; };

export function AvaliacaoView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { acesso } = useAcesso();
  const [a, setA] = useState<(Avaliacao & { somenteLeitura?: boolean }) | null>(null);
  const [erro, setErro] = useState('');
  const [mudou, setMudou] = useState(false);
  const [ocupado, setOcupado] = useState<'' | 'pdf' | 'salvar' | 'liberar' | 'excluir'>('');
  const [nova, setNova] = useState({ titulo: '', url: '', bairro: '', area: '', preco: '', dorm: '', vagas: '' });
  const teste = id === 'teste';
  const [valorTxt, setValorTxt] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const x = teste ? av.lerTeste() : await av.obterAvaliacao(id!);
        if (!x) { setErro('Avaliação não encontrada.'); return; }
        setA(x);
        if (x.valorAvaliador) setValorTxt(x.valorAvaliador.toLocaleString('pt-BR'));
      } catch (e: any) { setErro(e.message); }
    })();
  }, [id, teste]);

  const escolhidas = useMemo(() => (a ? selecionarAmostras(a) : []), [a]);
  if (erro) return <div className="space-y-4"><Button variant="ghost" onClick={() => navigate('/dashboard/avaliacoes')} className="gap-2"><ArrowLeft className="w-4 h-4" />Avaliações</Button><p className="text-red-600">{erro}</p></div>;
  if (!a) return <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>;
  const r = a.resultado!;
  const fat = new Map(r.fatores.map((f) => [f.id, f]));
  const podeEditar = !a.somenteLeitura;
  const va = a.valorAvaliador;
  const dentroArbitrio = !!va && va >= r.arbitrioMin && va <= r.arbitrioMax;
  const precisaJust = !!va && !dentroArbitrio && !(a.justificativaAvaliador || '').trim();
  const prontoPDF = !!va && !precisaJust;
  const mudarValor = (txt: string) => {
    const limpo = txt.replace(/[^\d]/g, '');
    setValorTxt(limpo ? Number(limpo).toLocaleString('pt-BR') : '');
    const x = { ...a, valorAvaliador: limpo ? Number(limpo) : undefined };
    setA(x); setMudou(true); if (teste) av.guardarTeste(x);
  };
  const mudarAparencia = (ap: Aparencia) => { const x = { ...a, aparencia: ap }; setA(x); setMudou(true); if (teste) av.guardarTeste(x); };
  const mudarJust = (j: string) => { const x = { ...a, justificativaAvaliador: j }; setA(x); setMudou(true); if (teste) av.guardarTeste(x); };

  const alterar = (amostras: Amostra[]) => {
    const x = { ...a, amostras };
    x.resultado = calcularAvaliacao(x);
    setA(x); setMudou(true);
    if (teste) av.guardarTeste(x);
  };
  const alternar = (am: Amostra) => alterar(a.amostras.map((x) => (x.id === am.id ? { ...x, excluida: !x.excluida } : x)));
  const incluir = () => {
    const area = numero(nova.area), preco = numero(nova.preco);
    if (!area || !preco) return;
    alterar([...a.amostras, { id: `m${Date.now()}`, manual: true, titulo: nova.titulo || 'Amostra informada', url: nova.url, bairro: nova.bairro, tipo: a.imovel.tipo, areaPrivativa: area, preco, precoM2: Math.round(preco / area), dormitorios: numero(nova.dorm), vagas: numero(nova.vagas) }]);
    setNova({ titulo: '', url: '', bairro: '', area: '', preco: '', dorm: '', vagas: '' });
  };
  const salvar = async () => { setOcupado('salvar'); try { setA(await av.atualizarAvaliacao(a) as Avaliacao); setMudou(false); } catch (e: any) { setErro(e.message); } finally { setOcupado(''); } };
  const baixar = async () => {
    setOcupado('pdf');
    try {
      if (mudou && podeEditar && !teste) { await av.atualizarAvaliacao(a); setMudou(false); }
      const blob = await pdfAvaliacaoBlob(a);
      const url = URL.createObjectURL(blob);
      const el = document.createElement('a'); el.href = url; el.download = `${a.modelo === 'ptam' ? 'PTAM' : 'Laudo'} ${numeroDocumento(a.codigo).replace('/', '-')} - ${av.tituloAvaliacao(a)}.pdf`.replace(/[\\/:*?"<>|]/g, ' '); el.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e: any) { setErro(`Falha ao gerar o PDF: ${e.message}`); } finally { setOcupado(''); }
  };
  const liberar = async () => { setOcupado('liberar'); try { const s = await av.liberarTeste(a); navigate(`/dashboard/avaliacao/${s.id}`, { replace: true }); } catch (e: any) { setErro(e.message); } finally { setOcupado(''); } };
  const excluir = async () => {
    if (!confirm(`Excluir a avaliação ${a.codigo}? Não dá para desfazer.`)) return;
    setOcupado('excluir'); try { await av.excluirAvaliacao(a.id!); navigate('/dashboard/avaliacoes'); } catch (e: any) { setErro(e.message); setOcupado(''); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/avaliacoes')} className="gap-2 -ml-3"><ArrowLeft className="w-4 h-4" />Avaliações</Button>
          <h1 className="text-2xl font-bold text-gray-900">{av.tituloAvaliacao(a)}</h1>
          <p className="text-gray-500">{a.codigo || 'Avaliação teste'} · {SIGLA_MODELO[a.modelo]} · solicitante {a.solicitante.nome} · {a.finalidade}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mudou && podeEditar && !teste && <Button onClick={salvar} disabled={!!ocupado} className="gap-2">{ocupado === 'salvar' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Salvar alterações</Button>}
          {teste ? <Button onClick={liberar} disabled={!!ocupado} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">{ocupado === 'liberar' && <Loader2 className="w-4 h-4 animate-spin" />}Salvar e liberar o PDF (1 crédito de avaliação)</Button>
            : <Button onClick={baixar} disabled={!!ocupado || !prontoPDF} title={prontoPDF ? '' : 'Informe o valor da sua avaliação'} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">{ocupado === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Baixar PTAM em PDF</Button>}
          {acesso?.is_admin && !teste && <Button variant="outline" onClick={excluir} disabled={!!ocupado} className="gap-2 text-red-600"><Trash2 className="w-4 h-4" />Excluir</Button>}
        </div>
      </div>
      {teste && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm">Esta é a sua avaliação teste grátis: o resultado está completo aqui na tela. Para salvar e baixar o PDF, compre uma avaliação em "Meu plano" e use 1 crédito de avaliação.</div>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-purple-600 to-blue-600 text-white border-0"><CardContent className="p-5"><p className="text-xs uppercase opacity-80">Indicado pela amostra</p><p className="text-3xl font-bold mt-1">{R$(r.valorMercado)}</p><p className="text-xs opacity-80 mt-1">{R$(r.media)}/m² · {n0(a.imovel.area)} m²</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-gray-500">Faixa (IC 80%)</p><p className="text-lg font-semibold mt-1">{R$(r.valorMinimo)} a {R$(r.valorMaximo)}</p><p className="text-xs text-gray-500 mt-1">Arbítrio ±15%: {R$(r.arbitrioMin)} a {R$(r.arbitrioMax)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-gray-500">Enquadramento NBR 14653-2</p><p className="text-lg font-semibold mt-1">Fundamentação {r.grauFundamentacao === 'fora' ? '–' : r.grauFundamentacao} · Precisão {r.grauPrecisao === 'fora' ? '–' : r.grauPrecisao}</p><p className="text-xs text-gray-500 mt-1">{r.amostrasUsadas} comparáveis · CV {pct(r.cv)} · liquidez {r.liquidez}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-gray-500">Valor pretendido</p><p className="text-lg font-semibold mt-1">{a.valorPretendido ? R$(a.valorPretendido) : '–'}</p><p className={`text-xs mt-1 ${r.diferencaPretendido && r.diferencaPretendido > 0.1 ? 'text-amber-700' : 'text-gray-500'}`}>{r.diferencaPretendido !== undefined ? `${r.diferencaPretendido >= 0 ? '+' : ''}${pct(r.diferencaPretendido)} em relação ao mercado` : 'não informado'}</p></CardContent></Card>
      </div>
      <Card className={prontoPDF ? 'border-green-300' : 'border-purple-300 ring-2 ring-purple-100'}>
        <CardHeader><CardTitle className="flex items-center gap-2"><PenLine className="w-5 h-5 text-purple-600" />Valor da sua avaliação</CardTitle>
          <CardDescription>Os anúncios e o cálculo são a referência. O valor que vai no PTAM é o seu, como corretor avaliador: informe-o para liberar o PDF.</CardDescription></CardHeader>
        <CardContent className="grid md:grid-cols-[1fr_1.4fr] gap-4 items-start">
          <div className="space-y-2">
            <div className="flex items-center gap-2"><span className="text-lg font-semibold text-gray-500">R$</span>
              <Input className="text-2xl h-12 font-bold" inputMode="numeric" disabled={!podeEditar} value={valorTxt} onChange={(e) => mudarValor(e.target.value)} placeholder={r.valorMercado.toLocaleString('pt-BR')} /></div>
            {podeEditar && <Button size="sm" variant="outline" onClick={() => mudarValor(String(r.valorMercado))}>Usar o valor indicado pela amostra ({R$(r.valorMercado)})</Button>}
            {va ? <p className={`text-sm ${dentroArbitrio ? 'text-green-700' : 'text-amber-700'}`}>{R$(va / a.imovel.area)}/m² · {va >= r.valorMercado ? '+' : ''}{pct((va - r.valorMercado) / (r.valorMercado || 1))} em relação à amostra · {dentroArbitrio ? 'dentro do campo de arbítrio (±15%)' : 'fora do campo de arbítrio: justifique ao lado'}</p>
              : <p className="text-sm text-purple-700">Campo de arbítrio da NBR: {R$(r.arbitrioMin)} a {R$(r.arbitrioMax)}.</p>}
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Justificativa {va && !dentroArbitrio ? <span className="text-amber-700">(obrigatória fora do campo de arbítrio)</span> : <span className="text-gray-400">(opcional)</span>}</p>
            <Textarea rows={3} disabled={!podeEditar} value={a.justificativaAvaliador || ''} onChange={(e) => mudarJust(e.target.value)} placeholder="Ex.: unidade de canto com vista definitiva para o mar e reforma recente, acima da média dos comparáveis." />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Aparência do PDF</CardTitle><CardDescription>Modelo e cores do documento que você vai entregar.</CardDescription></CardHeader>
        <CardContent><SeletorAparencia compacto valor={a.aparencia || a.marca?.aparencia || APARENCIA_PADRAO} onChange={podeEditar ? mudarAparencia : () => null} /></CardContent>
      </Card>

      {r.avisos.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 space-y-1">{r.avisos.map((x, i) => <p key={i}>{x}</p>)}</div>}

      <Card>
        <CardHeader><CardTitle>Amostras de mercado</CardTitle><CardDescription>Anúncios de venda num raio de {a.raioKm} km, já filtrados por tipo e área. Desmarque o que não for comparável (o cálculo refaz na hora) ou inclua imóveis que você conhece.</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-gray-500 border-b"><th className="py-2 pr-2">Usar</th><th className="pr-2">Nº</th><th className="pr-2">Anúncio</th><th className="pr-2 text-right">Área</th><th className="pr-2 text-right">Preço</th><th className="pr-2 text-right">R$/m²</th><th className="pr-2 text-center">Dorm.</th><th className="pr-2 text-center">Vagas</th><th className="pr-2 text-right">Km</th><th className="pr-2 text-right">Homog.</th><th>Situação</th></tr></thead>
            <tbody>
              {[...escolhidas, ...a.amostras.filter((x) => x.excluida)].map((x, i) => {
                const f = fat.get(x.id);
                return (
                  <tr key={x.id} className={`border-b last:border-0 ${x.excluida || f?.descartada ? 'text-gray-400' : ''}`}>
                    <td className="py-2 pr-2"><input type="checkbox" checked={!x.excluida} disabled={!podeEditar} onChange={() => alternar(x)} /></td>
                    <td className="pr-2">{x.excluida ? '–' : i + 1}</td>
                    <td className="pr-2 max-w-[260px]"><p className="truncate">{x.titulo || x.tipo}</p><p className="text-xs text-gray-500 truncate">{[x.bairro, x.manual ? 'informado à mão' : x.portal].filter(Boolean).join(' · ')}{x.url && <a href={x.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 ml-1 text-purple-600"><ExternalLink className="w-3 h-3" />ver</a>}</p></td>
                    <td className="pr-2 text-right">{n0(x.areaPrivativa)} m²</td>
                    <td className="pr-2 text-right">{R$(x.preco)}</td>
                    <td className="pr-2 text-right">{n0((x.preco || 0) / (x.areaPrivativa || 1))}</td>
                    <td className="pr-2 text-center">{x.dormitorios ?? '–'}</td>
                    <td className="pr-2 text-center">{x.vagas ?? '–'}</td>
                    <td className="pr-2 text-right">{x.distanciaKm ?? '–'}</td>
                    <td className="pr-2 text-right">{f ? n0(f.vuHomogeneizado) : '–'}</td>
                    <td className="text-xs">{x.excluida ? 'tirada' : f?.descartada || (f ? <Badge variant="secondary">usada</Badge> : 'fora do filtro')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {podeEditar && (
            <div className="mt-4 rounded-lg bg-gray-50 p-3 space-y-2">
              <p className="text-sm font-medium flex items-center gap-1"><Plus className="w-4 h-4" />Incluir amostra</p>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                <Input className="sm:col-span-2" placeholder="Descrição (ex.: Apto 2 dorm. Ed. Mar Azul)" value={nova.titulo} onChange={(e) => setNova({ ...nova, titulo: e.target.value })} />
                <Input placeholder="Bairro" value={nova.bairro} onChange={(e) => setNova({ ...nova, bairro: e.target.value })} />
                <Input placeholder="Área m²" inputMode="decimal" value={nova.area} onChange={(e) => setNova({ ...nova, area: e.target.value })} />
                <Input placeholder="Preço R$" inputMode="decimal" value={nova.preco} onChange={(e) => setNova({ ...nova, preco: e.target.value })} />
                <Input placeholder="Dorm." inputMode="numeric" value={nova.dorm} onChange={(e) => setNova({ ...nova, dorm: e.target.value })} />
                <Input placeholder="Vagas" inputMode="numeric" value={nova.vagas} onChange={(e) => setNova({ ...nova, vagas: e.target.value })} />
                <Input className="sm:col-span-6" placeholder="Link do anúncio (opcional)" value={nova.url} onChange={(e) => setNova({ ...nova, url: e.target.value })} />
                <Button onClick={incluir} disabled={!numero(nova.area) || !numero(nova.preco)}>Incluir</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Imóvel avaliado</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-3 text-sm">
          {a.possuiMatricula === false
            ? <p><span className="text-gray-500">Matrícula:</span> não possui (ressalva no PTAM){docImovel(a.matricula).contrato ? ` · ${docImovel(a.matricula).resumo}` : ''}</p>
            : docImovel(a.matricula).contrato
            ? <p><span className="text-gray-500">Documento:</span> {docImovel(a.matricula).resumo}</p>
            : <p><span className="text-gray-500">Matrícula:</span> {a.matricula?.numero || '–'} {a.matricula?.cartorio ? `· ${a.matricula.cartorio}` : ''}</p>}
          <p><span className="text-gray-500">{docImovel(a.matricula).contrato ? 'Comprador(es):' : 'Proprietário(s):'}</span> {a.matricula?.proprietarios?.map((p) => p.nome).join('; ') || '–'}</p>
          <p><span className="text-gray-500">Área:</span> {n0(a.imovel.area)} m²</p>
          <p><span className="text-gray-500">Dormitórios / vagas:</span> {a.imovel.dormitorios ?? '–'} / {a.imovel.vagas ?? '–'}</p>
          <p><span className="text-gray-500">Conservação:</span> {a.imovel.conservacao || '–'}</p>
          <p><span className="text-gray-500">Padrão:</span> {a.imovel.padrao || '–'}</p>
          {a.fotos.length > 0 && <div className="sm:col-span-3 flex gap-2 overflow-x-auto">{a.fotos.map((f, i) => <img key={i} src={f.url} alt={`Foto ${i + 1}`} className="h-24 rounded-lg" />)}</div>}
        </CardContent>
      </Card>
    </div>
  );
}
