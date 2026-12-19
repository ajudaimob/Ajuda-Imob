// Gera o PDF do estudo de viabilidade (jsPDF, no navegador).
import { jsPDF } from 'jspdf';
import { desenhoCorte, desenhoImplantacao } from './desenhos';
import { REFERENCIAS_LEGAIS } from './legislacao';
import { parecerAutomatico, SECOES_PARECER } from './parecer';
import type { Cenario, EstudoViabilidade } from './tipos';
import { imagemVolumetria } from './volumetria';

const ROXO: [number, number, number] = [91, 63, 209];
const AZUL: [number, number, number] = [37, 99, 235];
const CINZA: [number, number, number] = [107, 114, 128];
const ESCURO: [number, number, number] = [17, 24, 39];
const M = 16, LARG = 210, ALT = 297, UTIL = LARG - 2 * M;

let FONTE = 'helvetica';
let fonteUnicode = false;
const t = (s: unknown) => fonteUnicode ? String(s ?? '').replace(/[\u{10000}-\u{10FFFF}]/gu, '') : String(s ?? '')
  .replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/≥/g, '>=').replace(/≤/g, '<=')
  .replace(/≈/g, '~').replace(/→/g, '->').replace(/•/g, '-').replace(/\u00a0/g, ' ').replace(/[^\x00-\xff]/g, '');
const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 2) => (n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n?: number) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const ADEQ: Record<string, string> = { adequado: 'Adequado', condicionado: 'Condicionado', verificar: 'Verificar', inadequado: 'Não viável' };

async function carregarFonte(doc: jsPDF) {
  try {
    const b64 = async (url: string) => {
      const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    };
    const [reg, bold] = await Promise.all([b64('/fonts/LiberationSans-Regular.ttf'), b64('/fonts/LiberationSans-Bold.ttf')]);
    doc.addFileToVFS('LiberationSans-Regular.ttf', reg); doc.addFont('LiberationSans-Regular.ttf', 'liberation', 'normal');
    doc.addFileToVFS('LiberationSans-Bold.ttf', bold); doc.addFont('LiberationSans-Bold.ttf', 'liberation', 'bold');
    FONTE = 'liberation'; fonteUnicode = true;
  } catch (err) { console.warn('Fonte do PDF não carregada, usando Helvetica', err); FONTE = 'helvetica'; fonteUnicode = false; }
}

export async function gerarPDF(e: EstudoViabilidade): Promise<jsPDF> {
  const r = e.resultado!;
  const par = { ...parecerAutomatico(e, r), ...(e.parecer || {}) };
  const rec = r.cenarios.find((c) => c.id === r.recomendado)!;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  await carregarFonte(doc);
  const codigo = e.codigo || 'VIA-RASCUNHO';
  let y = M;

  const cabecalho = () => {
    doc.setFillColor(...ROXO); doc.rect(0, 0, LARG, 11, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont(FONTE, 'bold'); doc.setFontSize(9);
    doc.text('AJUDA IMOB', M, 7.2);
    doc.setFont(FONTE, 'normal');
    doc.text(t(`Estudo de Viabilidade ${codigo}  |  ${e.nomeEstudo}`), LARG - M, 7.2, { align: 'right' });
    y = 20;
  };
  const novaPagina = () => { doc.addPage(); cabecalho(); };
  const espaco = (h: number) => { if (y + h > ALT - 18) novaPagina(); };
  const titulo = (s: string) => {
    espaco(16);
    doc.setTextColor(...ROXO); doc.setFont(FONTE, 'bold'); doc.setFontSize(14); doc.text(t(s), M, y);
    doc.setDrawColor(...ROXO); doc.setLineWidth(0.6); doc.line(M, y + 2, M + 24, y + 2);
    y += 9;
  };
  const subtitulo = (s: string) => { espaco(10); doc.setTextColor(...ESCURO); doc.setFont(FONTE, 'bold'); doc.setFontSize(11); doc.text(t(s), M, y); y += 6; };
  const paragrafo = (s: string, tam = 10, cor = ESCURO) => {
    doc.setFont(FONTE, 'normal'); doc.setFontSize(tam); doc.setTextColor(...cor);
    for (const bloco of t(s).split('\n').filter(Boolean)) {
      const linhas = doc.splitTextToSize(bloco, UTIL) as string[];
      for (const l of linhas) { espaco(5.2); doc.text(l, M, y); y += tam * 0.47; }
      y += 2;
    }
  };
  const tabela = (cab: string[], linhas: string[][], larg: number[], opts: { tam?: number; links?: (string | undefined)[] } = {}) => {
    const tam = opts.tam ?? 8.5;
    const total = larg.reduce((s, x) => s + x, 0);
    const L = larg.map((x) => (x / total) * UTIL);
    const linhaTab = (cel: string[], header: boolean, i: number) => {
      doc.setFont(FONTE, header ? 'bold' : 'normal'); doc.setFontSize(tam);
      const partes = cel.map((c, k) => doc.splitTextToSize(t(c), L[k] - 3) as string[]);
      const h = Math.max(...partes.map((p) => p.length)) * tam * 0.42 + 3;
      espaco(h + 1);
      if (header) { doc.setFillColor(...ROXO); doc.rect(M, y - 4, UTIL, h, 'F'); doc.setTextColor(255, 255, 255); }
      else { if (i % 2) { doc.setFillColor(245, 243, 255); doc.rect(M, y - 4, UTIL, h, 'F'); } doc.setTextColor(...ESCURO); }
      let x = M;
      partes.forEach((p, k) => {
        if (!header && k === 0 && opts.links?.[i]) { doc.setTextColor(...AZUL); doc.textWithLink(p[0], x + 1.5, y, { url: opts.links[i]! }); if (p.length > 1) doc.text(p.slice(1), x + 1.5, y + tam * 0.42); doc.setTextColor(...ESCURO); }
        else doc.text(p, x + 1.5, y);
        x += L[k];
      });
      y += h;
    };
    linhaTab(cab, true, 0);
    linhas.forEach((l, i) => linhaTab(l, false, i));
    y += 3;
  };
  const caixa = (titulo: string, texto: string, cor: [number, number, number], fundo: [number, number, number]) => {
    doc.setFontSize(9.5); doc.setFont(FONTE, 'normal');
    const linhas = doc.splitTextToSize(t(texto), UTIL - 8) as string[];
    const h = linhas.length * 4.4 + 11;
    espaco(h + 2);
    doc.setFillColor(...fundo); doc.setDrawColor(...cor); doc.setLineWidth(0.4); doc.roundedRect(M, y - 4, UTIL, h, 2, 2, 'FD');
    doc.setTextColor(...cor); doc.setFont(FONTE, 'bold'); doc.text(t(titulo), M + 4, y + 1.5);
    doc.setTextColor(...ESCURO); doc.setFont(FONTE, 'normal'); doc.text(linhas, M + 4, y + 7);
    y += h + 3;
  };
  const kpis = (itens: [string, string][]) => {
    const w = (UTIL - (itens.length - 1) * 3) / itens.length;
    espaco(22);
    itens.forEach(([rot, val], i) => {
      const x = M + i * (w + 3);
      doc.setFillColor(245, 243, 255); doc.roundedRect(x, y - 4, w, 19, 2, 2, 'F');
      doc.setTextColor(...CINZA); doc.setFont(FONTE, 'normal'); doc.setFontSize(7.5); doc.text(t(rot), x + 3, y + 1);
      doc.setTextColor(...ROXO); doc.setFont(FONTE, 'bold'); doc.setFontSize(12); doc.text(t(val), x + 3, y + 9.5);
    });
    y += 21;
  };
  const imagem = (url: string, w: number, h: number, x = M) => { espaco(h + 2); doc.addImage(url, 'PNG', x, y - 2, w, h, undefined, 'FAST'); y += h + 2; };

  // ---------------- CAPA ----------------
  doc.setFillColor(...ROXO); doc.rect(0, 0, LARG, 64, 'F');
  doc.setFillColor(...AZUL); doc.rect(0, 64, LARG, 2.5, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont(FONTE, 'bold'); doc.setFontSize(11); doc.text('AJUDA IMOB', M, 16);
  doc.setFontSize(24); doc.text('Estudo de Viabilidade', M, 34);
  doc.setFontSize(13); doc.setFont(FONTE, 'normal'); doc.text(t(e.nomeEstudo), M, 44);
  doc.setFontSize(11); doc.text(t(`Nº ${codigo}`), M, 54);
  doc.text(t(new Date(e.criadoEm.length === 10 ? e.criadoEm + 'T12:00:00' : e.criadoEm).toLocaleDateString('pt-BR')), LARG - M, 54, { align: 'right' });
  y = 74;
  const iso = imagemVolumetria(r, rec, 1600, 1000, 'iso');
  doc.addImage(iso, 'PNG', M, y, UTIL, UTIL * 0.625, undefined, 'FAST');
  y += UTIL * 0.625 + 6;
  doc.setTextColor(...CINZA); doc.setFontSize(8.5); doc.text(t(`Volumetria do cenário recomendado: ${rec.nome}`), M, y); y += 7;
  const info: [string, string][] = [
    ['Solicitante', e.solicitante], ['Endereço', `${e.consulta?.endereco || e.geoportal?.endereco || '-'} - ${e.geoportal?.bairro || e.consulta?.distrito || ''}, Florianópolis/SC`],
    ['Inscrição imobiliária', e.consulta?.inscricaoImobiliaria || e.geoportal?.inscricao || '-'], ['Zoneamento', `${r.zonaPrincipal.nome} - ${r.zonaPrincipal.descricao}`],
    ['Tipo de estudo', e.perfil === 'profissional' ? `Profissional${e.responsavelTecnico ? ` - ${e.responsavelTecnico.nome}${e.responsavelTecnico.registro ? ` (${e.responsavelTecnico.registro})` : ''}` : ''}` : 'Automático (documentos enviados)'],
  ];
  doc.setFontSize(10);
  for (const [k, v] of info) { doc.setFont(FONTE, 'bold'); doc.setTextColor(...ESCURO); doc.text(t(k), M, y); doc.setFont(FONTE, 'normal'); doc.text(doc.splitTextToSize(t(v), UTIL - 45), M + 45, y); y += 6.5; }
  y += 2;
  kpis([['Área do terreno', `${num(r.areaReferencia, 0)} m²`], ['Pavimentos máx.', `${r.pavimentosMaximosIncentivados}`], ['VGV estimado', R$(rec.financeiro.vgv)], ['Outorga aprox.', R$(rec.outorga.valor)]]);

  // ---------------- RESUMO ----------------
  novaPagina();
  titulo('Resumo executivo');
  paragrafo(par.resumo);
  if (r.alertasDocumentos.length || r.divergenciasArea.length) caixa('Atenção aos documentos', [...r.alertasDocumentos, ...r.divergenciasArea].join('\n'), [185, 28, 28], [254, 242, 242]);
  subtitulo('Cenário recomendado');
  tabela(['Item', 'Valor'], [
    ['Cenário', rec.nome], ['Produto', rec.descricaoUnidades], ['Pavimentos / altura', `${rec.pavimentos} pav. / ${num(rec.alturaTotal, 1)} m`],
    ['Área construída total', `${num(rec.areaConstruidaTotal)} m²`], ['Área computável (CA)', `${num(rec.areaComputavel)} m² (CA ${num(rec.caUtilizado)})`],
    ['Área privativa vendável', `${num(rec.areaPrivativa)} m²`], ['Vagas', `${rec.vagas}`], ['Incentivos usados', rec.incentivos.join(', ') || '-'],
    ['Outorga onerosa estimada', R$(rec.outorga.valor)], ['VGV', R$(rec.financeiro.vgv)], ['Margem / ROI', `${pct(rec.financeiro.margem)} / ${pct(rec.financeiro.roi)}`],
  ], [1, 2]);

  // ---------------- TERRENO ----------------
  titulo('O terreno');
  paragrafo(par.terreno);
  const mat = e.matricula;
  tabela(['Fonte', 'Dado'], [
    ['Consulta de viabilidade', `Nº ${e.consulta?.numero || '-'} de ${e.consulta?.dataEmissao || '-'} - inscrição ${e.consulta?.inscricaoImobiliaria || '-'} - área no cadastro ${num(e.consulta?.areaCadastro)} m²`],
    ['Geoportal (GeoFloripa)', `${e.geoportal?.encontrado ? `Lote localizado - polígono ${num(e.geoportal?.areaPoligono)} m² - ${e.geoportal?.plusCode || ''}` : 'Lote não localizado'}`],
    ['Matrícula', mat ? `${mat.numero || '-'} - ${mat.cartorio || ''} - ${num(mat.area)} m² - inscrição ${mat.inscricaoImobiliaria || '-'}` : 'Não enviada'],
    ['Proprietários', mat?.proprietarios?.map((p) => p.nome).join('; ') || '-'],
    ['Ônus ativos', mat?.onusAtivos?.length ? mat.onusAtivos.join('; ') : 'Nenhum identificado'],
    ['Ônus cancelados', mat?.onusCancelados?.join('; ') || '-'],
    ['Construções averbadas', mat?.construcoesAverbadas?.join('; ') || '-'],
    ['Área adotada no estudo', `${num(r.areaReferencia)} m² (área útil ${num(r.areaUtil)} m²) - testada ~${num(r.lote.testada)} m, profundidade média ~${num(r.lote.profundidade)} m`],
  ], [1, 3]);
  const via = e.consulta?.via || e.geoportal?.via;
  if (rec.niveis.length) { subtitulo('Implantação do cenário recomendado'); imagem(desenhoImplantacao(r, rec, 1400, 1000, via?.nome || 'Via'), UTIL, UTIL * 0.714); }
  const bi = e.geoportal?.bairroInfo;
  if (bi) { subtitulo(`Bairro ${bi.nome}`); tabela(['População 2022', 'Domicílios', 'Moradores/domicílio', 'Densidade (hab/km²)', 'Região'], [[num(bi.populacao, 0), num(bi.domicilios, 0), num(bi.mediaMoradores), num(bi.densidade, 0), bi.regiao || '-']], [1, 1, 1, 1, 1.4]); }

  // ---------------- ZONEAMENTO ----------------
  titulo('Zoneamento e índices (Anexo F01)');
  paragrafo(par.zoneamento);
  const z = r.zonaPrincipal;
  tabela(['Parâmetro', 'Valor', 'Parâmetro', 'Valor'], [
    ['Zoneamento', z.nome, 'Pavimentos padrão', `${z.pavimentos}`],
    ['Taxa de ocupação', pct(z.taxaOcupacao), 'Taxa de impermeabilização', pct(z.taxaImpermeabilizacao)],
    ['Altura máx. fachada', `${num(z.alturaFachada, 1)} m`, 'Altura máx. cumeeira', `${num(z.alturaCumeeira, 1)} m`],
    ['CA mínimo', num(z.caMinimo), 'CA básico', num(z.caBasico)],
    ['Acréscimo por OODC', num(z.caOODC), 'Subsolo (TDC)', num(z.caSubsolo)],
    ['CA máximo total', num(z.caMaximo), 'Lote mínimo / testada', z.areaMinimaLote ? `${z.areaMinimaLote} m² / ${z.testadaMinima} m` : '-'],
  ], [1.2, 1, 1.2, 1]);
  if (via) {
    subtitulo('Sistema viário');
    tabela(['Via', 'Hierarquia', 'Faixa de domínio', 'Edificação ao eixo', 'Muro ao eixo', 'Passeio'], [[via.nome, via.hierarquia || '-', `${num(via.faixaDominio)} m`, `${num(via.afastamentoEdificacaoEixo)} m`, `${num(via.alinhamentoMuroEixo)} m`, `${num(via.larguraPasseio)} m`]], [1.4, 1.3, 1, 1, 1, 0.8]);
  }

  // ---------------- INCENTIVOS E OUTORGA ----------------
  titulo('Incentivos urbanísticos');
  tabela(['Incentivo', 'Base legal', 'Aplica?', 'Efeito'], r.incentivosAplicaveis.map((i) => [i.nome, i.artigo, i.aplica ? 'Sim' : 'Não', `${i.efeito}${i.observacao ? ` ${i.observacao}` : ''}`]), [1.3, 1.1, 0.5, 2.6], { tam: 7.8 });
  subtitulo('Outorga onerosa do direito de construir - valor aproximado');
  paragrafo('Cálculo pela LC 755/2023, Art. 4º: CP = PGUrb x FM x IE, onde PGUrb é o valor da Planta Genérica Urbanística da face de quadra, FM é a área computável construída acima do CA básico (1,0) e IE é o índice de estímulo do uso (adotado 1,00, sem desconto, salvo ajuste do profissional).', 9, CINZA);
  tabela(['Cenário', 'Área computável', 'Excedente ao CA básico', 'PGUrb (R$/m²)', 'IE', 'Outorga'],
    r.cenarios.filter((c) => c.adequacao !== 'inadequado' && c.pavimentos > 0).map((c) => [c.nome, `${num(c.areaComputavel)} m²`, `${num(c.outorga.areaExcedente)} m²`, num(c.outorga.pgUrb), num(c.outorga.ie), R$(c.outorga.valor)]), [2.2, 1, 1.1, 0.9, 0.5, 1]);
  paragrafo(par.incentivos, 9);

  // ---------------- AMBIENTAL ----------------
  titulo('Restrições ambientais');
  paragrafo(par.ambiental);
  const restr = e.geoportal?.restricoes || [];
  if (restr.length) tabela(['Camada', 'Tipo', 'Área afetada', 'Fonte'], restr.map((x) => [x.camada, x.tipo, x.areaAfetada ? `${num(x.areaAfetada)} m² (${pct(x.percentual)})` : '-', x.fonte]), [2, 1, 1, 1]);
  if (e.consulta?.restricoesOutras?.length) { subtitulo('Outras condicionantes da consulta'); paragrafo(e.consulta.restricoesOutras.join('\n'), 9); }

  // ---------------- TIPOLOGIAS ----------------
  titulo('O que pode ser construído');
  paragrafo(par.tipologias);
  tabela(['Cenário', 'Situação', 'Pav.', 'Área constr.', 'Produto', 'Outorga', 'VGV', 'Margem'],
    r.cenarios.map((c) => [c.nome + (c.id === r.recomendado ? ' (recomendado)' : ''), ADEQ[c.adequacao], `${c.pavimentos}`, `${num(c.areaConstruidaTotal, 0)} m²`, c.descricaoUnidades, R$(c.outorga.valor), R$(c.financeiro.vgv), c.financeiro.vgv ? pct(c.financeiro.margem) : '-']),
    [2, 0.9, 0.4, 0.9, 2, 0.9, 1, 0.7], { tam: 7.4 });

  const detalhar = r.cenarios.filter((c) => c.niveis.length && c.adequacao !== 'inadequado');
  for (const c of detalhar) {
    novaPagina();
    titulo(c.nome + (c.id === r.recomendado ? ' - recomendado' : ''));
    kpis([['Pavimentos', `${c.pavimentos}`], ['Área construída', `${num(c.areaConstruidaTotal, 0)} m²`], ['Unidades', `${c.unidades}`], ['Outorga', R$(c.outorga.valor)], ['VGV', R$(c.financeiro.vgv)]]);
    const w2 = (UTIL - 4) / 2;
    espaco(w2 * 0.72 + 4);
    doc.addImage(imagemVolumetria(r, c, 1200, 860, 'iso'), 'PNG', M, y - 2, w2, w2 * 0.716, undefined, 'FAST');
    doc.addImage(desenhoCorte(r, c, 1200, 860), 'PNG', M + w2 + 4, y - 2, w2, w2 * 0.716, undefined, 'FAST');
    y += w2 * 0.716 + 4;
    tabela(['Pavimento', 'Uso', 'Área do piso', 'Cota', 'Computável'], c.niveis.map((n) => [n.nivel, n.uso, `${num(n.areaPiso)} m²`, `${num(n.cotaBase + n.altura, 1)} m`, n.computavel ? 'Sim' : 'Não']), [1.2, 1, 1, 0.8, 0.8]);
    tabela(['Indicador', 'Valor', 'Indicador', 'Valor'], [
      ['Situação no zoneamento', ADEQ[c.adequacao], 'Incentivos', c.incentivos.join(', ') || '-'],
      ['CA utilizado', num(c.caUtilizado), 'TO do térreo', pct(c.taxaOcupacaoTerreo)],
      ['Afastamento frontal', `${num(c.afastamentoFrontal)} m`, 'Afastamento lateral máx.', `${num(c.afastamentoLateralMax)} m`],
      ['Área privativa', `${num(c.areaPrivativa)} m²`, 'Vagas', `${c.vagas}`],
      ['Custo de obra (CUB)', R$(c.financeiro.custoObra), 'Custos indiretos', R$(c.financeiro.custosIndiretos)],
      ['Impostos e comercialização', R$(c.financeiro.impostos), 'Terreno / permuta', R$(c.financeiro.terreno)],
      ['Lucro estimado', R$(c.financeiro.lucro), 'Margem / ROI', `${pct(c.financeiro.margem)} / ${pct(c.financeiro.roi)}`],
      ['Valor máx. do terreno', R$(c.financeiro.valorResidualTerreno), 'Unid. em permuta', `${num(c.financeiro.permutaUnidades, 1)}`],
    ], [1.3, 1, 1.3, 1], { tam: 8 });
    paragrafo(`Outorga: ${c.outorga.formula}.`, 8.5, CINZA);
    if (c.observacoes.length) paragrafo(c.observacoes.map((o) => `- ${o}`).join('\n'), 8.5, CINZA);
  }
  const outros = r.cenarios.filter((c) => !c.niveis.length || c.adequacao === 'inadequado');
  if (outros.length) { espaco(30); subtitulo('Outras alternativas avaliadas'); for (const c of outros) paragrafo(`${c.nome}: ${c.descricaoUnidades}. ${c.observacoes.join(' ')}`, 9); }

  // ---------------- MERCADO ----------------
  if (e.mercado) {
    novaPagina();
    titulo(`Pesquisa de mercado - raio de ${e.mercado.raioKm} km`);
    paragrafo(par.mercado);
    kpis([['Apartamentos (R$/m²)', R$(e.mercado.medianaM2Apartamento)], ['Salas/lojas (R$/m²)', R$(e.mercado.medianaM2Comercial)], ['Casas (R$/m²)', R$(e.mercado.medianaM2Casa)], ['Anúncios', `${e.mercado.anuncios.length}`]]);
    tabela(['Anúncio (clique para abrir)', 'Tipo', 'Bairro', 'Dist.', 'Área', 'Preço', 'R$/m²'],
      e.mercado.anuncios.map((a) => [a.titulo, a.tipo, a.bairro || '-', a.distanciaKm !== undefined ? `${num(a.distanciaKm, 1)} km` : '-', a.areaPrivativa ? `${num(a.areaPrivativa, 0)} m²` : '-', R$(a.preco), R$(a.precoM2)]),
      [2.6, 0.9, 1, 0.5, 0.6, 0.9, 0.8], { tam: 7.2, links: e.mercado.anuncios.map((a) => a.url) });
    paragrafo(`Pesquisa feita em ${new Date(e.mercado.dataPesquisa + 'T12:00:00').toLocaleDateString('pt-BR')} com anúncios públicos de portais e imobiliárias; preço pedido não é preço de fechamento. Distâncias estimadas pelo bairro quando o anúncio não informa o endereço. ${e.mercado.observacoes?.join(' ') || ''}`, 8.5, CINZA);
  }

  // ---------------- RISCOS / PRÓXIMOS PASSOS / PROFISSIONAL ----------------
  titulo('Riscos e pontos de atenção'); paragrafo(par.riscos);
  titulo('Próximos passos'); paragrafo(par.proximosPassos);
  if (e.notasProfissional) { titulo('Parecer do profissional'); paragrafo(e.notasProfissional); }
  titulo('Premissas do estudo');
  const p = e.premissas;
  tabela(['Premissa', 'Valor', 'Premissa', 'Valor'], [
    ['Preço de venda residencial', `${R$(p.precoM2Venda)}/m²`, 'Preço comercial', `${R$(p.precoM2Comercial)}/m²`],
    ['CUB/SC adotado', `${R$(p.cub)}/m²`, 'Padrão construtivo', `x ${num(p.fatorPadrao)}`],
    ['Unidade-tipo', `${p.areaUnidade} m² privativos`, 'Eficiência privativa', pct(p.eficienciaPrivativa)],
    ['Vagas por unidade', `${p.vagasPorUnidade}`, 'Pé-direito (piso a piso)', `${num(p.peDireito)} m`],
    ['Custos indiretos', pct(p.custosIndiretos), 'Impostos + comercialização', pct(p.impostosComercializacao)],
    ['Terreno', p.valorTerreno ? R$(p.valorTerreno) : `Permuta de ${pct(p.permutaPercentual)} do VGV`, 'IE da outorga', num(p.ieOutorga)],
  ], [1.3, 1, 1.3, 1], { tam: 8 });
  subtitulo('Referências legais'); paragrafo(REFERENCIAS_LEGAIS.map((x) => `- ${x}`).join('\n'), 8.5, CINZA);
  caixa('Importante', 'Este estudo é uma análise preliminar baseada nos documentos enviados, no Geoportal da Prefeitura de Florianópolis e em anúncios públicos. Não substitui a consulta de viabilidade, a aprovação de projeto pela SMDU, o licenciamento ambiental nem o levantamento topográfico, e não gera direito de construir. Valores de outorga, custos e vendas são estimativas.', CINZA, [249, 250, 251]);
  if (e.perfil === 'profissional' && e.responsavelTecnico) {
    espaco(26); y += 12; doc.setDrawColor(...ESCURO); doc.line(LARG / 2 - 40, y, LARG / 2 + 40, y);
    doc.setFontSize(9.5); doc.setTextColor(...ESCURO); doc.text(t(e.responsavelTecnico.nome), LARG / 2, y + 5, { align: 'center' });
    if (e.responsavelTecnico.registro) doc.text(t(e.responsavelTecnico.registro), LARG / 2, y + 10, { align: 'center' });
  }

  // rodapé com paginação
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.setFont(FONTE, 'normal');
    doc.text(t(`${codigo}  |  Gerado pelo Ajuda Imob em ${new Date().toLocaleDateString('pt-BR')}  |  Página ${i} de ${n}`), LARG / 2, ALT - 8, { align: 'center' });
  }
  void SECOES_PARECER;
  return doc;
}
