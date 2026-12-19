// Orçamento preliminar de obra a partir de um estudo de viabilidade: escolhe cenário e padrão, ajusta e gera o PDF.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Switch } from '../components/ui/switch';
import { AlertTriangle, ArrowLeft, Calculator, Download, Loader2, Save } from 'lucide-react';
import * as svc from '../viabilidade/servico';
import type { EstudoViabilidade } from '../viabilidade/tipos';
import { AVISO_ORCAMENTO, INDIRETOS_PADRAO, NOME_CATEGORIA, PADROES, VENDA_PADRAO, calcularOrcamento, categoriaDe, cenariosOrcaveis, codigoOrcamento, precoVendaSugerido, type OrcamentoSalvo, type PadraoObra, type ParametrosOrcamento, type ParametrosVenda } from '../viabilidade/orcamento';
import { gerarPDFOrcamento } from '../viabilidade/pdfOrcamento';

const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number) => Math.round(n ?? 0).toLocaleString('pt-BR');
const pct = (n: number) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export function OrcamentoObra() {
  const { id } = useParams();
  const [estudo, setEstudo] = useState<(EstudoViabilidade & { somenteLeitura?: boolean }) | null>(null);
  const [erro, setErro] = useState('');
  const [p, setP] = useState<ParametrosOrcamento>({ cenarioId: '', padrao: 'medio', incluirOutorga: true, venda: { ...VENDA_PADRAO } });
  const venda: ParametrosVenda = p.venda || { ...VENDA_PADRAO };
  const setVenda = (v: Partial<ParametrosVenda>) => setP((x) => ({ ...x, venda: { ...(x.venda || VENDA_PADRAO), ...v } }));
  const [precoProprio, setPrecoProprio] = useState('');
  const [ajustes, setAjustes] = useState(false);
  const [ocupado, setOcupado] = useState('');
  const [salvoMsg, setSalvoMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const e = id === 'exemplo' ? JSON.parse(sessionStorage.getItem('viabilidade-exemplo') || 'null') : await svc.obter(id!);
        if (!e?.resultado) throw new Error('Estudo não encontrado.');
        setEstudo(e);
        const ok = cenariosOrcaveis(e);
        const rec = ok.find((c) => c.id === e.resultado.recomendado) || ok[0];
        setP((x) => ({ ...x, cenarioId: rec?.id || '' }));
      } catch (er: any) { setErro(er.message); }
    })();
  }, [id]);

  const cenarios = useMemo(() => (estudo ? cenariosOrcaveis(estudo) : []), [estudo]);
  const cen = cenarios.find((c) => c.id === p.cenarioId);
  const cat = cen ? categoriaDe(cen) : null;
  const params: ParametrosOrcamento = { ...p, precoM2: Number(precoProprio) > 0 ? Number(precoProprio) : undefined };
  const o = useMemo(() => { try { return estudo && p.cenarioId ? calcularOrcamento(estudo, params) : null; } catch { return null; } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estudo, p, precoProprio]);

  const podeSalvar = !!estudo && id !== 'exemplo' && !estudo.somenteLeitura;
  const salvar = async () => {
    if (!estudo || !o || !cen) return;
    setOcupado('salvar');
    try {
      const novo: OrcamentoSalvo = { codigo: codigoOrcamento(estudo), criadoEm: new Date().toISOString(), parametros: params, resumo: { total: o.total, totalPorM2: o.totalPorM2, padrao: p.padrao, cenario: cen.nome, lucro: o.venda.lucro, margem: o.venda.margem } };
      const atualizado = { ...estudo, orcamentos: [...(estudo.orcamentos || []), novo] };
      await svc.atualizar(atualizado);
      setEstudo(atualizado);
      setSalvoMsg(`Orçamento ${novo.codigo} salvo no estudo.`);
    } catch (er: any) { alert(er.message); } finally { setOcupado(''); }
  };
  const baixar = async (par: ParametrosOrcamento, codigo: string) => {
    if (!estudo) return;
    setOcupado(codigo);
    try { (await gerarPDFOrcamento(estudo, par, codigo)).save(`${codigo}.pdf`); } catch (er: any) { alert(er.message); } finally { setOcupado(''); }
  };

  if (erro) return <p className="text-red-600">{erro}</p>;
  if (!estudo) return <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>;
  const codigoAtual = codigoOrcamento(estudo);

  return (
    <div className="space-y-6">
      <Link to={`/dashboard/viabilidade/${id}`} className="text-sm text-purple-700 flex items-center gap-1"><ArrowLeft className="w-4 h-4" />Voltar ao estudo {estudo.codigo}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-amber-700">Orçamento preliminar de obra</p>
          <h1 className="text-3xl font-bold text-gray-900">{estudo.nomeEstudo}</h1>
          <p className="text-gray-500 mt-1">Escolha o cenário e o padrão de construção. O orçamento é refeito na hora.</p>
        </div>
        <div className="flex gap-2">
          {podeSalvar && <Button variant="outline" className="gap-2" onClick={salvar} disabled={!o || !!ocupado}>{ocupado === 'salvar' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Salvar orçamento</Button>}
          <Button className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600" onClick={() => baixar(params, codigoAtual)} disabled={!o || !!ocupado}>{ocupado === codigoAtual ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Baixar PDF do orçamento</Button>
        </div>
      </div>
      {salvoMsg && <p className="text-sm text-green-700">{salvoMsg}</p>}
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{AVISO_ORCAMENTO}</div>

      {!cenarios.length ? <p className="text-gray-600">Este estudo não tem cenário com edificação para orçar (por exemplo, só parcelamento do solo).</p> : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* controles */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">1. Cenário do estudo</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {cenarios.map((c) => (
                  <button key={c.id} onClick={() => setP({ ...p, cenarioId: c.id })} className={`w-full text-left rounded-lg border p-3 transition ${p.cenarioId === c.id ? 'border-purple-600 bg-purple-50' : 'hover:border-purple-300'}`}>
                    <p className="text-sm font-medium">{c.nome}{c.id === estudo.resultado?.recomendado ? <span className="ml-1 text-xs text-purple-700">· recomendado</span> : ''}</p>
                    <p className="text-xs text-gray-500">{num(c.areaConstruidaTotal)} m² · {c.pavimentos} pav. · {c.descricaoUnidades}</p>
                  </button>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">2. Padrão de construção</CardTitle>{cat && <CardDescription>{NOME_CATEGORIA[cat]}</CardDescription>}</CardHeader>
              <CardContent className="space-y-2">
                {cat && PADROES.map((pd) => (
                  <button key={pd.id} onClick={() => setP({ ...p, padrao: pd.id as PadraoObra })} className={`w-full text-left rounded-lg border p-3 transition ${p.padrao === pd.id ? 'border-purple-600 bg-purple-50' : 'hover:border-purple-300'}`}>
                    <span className="text-sm font-semibold">{pd.nome}</span>
                    <p className="text-xs text-gray-500 mt-0.5">{pd.descricao}</p>
                  </button>
                ))}
                <div className="pt-2 space-y-1">
                  <label className="text-xs text-gray-600" htmlFor="preco">Usar um custo de obra por m² próprio (opcional)</label>
                  <Input id="preco" type="number" min={0} placeholder="R$/m² de construção" value={precoProprio} onChange={(e) => setPrecoProprio(e.target.value)} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">3. Venda e terreno</CardTitle><CardDescription>Para calcular o resultado do empreendimento.</CardDescription></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="space-y-1"><label className="text-xs text-gray-600" htmlFor="pv">Valor de venda do m² privativo (R$)</label>
                  <Input id="pv" type="number" min={0} value={venda.precoM2Privativo ?? ''} placeholder={cen && estudo ? `${precoVendaSugerido(estudo, cen)} (do estudo)` : ''} onChange={(e) => setVenda({ precoM2Privativo: Number(e.target.value) || undefined })} /></div>
                <div className="space-y-1">
                  <p className="text-xs text-gray-600">Terreno</p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border p-1">
                    {([['permuta', 'Permuta'], ['compra', 'Compra'], ['sem_custo', 'Sem custo']] as const).map(([v, r]) => (
                      <button key={v} onClick={() => setVenda({ terreno: v })} className={`rounded-md py-1.5 text-xs ${venda.terreno === v ? 'bg-purple-600 text-white' : 'text-gray-600'}`}>{r}</button>))}
                  </div>
                  {venda.terreno === 'permuta' && <div className="flex items-center gap-2"><Input className="h-8 w-24" type="number" step="0.5" value={venda.permutaPct ?? 20} onChange={(e) => setVenda({ permutaPct: Number(e.target.value) })} /><span className="text-xs text-gray-600">% do VGV para o dono do terreno</span></div>}
                  {venda.terreno === 'compra' && <div className="flex items-center gap-2"><span className="text-xs">R$</span><Input className="h-8" type="number" min={0} value={venda.valorTerreno || ''} placeholder="Valor do terreno" onChange={(e) => setVenda({ valorTerreno: Number(e.target.value) || 0 })} /></div>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1"><label className="text-xs text-gray-600" htmlFor="ret">Impostos RET (%)</label><Input id="ret" className="h-8" type="number" step="0.1" value={venda.impostosPct ?? 4} onChange={(e) => setVenda({ impostosPct: Number(e.target.value) })} /></div>
                  <div className="space-y-1"><label className="text-xs text-gray-600" htmlFor="cor">Corretagem (%)</label><Input id="cor" className="h-8" type="number" step="0.1" value={venda.corretagemPct ?? 6} onChange={(e) => setVenda({ corretagemPct: Number(e.target.value) })} /></div>
                </div>
                <p className="text-[11px] text-gray-500">RET: regime de patrimônio de afetação, sobre o valor de venda.</p>
                <div className="flex items-center gap-2">
                  <Switch checked={venda.taxaAdmAtiva !== false} onCheckedChange={(v) => setVenda({ taxaAdmAtiva: v })} />
                  <span className="flex-1">Taxa de administração</span>
                  {venda.taxaAdmAtiva !== false && <><Input className="h-8 w-20" type="number" step="0.5" value={venda.taxaAdmPct ?? 10} onChange={(e) => setVenda({ taxaAdmPct: Number(e.target.value) })} /><span className="text-xs">%</span></>}
                </div>
                <p className="text-[11px] text-gray-500">Sobre o custo da obra. Ligada, ela substitui a linha "Administração e gerenciamento" dos custos indiretos.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">4. Ajustes</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <label className="flex items-center gap-2"><Switch checked={p.incluirOutorga !== false} onCheckedChange={(v) => setP({ ...p, incluirOutorga: v })} />Incluir a outorga onerosa do estudo</label>
                <button className="text-purple-700 text-xs underline" onClick={() => setAjustes(!ajustes)}>{ajustes ? 'Esconder' : 'Ajustar'} percentuais dos custos indiretos</button>
                {ajustes && cat && INDIRETOS_PADRAO[cat].map((i) => (
                  <div key={i.id} className="flex items-center gap-2"><span className="flex-1 text-xs">{i.nome}</span>
                    <Input className="w-20 h-8" type="number" step="0.1" value={p.indiretos?.[i.id] ?? i.pct} onChange={(e) => setP({ ...p, indiretos: { ...(p.indiretos || {}), [i.id]: Number(e.target.value) } })} /><span className="text-xs">%</span></div>
                ))}
                <div className="space-y-1"><label className="text-xs text-gray-600" htmlFor="obs">Observações (saem no PDF)</label>
                  <textarea id="obs" className="w-full rounded-md border p-2 text-sm h-20" value={p.observacoes || ''} onChange={(e) => setP({ ...p, observacoes: e.target.value })} placeholder="Ex.: considerar fundação profunda; cliente quer piso de madeira nos dormitórios" /></div>
              </CardContent>
            </Card>
          </div>

          {/* resultado */}
          <div className="lg:col-span-2 space-y-4">
            {!o ? <p className="text-gray-500">Selecione um cenário.</p> : <>
              <div className="grid sm:grid-cols-4 gap-3">
                {[['Custo direto', R$(o.custoDireto)], ['Indiretos', R$(o.totalIndiretos)], ['Outorga', R$(o.outorga)], ['Total', R$(o.total)]].map(([k, v], i) => (
                  <Card key={k} className={i === 3 ? 'bg-gradient-to-br from-purple-600 to-blue-600 text-white border-0' : ''}><CardContent className="p-4"><p className={`text-xs font-semibold uppercase ${i === 3 ? 'text-purple-100' : 'text-gray-500'}`}>{k}</p><p className="text-xl font-bold mt-1">{v}</p></CardContent></Card>
                ))}
              </div>
              <p className="text-sm text-gray-600">{num(o.areaConstruida)} m² construídos ({num(o.areaEquivalente)} m² equivalentes) · {R$(o.totalPorM2)}/m² no total{o.porUnidade ? ` · ${R$(o.porUnidade)} por unidade` : ''} · prazo estimado de {o.prazoMeses} meses</p>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Comparativo entre os padrões</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm"><thead><tr className="text-left text-xs uppercase text-gray-500 bg-gray-50"><th className="px-4 py-2">Padrão</th><th className="px-4 text-right">Custo da obra</th><th className="px-4 text-right">Lucro</th><th className="px-4 text-right">Margem</th></tr></thead>
                    <tbody>{o.comparativo.map((x) => (
                      <tr key={x.padrao} onClick={() => setP({ ...p, padrao: x.padrao })} className={`border-t cursor-pointer ${x.padrao === p.padrao ? 'bg-purple-50 font-semibold' : 'hover:bg-gray-50'}`}>
                        <td className="px-4 py-2">{x.nome}</td><td className="px-4 text-right">{R$(x.total)}</td><td className={`px-4 text-right ${x.lucro < 0 ? 'text-red-600' : 'text-green-700'}`}>{R$(x.lucro)}</td><td className="px-4 text-right">{pct(x.margem)}</td></tr>))}</tbody></table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Calculator className="w-4 h-4 text-purple-600" />Custo direto por etapa</CardTitle></CardHeader>
                <CardContent className="space-y-1.5">
                  {o.etapas.map((x) => (
                    <div key={x.id} className="grid grid-cols-12 items-center gap-2 text-sm">
                      <span className="col-span-5 truncate" title={x.nome}>{x.nome}</span>
                      <div className="col-span-4 h-2.5 rounded bg-purple-50"><div className="h-2.5 rounded bg-purple-600" style={{ width: `${(x.pct / Math.max(...o.etapas.map((k) => k.pct))) * 100}%` }} /></div>
                      <span className="col-span-1 text-right text-xs text-gray-500">{pct(x.pct)}</span>
                      <span className="col-span-2 text-right font-medium">{R$(x.valor)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Custos indiretos</CardTitle></CardHeader>
                  <CardContent className="space-y-1 text-sm">
                    {o.indiretos.map((i) => <div key={i.id} className="flex justify-between gap-2"><span className="text-gray-600">{i.nome} ({i.pct.toLocaleString('pt-BR')}%)</span><span>{R$(i.valor)}</span></div>)}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Quantitativos estimados</CardTitle></CardHeader>
                  <CardContent className="space-y-1 text-sm">
                    {o.quantitativos.map((q) => <div key={q.nome} className="flex justify-between gap-2"><span className="text-gray-600">{q.nome}</span><span>{num(q.quantidade)} {q.unidade}</span></div>)}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Cronograma de desembolso ({o.prazoMeses} meses)</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex items-end gap-1 h-32">
                    {o.cronograma.map((m) => <div key={m.mes} className="flex-1 bg-purple-500 rounded-t" title={`Mês ${m.mes}: ${R$(m.valor)} · ${pct(m.pctAcumulado)} acumulado`} style={{ height: `${(m.valor / Math.max(...o.cronograma.map((k) => k.valor))) * 100}%` }} />)}
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1"><span>mês 1</span><span>mês {o.prazoMeses}</span></div>
                </CardContent>
              </Card>

              <Card className="border-2 border-purple-200">
                <CardHeader className="pb-2"><CardTitle className="text-base">Resultado do empreendimento</CardTitle><CardDescription>Estimativa geral com o padrão {PADROES.find((x) => x.id === p.padrao)?.nome.toLowerCase()}.</CardDescription></CardHeader>
                <CardContent className="space-y-1.5 text-sm">
                  {([
                    ['VGV', `${num(o.venda.areaPrivativa)} m² privativos × ${R$(o.venda.precoM2)}/m²`, o.venda.vgv, false],
                    ...(o.venda.permutaValor ? [['(−) Permuta do terreno', `${pct(o.venda.permutaPct)} do VGV`, -o.venda.permutaValor, false]] : []),
                    ['(−) Impostos RET', `${pct(o.venda.impostosPct)} da venda`, -o.venda.impostos, false],
                    ['(−) Corretagem', `${pct(o.venda.corretagemPct)} da venda`, -o.venda.corretagem, false],
                    ['(−) Custo da obra', `${R$(o.totalPorM2 - o.outorga / (o.areaConstruida || 1))}/m² construído`, -o.venda.custoObra, false],
                    ...(o.venda.taxaAdm ? [['(−) Taxa de administração', `${pct(o.venda.taxaAdmPct)} do custo da obra`, -o.venda.taxaAdm, false]] : []),
                    ...(o.venda.outorga ? [['(−) Outorga onerosa', 'do estudo de viabilidade', -o.venda.outorga, false]] : []),
                    ...(o.venda.valorTerreno ? [['(−) Terreno', 'compra', -o.venda.valorTerreno, false]] : []),
                  ] as [string, string, number, boolean][]).map(([k, d, v]) => (
                    <div key={k} className="flex items-center gap-2"><span className="w-48 font-medium">{k}</span><span className="flex-1 text-xs text-gray-500">{d}</span><span className={v < 0 ? 'text-gray-700' : 'font-semibold'}>{R$(v)}</span></div>
                  ))}
                  <div className={`mt-2 rounded-lg p-3 flex flex-wrap items-center gap-4 ${o.venda.lucro >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                    <div className="flex-1"><p className="text-xs uppercase font-semibold text-gray-500">Lucro estimado</p><p className={`text-2xl font-bold ${o.venda.lucro >= 0 ? 'text-green-700' : 'text-red-600'}`}>{R$(o.venda.lucro)}</p></div>
                    <div><p className="text-xs uppercase font-semibold text-gray-500">Margem sobre VGV</p><p className="text-lg font-semibold">{pct(o.venda.margem)}</p></div>
                    <div><p className="text-xs uppercase font-semibold text-gray-500">Retorno sobre o custo</p><p className="text-lg font-semibold">{pct(o.venda.roi)}</p></div>
                  </div>
                </CardContent>
              </Card>
            </>}

            {!!estudo.orcamentos?.length && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Orçamentos salvos neste estudo</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {estudo.orcamentos.map((s) => (
                    <div key={s.codigo} className="flex flex-wrap items-center gap-3 text-sm border rounded-lg px-3 py-2">
                      <span className="font-mono text-xs text-purple-700">{s.codigo}</span>
                      <span className="flex-1">{s.resumo.cenario} · padrão {PADROES.find((x) => x.id === s.resumo.padrao)?.nome.toLowerCase()} · obra {R$(s.resumo.total)}{s.resumo.lucro !== undefined ? ` · lucro ${R$(s.resumo.lucro)}` : ''}</span>
                      <span className="text-xs text-gray-500">{new Date(s.criadoEm).toLocaleDateString('pt-BR')}</span>
                      <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => baixar(s.parametros, s.codigo)} disabled={!!ocupado}>{ocupado === s.codigo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}PDF</Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
