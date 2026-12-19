// PDF do orçamento preliminar de obra (mesma identidade visual do estudo de viabilidade).
import { blocoAssinatura, logoNaCapa, logoNoCabecalho, marcaParaPDF, preparadoPorNaCapa, type MarcaUsuario } from './marca';
import { jsPDF } from 'jspdf';
import { prepararFoto } from './satelite';
import { carregarFonte, escurecerBase, FONTE, textoPDF as t } from './pdf';
import { imagemVolumetria } from './volumetria';
import { AVISO_ORCAMENTO, NOME_CATEGORIA, PADROES, calcularOrcamento, type ParametrosOrcamento } from './orcamento';
import type { EstudoViabilidade } from './tipos';

type RGB = [number, number, number];
const TINTA: RGB = [27, 35, 51];
const ACENTO: RGB = [91, 63, 209];
const ACENTO_CLARO: RGB = [243, 241, 252];
const CINZA: RGB = [112, 118, 132];
const LINHA: RGB = [226, 228, 234];
const AMBAR: RGB = [180, 83, 9];
const M = 18, LARG = 210, ALT = 297, UTIL = LARG - 2 * M;
const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 0) => (n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n?: number) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export async function gerarPDFOrcamento(e: EstudoViabilidade, p: ParametrosOrcamento, codigo: string): Promise<jsPDF> {
  const o = calcularOrcamento(e, p);
  const c = e.resultado!.cenarios.find((x) => x.id === p.cenarioId)!;
  const nomePadrao = PADROES.find((x) => x.id === p.padrao)!.nome;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  await carregarFonte(doc);
  let logo: string | null = null;
  try { const b = await (await fetch('/logo-512.png')).blob(); logo = await new Promise<string>((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(b); }); } catch { logo = null; }
  await prepararFoto(e.resultado).catch(() => null);
  const marca: MarcaUsuario | null = await marcaParaPDF(e as EstudoViabilidade & { somenteLeitura?: boolean });
  let y = M;
  let secao = 0;

  const fonte = (tam: number, peso: 'normal' | 'bold' = 'normal', cor: RGB = TINTA) => { doc.setFont(FONTE, peso); doc.setFontSize(tam); doc.setTextColor(...cor); };
  const cabecalho = () => {
    if (logo) doc.addImage(logo, 'PNG', M, 6.6, 5.6, 5.6, 'logo', 'FAST');
    fonte(7.5, 'bold', ACENTO); doc.text('AJUDA IMOB VIABILIDADES', M + (logo ? 7.4 : 0), 11);
    const wl = logoNoCabecalho(doc, marca, LARG, M);
    fonte(7.5, 'normal', CINZA); doc.text(t(`${codigo}  ·  ${e.nomeEstudo}`), LARG - M - wl, 11, { align: 'right' });
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, 14, LARG - M, 14);
    y = 24;
  };
  const novaPagina = () => { doc.addPage(); cabecalho(); };
  const espaco = (h: number) => { if (y + h > ALT - 20) novaPagina(); };
  const titulo = (s: string, novaPag = false) => {
    if (novaPag) novaPagina(); else espaco(26);
    secao++;
    fonte(9, 'bold', ACENTO); doc.text(String(secao).padStart(2, '0'), M, y);
    fonte(16, 'bold'); doc.text(t(s), M + 9, y);
    y += 3.5; doc.setDrawColor(...TINTA); doc.setLineWidth(0.5); doc.line(M, y, M + 14, y);
    y += 8;
  };
  const paragrafo = (s: string, tam = 9.6, cor: RGB = [55, 60, 72]) => {
    fonte(tam, 'normal', cor);
    for (const bloco of t(s).split('\n').filter(Boolean)) {
      for (const l of doc.splitTextToSize(bloco, UTIL) as string[]) { espaco(5.4); doc.text(l, M, y); y += tam * 0.5; }
      y += 2;
    }
  };
  const tabela = (cab: string[], linhas: string[][], larg: number[], opts: { tam?: number; destaque?: number; alinhar?: ('l' | 'r')[]; total?: boolean } = {}) => {
    const tam = opts.tam ?? 8.6;
    const soma = larg.reduce((s, x) => s + x, 0);
    const L = larg.map((x) => (x / soma) * UTIL);
    const al = opts.alinhar || cab.map((_, k) => (k === 0 ? 'l' : 'r'));
    const xCol = (k: number) => M + L.slice(0, k).reduce((s, x) => s + x, 0);
    const cabTab = () => {
      fonte(6.8, 'bold', CINZA);
      cab.forEach((h, k) => doc.text(t(h.toUpperCase()), al[k] === 'r' ? xCol(k) + L[k] - 1 : xCol(k) + 1, y, { align: al[k] === 'r' ? 'right' : 'left' }));
      y += 2; doc.setDrawColor(...TINTA); doc.setLineWidth(0.35); doc.line(M, y, M + UTIL, y); y += 4.2;
    };
    espaco(14); cabTab();
    linhas.forEach((cel, i) => {
      const ultima = opts.total && i === linhas.length - 1;
      doc.setFont(FONTE, 'normal'); doc.setFontSize(tam);
      const partes = cel.map((s, k) => doc.splitTextToSize(t(s), L[k] - 2.5) as string[]);
      const h = Math.max(...partes.map((q) => q.length)) * tam * 0.43 + 2.6;
      if (y + h > ALT - 20) { novaPagina(); cabTab(); }
      if (opts.destaque === i || ultima) { doc.setFillColor(...ACENTO_CLARO); doc.rect(M, y - 3.6, UTIL, h, 'F'); }
      partes.forEach((q, k) => {
        fonte(tam, k === 0 || opts.destaque === i || ultima ? 'bold' : 'normal');
        doc.text(q, al[k] === 'r' ? xCol(k) + L[k] - 1 : xCol(k) + 1, y, { align: al[k] === 'r' ? 'right' : 'left' });
      });
      y += h;
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(M, y - 3.2, M + UTIL, y - 3.2);
    });
    y += 4;
  };
  const aviso = (tit: string, linhas: string[]) => {
    fonte(8.8);
    const q = linhas.map((l) => doc.splitTextToSize(t(l), UTIL - 12) as string[]);
    const h = q.reduce((s, x) => s + x.length * 4.1 + 1.6, 0) + 10;
    espaco(h + 2);
    doc.setFillColor(255, 248, 235); doc.rect(M, y - 4, UTIL, h, 'F');
    doc.setFillColor(...AMBAR); doc.rect(M, y - 4, 1.2, h, 'F');
    fonte(8.5, 'bold', AMBAR); doc.text(t(tit.toUpperCase()), M + 6, y + 1);
    let yy = y + 7;
    fonte(8.8, 'normal', [60, 50, 40]);
    for (const x of q) { doc.text(x, M + 6, yy); yy += x.length * 4.1 + 1.6; }
    y += h + 4;
  };
  const kpis = (itens: [string, string][], destaque = false) => {
    const w = (UTIL - (itens.length - 1) * 3) / itens.length;
    espaco(22);
    itens.forEach(([rot, val], i) => {
      const x = M + i * (w + 3);
      if (destaque) { doc.setFillColor(...ACENTO); doc.rect(x, y - 4, w, 18, 'F'); } else { doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.rect(x, y - 4, w, 18); }
      fonte(6.8, 'bold', destaque ? [220, 214, 250] : CINZA); doc.text(t(rot.toUpperCase()), x + 3.5, y + 1);
      let tam = 12.5; fonte(tam, 'bold', destaque ? [255, 255, 255] : TINTA);
      while (tam > 8 && doc.getTextWidth(t(val)) > w - 7) { tam -= 0.5; doc.setFontSize(tam); }
      doc.text(t(val), x + 3.5, y + 9.5);
    });
    y += 21;
  };

  // ================= CAPA =================
  const hHero = 165;
  const img = await escurecerBase(imagemVolumetria(e.resultado!, c, 2000, 1700, 'perspectiva'), hHero / (LARG * 0.85));
  doc.addImage(img, 'JPEG', 0, 0, LARG, LARG * 0.85, undefined, 'FAST');
  doc.setFillColor(...TINTA); doc.rect(0, hHero, LARG, ALT - hHero, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 8, 9, 9, 'logo', 'FAST');
  fonte(9, 'bold', [255, 255, 255]); doc.text('AJUDA IMOB VIABILIDADES', M + (logo ? 11.5 : 0), 14);
  const yLogoCapa = logoNaCapa(doc, marca, LARG, M);
  fonte(8, 'normal', [235, 235, 245]);
  if (yLogoCapa) { const wc = doc.getTextWidth(t(`Nº ${codigo}`)) + 6; doc.setFillColor(...TINTA); doc.roundedRect(LARG - M - wc, yLogoCapa - 4.6, wc, 6.4, 1.5, 1.5, 'F'); }
  doc.text(t(`Nº ${codigo}`), LARG - M - (yLogoCapa ? 3 : 0), yLogoCapa || 14, { align: 'right' });
  fonte(9, 'bold', [252, 211, 77]); doc.text('ORÇAMENTO PRELIMINAR DE OBRA', M, hHero - 24);
  fonte(22, 'bold', [255, 255, 255]); doc.text(doc.splitTextToSize(t(e.nomeEstudo), UTIL) as string[], M, hHero - 13);
  fonte(10, 'normal', [210, 214, 226]);
  doc.text(t(`${c.nome} · padrão ${nomePadrao.toLowerCase()} · ${e.geoportal?.bairro || e.consulta?.distrito || ''} · Florianópolis/SC`), M, hHero - 4);
  let yc = hHero + 16;
  const linhaCapa = (k: string, v: string, x: number) => { fonte(7, 'bold', [150, 156, 175]); doc.text(t(k.toUpperCase()), x, yc); fonte(10, 'normal', [255, 255, 255]); doc.text(t(v), x, yc + 5.5); };
  linhaCapa('Solicitante', e.solicitante, M); linhaCapa('Data do orçamento', new Date().toLocaleDateString('pt-BR'), LARG / 2 + 4); yc += 15;
  linhaCapa('Estudo de viabilidade', e.codigo || '-', M); linhaCapa('Tipo de obra', NOME_CATEGORIA[o.categoria], LARG / 2 + 4); yc += 18;
  const w4 = (UTIL - 9) / 4;
  ([['Área construída', `${num(o.areaConstruida)} m²`], ['Padrão de construção', nomePadrao], ['Custo total da obra', R$(o.total)], ['Lucro estimado', R$(o.venda.lucro)]] as [string, string][]).forEach(([k, v], i) => {
    const x = M + i * (w4 + 3);
    doc.setDrawColor(90, 98, 120); doc.setLineWidth(0.3); doc.rect(x, yc, w4, 20);
    fonte(6.6, 'bold', [170, 175, 195]); doc.text(t(k.toUpperCase()), x + 3.5, yc + 6);
    let tam = 11.5; fonte(tam, 'bold', [255, 255, 255]); while (tam > 7.5 && doc.getTextWidth(t(v)) > w4 - 7) { tam -= 0.5; doc.setFontSize(tam); }
    doc.text(t(v), x + 3.5, yc + 14.5);
  });
  yc += 32;
  fonte(8, 'normal', [190, 195, 210]);
  doc.text(doc.splitTextToSize(t(AVISO_ORCAMENTO), UTIL) as string[], M, yc);
  preparadoPorNaCapa(doc, marca, M, ALT - 24, UTIL, fonte, t);

  // ================= RESUMO =================
  novaPagina();
  aviso('Estudo preliminar', [AVISO_ORCAMENTO, 'Os valores por m² são referências regionais por padrão de acabamento e podem ser ajustados. Terreno, incorporação, registro, comercialização e impostos sobre a venda não estão incluídos.']);
  titulo('Resumo do orçamento');
  paragrafo(`Orçamento do cenário "${c.nome}" do estudo ${e.codigo || ''}: ${c.descricaoUnidades}, ${num(o.areaConstruida)} m² construídos em ${c.pavimentos} pavimento(s). Padrão de construção ${nomePadrao.toLowerCase()}${o.precoM2 !== o.precoM2Tabela ? ' (com custo por m² informado por quem pediu o orçamento)' : ''}; prazo estimado de ${o.prazoMeses} meses.`);
  kpis([['Custo direto', R$(o.custoDireto)], ['Custos indiretos', R$(o.totalIndiretos)], ['Outorga onerosa', R$(o.outorga)], ['Total', R$(o.total)]], true);
  kpis([['Total por m² construído', `${R$(o.totalPorM2)}/m²`], ['Área equivalente', `${num(o.areaEquivalente)} m²`], o.porUnidade ? ['Por unidade', R$(o.porUnidade)] : ['Unidades', `${o.unidades}`], ['Prazo', `${o.prazoMeses} meses`]]);
  if (p.observacoes?.trim()) { fonte(9, 'bold'); espaco(10); doc.text('Observações de quem pediu o orçamento', M, y); y += 5; paragrafo(p.observacoes); }

  titulo('Comparativo entre os padrões');
  paragrafo('Mesmo projeto e mesmas áreas, mudando só o padrão de construção. O padrão escolhido aparece destacado.');
  tabela(['Padrão', 'Custo total da obra', 'Lucro estimado', 'Margem'],
    o.comparativo.map((x) => [x.nome, R$(x.total), R$(x.lucro), pct(x.margem)]), [1.3, 1.6, 1.6, 1],
    { destaque: o.comparativo.findIndex((x) => x.padrao === p.padrao) });
  if (o.custoCubEstudo) paragrafo(`Referência: no estudo de viabilidade o custo de obra pelo CUB/SC médio foi estimado em ${R$(o.custoCubEstudo)}. O CUB não inclui fundações especiais, elevadores, projetos e outros itens que este orçamento considera.`, 8.6, CINZA);

  // ================= ÁREAS =================
  espaco(40 + o.pavimentos.length * 6.4);   // título, texto e tabela de áreas na mesma página
  titulo('Áreas e área equivalente');
  paragrafo('Cada tipo de área pesa diferente no custo (NBR 12721, simplificada): garagem 0,65; subsolo 1,25 (escavação e contenção); demais áreas 1,00.');
  tabela(['Pavimento', 'Uso', 'Área (m²)', 'Peso', 'Área equivalente (m²)'],
    [...o.pavimentos.map((x) => [x.nivel, x.rotulo, num(x.area), num(x.fator, 2), num(x.areaEquivalente)]),
      ['Total', '', num(o.areaConstruida), '', num(o.areaEquivalente)]],
    [1.2, 1.8, 1, 0.7, 1.4], { alinhar: ['l', 'l', 'r', 'r', 'r'], total: true });

  // ================= ETAPAS =================
  espaco(60);
  titulo('Orçamento detalhado por etapa');
  paragrafo(`Distribuição do custo direto pelas etapas da obra, típica de ${NOME_CATEGORIA[o.categoria].toLowerCase()}. Nos padrões mais altos, os acabamentos ganham peso.`);
  tabela(['Etapa', '% do custo direto', 'Valor'],
    [...o.etapas.map((x) => [x.nome, pct(x.pct), R$(x.valor)]), ['Custo direto da obra', '100,0%', R$(o.custoDireto)]],
    [3.4, 1, 1.2], { total: true });
  // barras
  espaco(o.etapas.length * 5.2 + 10);
  const maxP = Math.max(...o.etapas.map((x) => x.pct));
  for (const x of o.etapas) {
    fonte(7.2, 'normal', CINZA); doc.text(t(x.nome), M, y, { maxWidth: 62 });
    doc.setFillColor(...ACENTO_CLARO); doc.rect(M + 64, y - 2.8, UTIL - 80, 3.4, 'F');
    doc.setFillColor(...ACENTO); doc.rect(M + 64, y - 2.8, (UTIL - 80) * (x.pct / maxP), 3.4, 'F');
    fonte(7.2, 'bold'); doc.text(pct(x.pct), LARG - M, y, { align: 'right' });
    y += 5.2;
  }
  y += 4;

  espaco(30 + (o.indiretos.length + 3) * 6.2);
  titulo('Custos indiretos e total');
  tabela(['Item', 'Base', '%', 'Valor'],
    [['Custo direto da obra', '', '', R$(o.custoDireto)],
      ...o.indiretos.map((i) => [i.nome, i.base, `${num(i.pct, 1)}%`, R$(i.valor)]),
      ['Outorga onerosa do direito de construir', 'estudo de viabilidade', '', R$(o.outorga)],
      ['Total estimado da obra', '', '', R$(o.total)]],
    [3.2, 1.3, 0.6, 1.2], { total: true });

  // ================= RESULTADO =================
  const v = o.venda;
  espaco(110);
  titulo('Resultado do empreendimento');
  paragrafo(`Estimativa geral com venda de ${num(v.areaPrivativa)} m² privativos a ${R$(v.precoM2)}/m²${v.terreno === 'permuta' ? `, terreno em permuta de ${pct(v.permutaPct)} do VGV` : v.terreno === 'compra' ? `, terreno comprado por ${R$(v.valorTerreno)}` : ', terreno sem custo'}, impostos pelo RET (patrimônio de afetação) e corretagem sobre a venda.`);
  kpis([['VGV', R$(v.vgv)], ['Lucro estimado', R$(v.lucro)], ['Margem sobre VGV', pct(v.margem)], ['Retorno sobre o custo', pct(v.roi)]], true);
  tabela(['Item', 'Critério', 'Valor'], [
    ['VGV (valor geral de vendas)', `${num(v.areaPrivativa)} m² × ${R$(v.precoM2)}/m²`, R$(v.vgv)],
    ...(v.permutaValor ? [['(-) Permuta do terreno', `${pct(v.permutaPct)} do VGV`, R$(-v.permutaValor)]] : []),
    ['(-) Impostos (RET – patrimônio de afetação)', `${pct(v.impostosPct)} da venda`, R$(-v.impostos)],
    ['(-) Corretagem', `${pct(v.corretagemPct)} da venda`, R$(-v.corretagem)],
    ['(-) Custo da obra', 'direto + indiretos deste orçamento', R$(-v.custoObra)],
    ...(v.taxaAdm ? [['(-) Taxa de administração', `${pct(v.taxaAdmPct)} do custo da obra`, R$(-v.taxaAdm)]] : []),
    ...(v.outorga ? [['(-) Outorga onerosa', 'estudo de viabilidade', R$(-v.outorga)]] : []),
    ...(v.valorTerreno ? [['(-) Terreno', 'compra', R$(-v.valorTerreno)]] : []),
    ['Lucro estimado', `margem ${pct(v.margem)} · retorno ${pct(v.roi)}`, R$(v.lucro)],
  ], [2.6, 2, 1.3], { total: true, alinhar: ['l', 'l', 'r'] });
  paragrafo('Os impostos e a corretagem incidem sobre as unidades vendidas pelo incorporador (as unidades da permuta ficam com o dono do terreno). Não inclui custo financeiro, incorporação/registro nem marketing.', 8.4, CINZA);

  // ================= QUANTITATIVOS =================
  titulo('Quantitativos estimados');
  paragrafo('Quantidades aproximadas pelos índices médios por m² de obras semelhantes. Servem para planejar compras e conferir o orçamento; os projetos executivos definem as quantidades reais.');
  tabela(['Item', 'Quantidade', 'Unidade', 'Critério'], o.quantitativos.map((q) => [q.nome, num(q.quantidade), q.unidade, q.obs || 'índice médio por m²']), [2.2, 1, 0.7, 2.1], { alinhar: ['l', 'r', 'l', 'l'] });

  // ================= CRONOGRAMA =================
  espaco(110);
  titulo('Prazo e cronograma físico-financeiro');
  paragrafo(`Prazo estimado de ${o.prazoMeses} meses. O gráfico mostra o desembolso mensal (barras) e o acumulado (linha). A outorga entra no primeiro mês, antes do alvará; os custos indiretos acompanham a obra.`);
  const gx = M + 12, gw = UTIL - 14, gh = 62;
  espaco(gh + 22);
  const g0 = y + gh;
  const maxMes = Math.max(...o.cronograma.map((x) => x.valor));
  doc.setDrawColor(...LINHA); doc.setLineWidth(0.2);
  for (let k = 0; k <= 4; k++) { const yy = g0 - (gh * k) / 4; doc.line(gx, yy, gx + gw, yy); fonte(6.5, 'normal', CINZA); doc.text(`${k * 25}%`, gx + gw + 1, yy + 1); }
  const bw = gw / o.cronograma.length;
  o.cronograma.forEach((x, i) => {
    const h = (x.valor / maxMes) * gh * 0.62;
    doc.setFillColor(...ACENTO); doc.rect(gx + i * bw + bw * 0.15, g0 - h, bw * 0.7, h, 'F');
    if (o.cronograma.length <= 24 || i % 2 === 0) { fonte(6, 'normal', CINZA); doc.text(String(x.mes), gx + i * bw + bw / 2, g0 + 3.5, { align: 'center' }); }
  });
  doc.setDrawColor(...AMBAR); doc.setLineWidth(0.7);
  o.cronograma.forEach((x, i) => {
    const px = gx + i * bw + bw / 2, py = g0 - gh * x.pctAcumulado;
    if (i) { const a = o.cronograma[i - 1]; doc.line(gx + (i - 1) * bw + bw / 2, g0 - gh * a.pctAcumulado, px, py); }
    doc.setFillColor(...AMBAR); doc.circle(px, py, 0.7, 'F');
  });
  fonte(6.5, 'normal', CINZA); doc.text('mês', gx + gw / 2, g0 + 8, { align: 'center' });
  doc.text('maior mês', gx - 2, g0 - gh * 0.62, { align: 'right' }); doc.text(t(R$(maxMes)), gx - 2, g0 - gh * 0.62 + 3, { align: 'right' });
  y = g0 + 14;
  const passo = o.cronograma.length > 24 ? 3 : o.cronograma.length > 12 ? 2 : 1;
  tabela(['Mês', 'Desembolso no mês', 'Acumulado', '% acumulado'],
    o.cronograma.filter((x, i) => i % passo === passo - 1 || i === o.cronograma.length - 1).map((x) => [`${x.mes}`, R$(x.valor), R$(x.acumulado), pct(x.pctAcumulado)]),
    [0.6, 1.4, 1.4, 1], { tam: 8 });
  if (passo > 1) paragrafo(`Tabela resumida a cada ${passo} meses; o desembolso mostrado é o do mês indicado.`, 8, CINZA);

  // ================= PREMISSAS =================
  titulo('Premissas, exclusões e responsabilidade');
  paragrafo([
    `Custo de construção pela tabela de referência regional do padrão ${nomePadrao.toLowerCase()} (${NOME_CATEGORIA[o.categoria].toLowerCase()}), aplicada sobre a área equivalente.`,
    'Inclui: materiais, mão de obra, equipamentos e encargos da construção; projetos; aprovações e taxas; ligações definitivas; administração da obra; seguros e controle tecnológico; contingência; outorga onerosa do estudo.',
    'O custo da obra não inclui: terreno e ITBI, incorporação e registro, marketing e stand de vendas, mobiliário e decoração das unidades, financiamento e juros de obra, reajustes de preço durante a obra. Terreno, impostos (RET) e corretagem entram só no resultado do empreendimento.',
    'Fundações consideram solo comum. Sondagem, solo mole, rocha ou lençol freático alto podem mudar bastante o custo de fundações e subsolo.',
  ].join('\n'), 9);
  aviso('Importante', [AVISO_ORCAMENTO, 'Este documento não é proposta comercial nem contrato de empreitada. Use-o para a análise de viabilidade e para a conversa inicial com construtoras e investidores.']);
  if (marca && (marca.nome || marca.assinatura)) { espaco(48); y += 12; y += blocoAssinatura(doc, marca, LARG / 2, y, fonte, t, 'Orçamento preparado por') + 4; }

  // rodapé
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, ALT - 13, LARG - M, ALT - 13);
    fonte(7, 'normal', CINZA);
    doc.text(t(`Orçamento preliminar gerado pelo Ajuda Imob Viabilidades em ${new Date().toLocaleDateString('pt-BR')} · estimativa: confirmar com projetos e orçamento executivo`), M, ALT - 8.5);
    doc.text(`${i} / ${n}`, LARG - M, ALT - 8.5, { align: 'right' });
  }
  return doc;
}
