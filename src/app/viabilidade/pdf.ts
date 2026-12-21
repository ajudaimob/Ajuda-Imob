// Gera o PDF do estudo de viabilidade (jsPDF, no navegador) com layout de caderno técnico.
import { blocoAssinatura, logoNaCapa, logoNoCabecalho, marcaParaPDF, preparadoPorNaCapa, type MarcaUsuario } from './marca';
import { jsPDF } from 'jspdf';
import { prepararFoto } from './satelite';
import { desenhoCorte, desenhoImplantacao } from './desenhos';
import { REFERENCIAS_LEGAIS } from './legislacao';
import { parecerAutomatico } from './parecer';
import { opcoesDe } from './estudo';
import { docImovel, type Cenario, type EstudoViabilidade } from './tipos';
import { imagemVolumetria } from './volumetria';

type RGB = [number, number, number];
const TINTA: RGB = [27, 35, 51];
const ACENTO: RGB = [91, 63, 209];
const ACENTO_CLARO: RGB = [243, 241, 252];
const CINZA: RGB = [112, 118, 132];
const LINHA: RGB = [226, 228, 234];
const FUNDO: RGB = [248, 248, 251];
const M = 18, LARG = 210, ALT = 297, UTIL = LARG - 2 * M;

export let FONTE = 'helvetica';
let fonteUnicode = false;
const t = (s: unknown) => fonteUnicode ? String(s ?? '').replace(/[\u{10000}-\u{10FFFF}]/gu, '') : String(s ?? '')
  .replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/≥/g, '>=').replace(/≤/g, '<=')
  .replace(/≈/g, '~').replace(/→/g, '->').replace(/•/g, '-').replace(/\u00a0/g, ' ').replace(/[^\x00-\xff]/g, '');
/** Texto seguro para o PDF (troca caracteres que a fonte não tem). */
export const textoPDF = (s: unknown) => t(s);
const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 2) => (n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n?: number) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const ADEQ: Record<string, string> = { adequado: 'Adequado', condicionado: 'Condicionado', verificar: 'Verificar', inadequado: 'Não viável' };
const COR_ADEQ: Record<string, RGB> = { adequado: [22, 128, 61], condicionado: [180, 110, 0], verificar: [37, 99, 235], inadequado: [185, 28, 28] };
const dataBR = (s: string) => new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString('pt-BR');

export async function carregarFonte(doc: jsPDF) {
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

/** Aplica um degradê escuro na base da imagem (para o título da capa), sem faixas. */
export async function escurecerBase(url: string, fracaoVisivel: number): Promise<string> {
  const img = new Image();
  await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; img.src = url; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const fim = img.height * Math.min(1, fracaoVisivel);
  const grad = g.createLinearGradient(0, fim - img.height * 0.42, 0, fim);
  grad.addColorStop(0, 'rgba(27,35,51,0)');
  grad.addColorStop(0.55, 'rgba(27,35,51,0.55)');
  grad.addColorStop(1, 'rgba(27,35,51,0.97)');
  g.fillStyle = grad; g.fillRect(0, 0, c.width, fim);
  g.fillStyle = 'rgb(27,35,51)'; g.fillRect(0, fim, c.width, c.height - fim);
  // faixa superior escura para o nome e o número do estudo ficarem legíveis sobre o céu claro
  const topo = g.createLinearGradient(0, 0, 0, img.height * 0.16);
  topo.addColorStop(0, 'rgba(27,35,51,0.72)'); topo.addColorStop(1, 'rgba(27,35,51,0)');
  g.fillStyle = topo; g.fillRect(0, 0, c.width, img.height * 0.16);
  return c.toDataURL('image/jpeg', 0.9);
}

export async function gerarPDF(e: EstudoViabilidade): Promise<jsPDF> {
  const r = e.resultado!;
  const par = { ...parecerAutomatico(e, r), ...(e.parecer || {}) };
  const rec = r.cenarios.find((c) => c.id === r.recomendado)!;
  const via = e.consulta?.via || e.geoportal?.via;
  const op = opcoesDe(e);
  const simp = op.nivel === 'simplificado';
  const comAnuncios = op.incluirAnuncios && !!e.mercado;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  await carregarFonte(doc);
  // logomarca (PNG em public/) – se não carregar, o PDF segue só com o nome
  let logo: string | null = null;
  try { const b = await (await fetch('/logo-512.png')).blob(); logo = await new Promise<string>((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(b); }); } catch { logo = null; }
  await prepararFoto(e.resultado).catch(() => null);
  const marca: MarcaUsuario | null = await marcaParaPDF(e as EstudoViabilidade & { somenteLeitura?: boolean });
  const codigo = e.codigo || 'VIA-RASCUNHO';
  const sumario: { n: string; titulo: string; pagina: number }[] = [];
  let y = M;
  let secao = 0;

  // ---------------- primitivas ----------------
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
    if (novaPag) novaPagina(); else espaco(24);
    secao++;
    const n = String(secao).padStart(2, '0');
    sumario.push({ n, titulo: s, pagina: doc.getNumberOfPages() });
    fonte(9, 'bold', ACENTO); doc.text(n, M, y);
    fonte(16, 'bold'); doc.text(t(s), M + 9, y);
    y += 3.5; doc.setDrawColor(...TINTA); doc.setLineWidth(0.5); doc.line(M, y, M + 14, y);
    y += 8;
  };
  const subtitulo = (s: string) => { espaco(12); fonte(10.5, 'bold'); doc.text(t(s), M, y); y += 6; };
  const paragrafo = (s: string, tam = 9.8, cor: RGB = [55, 60, 72], largura = UTIL, x = M) => {
    fonte(tam, 'normal', cor);
    for (const bloco of t(s).split('\n').filter(Boolean)) {
      const linhas = doc.splitTextToSize(bloco, largura) as string[];
      for (const l of linhas) { espaco(5.4); doc.text(l, x, y); y += tam * 0.5; }
      y += 2.2;
    }
  };
  const tabela = (cab: string[], linhas: string[][], larg: number[], opts: { tam?: number; links?: (string | undefined)[]; destaque?: number; corCol?: (i: number, k: number) => RGB | undefined } = {}) => {
    const tam = opts.tam ?? 8.6;
    const total = larg.reduce((s, x) => s + x, 0);
    const L = larg.map((x) => (x / total) * UTIL);
    const cabecalhoTab = () => {
      fonte(6.8, 'bold', CINZA);
      let x = M; cab.forEach((c, k) => { doc.text(t(c.toUpperCase()), x + 1, y); x += L[k]; });
      y += 2; doc.setDrawColor(...TINTA); doc.setLineWidth(0.35); doc.line(M, y, M + UTIL, y); y += 4.2;
    };
    espaco(14); cabecalhoTab();
    linhas.forEach((cel, i) => {
      doc.setFont(FONTE, 'normal'); doc.setFontSize(tam);
      const partes = cel.map((c, k) => doc.splitTextToSize(t(c), L[k] - 2.5) as string[]);
      const h = Math.max(...partes.map((p) => p.length)) * tam * 0.43 + 2.6;
      if (y + h > ALT - 20) { novaPagina(); cabecalhoTab(); }
      if (opts.destaque === i) { doc.setFillColor(...ACENTO_CLARO); doc.rect(M, y - 3.6, UTIL, h, 'F'); }
      let x = M;
      partes.forEach((p, k) => {
        const cor = opts.corCol?.(i, k);
        fonte(tam, k === 0 || opts.destaque === i ? 'bold' : 'normal', cor || TINTA);
        if (k === 0 && opts.links?.[i]) { fonte(tam, 'normal', [37, 99, 235]); doc.textWithLink(p[0], x + 1, y, { url: opts.links[i]! }); if (p.length > 1) doc.text(p.slice(1), x + 1, y + tam * 0.43); }
        else doc.text(p, x + 1, y);
        x += L[k];
      });
      y += h;
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(M, y - 3.2, M + UTIL, y - 3.2);
    });
    y += 4;
  };
  const chaveValor = (pares: [string, string][], x: number, largura: number, tam = 9) => {
    for (const [k, v] of pares) {
      fonte(tam - 1.2, 'normal', CINZA); doc.text(t(k), x, y);
      fonte(tam, 'bold'); const lv = doc.splitTextToSize(t(v), largura * 0.58) as string[]; doc.text(lv, x + largura, y, { align: 'right' });
      y += Math.max(1, lv.length) * tam * 0.45 + 2.4;
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(x, y - 3.4, x + largura, y - 3.4);
    }
  };
  const aviso = (tituloAviso: string, linhas: string[], cor: RGB = [180, 83, 9], fundo: RGB = [255, 248, 235]) => {
    fonte(8.8);
    const quebras = linhas.map((l) => doc.splitTextToSize(t(l), UTIL - 12) as string[]);
    const h = quebras.reduce((s, q) => s + q.length * 4.1 + 1.6, 0) + 10;
    espaco(h + 2);
    doc.setFillColor(...fundo); doc.rect(M, y - 4, UTIL, h, 'F');
    doc.setFillColor(...cor); doc.rect(M, y - 4, 1.2, h, 'F');
    fonte(8.5, 'bold', cor); doc.text(t(tituloAviso.toUpperCase()), M + 6, y + 1);
    let yy = y + 7;
    fonte(8.8, 'normal', [60, 50, 40]);
    for (const q of quebras) { doc.text(q, M + 6, yy); yy += q.length * 4.1 + 1.6; }
    y += h + 4;
  };
  const kpis = (itens: [string, string][], destaque = false) => {
    const w = (UTIL - (itens.length - 1) * 3) / itens.length;
    espaco(22);
    itens.forEach(([rot, val], i) => {
      const x = M + i * (w + 3);
      if (destaque) { doc.setFillColor(...ACENTO); doc.rect(x, y - 4, w, 18, 'F'); }
      else { doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.rect(x, y - 4, w, 18); }
      fonte(6.8, 'bold', destaque ? [220, 214, 250] : CINZA); doc.text(t(rot.toUpperCase()), x + 3.5, y + 1);
      // reduz a fonte quando o valor não cabe no cartão (ex.: VGV acima de R$ 100 milhões)
      let tam = 12.5;
      fonte(tam, 'bold', destaque ? [255, 255, 255] : TINTA);
      while (tam > 8 && doc.getTextWidth(t(val)) > w - 7) { tam -= 0.5; doc.setFontSize(tam); }
      doc.text(t(val), x + 3.5, y + 9.5);
    });
    y += 21;
  };
  const imagem = (url: string, w: number, h: number, x = M, legenda?: string) => {
    espaco(h + (legenda ? 7 : 3));
    doc.addImage(url, url.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', x, y - 2, w, h, undefined, 'FAST');
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.rect(x, y - 2, w, h);
    y += h + 1;
    if (legenda) { fonte(7.5, 'normal', CINZA); doc.text(t(legenda), x, y + 2.5); y += 6; }
    y += 2;
  };

  // ================= CAPA =================
  const hHero = 170;
  const persp = await escurecerBase(imagemVolumetria(r, rec, 2000, 1700, 'perspectiva'), hHero / (LARG * 0.85));
  doc.addImage(persp, 'JPEG', 0, 0, LARG, LARG * 0.85, undefined, 'FAST');
  doc.setFillColor(...TINTA); doc.rect(0, hHero, LARG, ALT - hHero, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 8, 9, 9, 'logo', 'FAST');
  fonte(9, 'bold', [255, 255, 255]); doc.text('AJUDA IMOB VIABILIDADES', M + (logo ? 11.5 : 0), 14);
  const yLogoCapa = logoNaCapa(doc, marca, LARG, M);
  fonte(8, 'normal', [235, 235, 245]);
  if (yLogoCapa) { const wc = doc.getTextWidth(t(`Nº ${codigo}`)) + 6; doc.setFillColor(...TINTA); doc.roundedRect(LARG - M - wc, yLogoCapa - 4.6, wc, 6.4, 1.5, 1.5, 'F'); }
  doc.text(t(`Nº ${codigo}`), LARG - M - (yLogoCapa ? 3 : 0), yLogoCapa || 14, { align: 'right' });
  fonte(9, 'bold', [196, 186, 255]); doc.text('ESTUDO DE VIABILIDADE', M, hHero - 24);
  fonte(24, 'bold', [255, 255, 255]); doc.text(doc.splitTextToSize(t(e.nomeEstudo), UTIL) as string[], M, hHero - 13);
  fonte(10, 'normal', [210, 214, 226]);
  doc.text(t(`${e.consulta?.endereco || e.geoportal?.endereco || ''} · ${e.geoportal?.bairro || e.consulta?.distrito || ''} · Florianópolis/SC`), M, hHero - 4);
  // dados e KPIs na faixa escura
  y = hHero + 14;
  const col = (UTIL - 10) / 2;
  const infoCapa: [string, string][] = [
    ['Solicitante', e.solicitante], ['Data do estudo', dataBR(e.criadoEm)], ['Inscrição imobiliária', e.consulta?.inscricaoImobiliaria || e.geoportal?.inscricao || '-'],
    ['Zoneamento', `${r.zonaPrincipal.nome} – ${r.zonaPrincipal.descricao}`],
    ['Tipo de estudo', e.perfil === 'profissional' ? 'Profissional' : 'Automático'], ['Responsável técnico', e.responsavelTecnico?.nome ? `${e.responsavelTecnico.nome}${e.responsavelTecnico.registro ? ` · ${e.responsavelTecnico.registro}` : ''}` : '-'],
  ];
  infoCapa.forEach(([k, v], i) => {
    const x = M + (i % 2) * (col + 10), yy = y + Math.floor(i / 2) * 12;
    fonte(7, 'bold', [150, 158, 180]); doc.text(t(k.toUpperCase()), x, yy);
    fonte(10, 'normal', [255, 255, 255]); doc.text(doc.splitTextToSize(t(v), col) as string[], x, yy + 5);
  });
  y += 42;
  const kc: [string, string][] = [['Terreno', `${num(r.areaReferencia, 0)} m²`], ['Pavimentos máx.', `${r.pavimentosMaximosIncentivados}`], op.incluirValores ? ['VGV estimado', R$(rec.financeiro.vgv)] : ['Área construída', `${num(rec.areaConstruidaTotal, 0)} m²`], ['Outorga aprox.', R$(rec.outorga.valor)]];
  const wk = (UTIL - 9) / 4;
  kc.forEach(([k, v], i) => {
    const x = M + i * (wk + 3);
    doc.setDrawColor(80, 90, 115); doc.setLineWidth(0.3); doc.rect(x, y - 4, wk, 19);
    fonte(6.8, 'bold', [150, 158, 180]); doc.text(t(k.toUpperCase()), x + 3.5, y + 1);
    fonte(13, 'bold', [255, 255, 255]); doc.text(t(v), x + 3.5, y + 10);
  });
  preparadoPorNaCapa(doc, marca, M, ALT - 30, UTIL, fonte, t);
  fonte(7, 'normal', [140, 148, 170]);
  doc.text(t(`Imagem: volumetria do cenário recomendado – ${rec.nome}. Representação esquemática.`), M, ALT - 12);

  // ================= SUMÁRIO + RESUMO =================
  novaPagina();
  const paginaSumario = doc.getNumberOfPages();
  fonte(9, 'bold', ACENTO); doc.text('SUMÁRIO', M, y); y += 6;
  const ySumario = y;
  y += 62; // espaço reservado; preenchido no fim
  titulo('Resumo executivo');
  if (e.ideia?.texto) aviso('A ideia do solicitante', [`“${e.ideia.texto}”`, ...(e.ideia.atendimento ? [e.ideia.atendimento] : [])], ACENTO, [244, 240, 255]);
  paragrafo(par.resumo, 10.2, [40, 45, 56]);
  const alertas = [...r.alertasDocumentos, ...r.divergenciasArea];
  if (alertas.length) aviso('Atenção aos documentos', alertas);

  // ================= FICHA TÉCNICA =================
  titulo('Ficha técnica do cenário recomendado', true);
  fonte(12, 'bold'); doc.text(t(rec.nome), M, y); y += 5;
  fonte(9, 'normal', CINZA); doc.text(t(rec.descricaoUnidades), M, y); y += 6;
  imagem(imagemVolumetria(r, rec, 2000, 1150, 'iso'), UTIL, UTIL * 0.575, M, 'Volumetria isométrica com o lote, recuos e entorno cadastrado no Geoportal.');
  kpis([['Pavimentos', `${rec.pavimentos}`], ['Área construída', `${num(rec.areaConstruidaTotal, 0)} m²`], ['Área privativa', `${num(rec.areaPrivativa, 0)} m²`], op.incluirValores ? ['Margem', pct(rec.financeiro.margem)] : ['Unidades', `${rec.unidades}`]], true);
  const yFicha = y;
  chaveValor([
    ['Altura total', `${num(rec.alturaTotal, 1)} m`], ['CA utilizado', num(rec.caUtilizado)], ['TO do térreo', pct(rec.taxaOcupacaoTerreo)],
    ['Afastamento frontal', `${num(rec.afastamentoFrontal)} m`], ['Afastamento lateral máx.', `${num(rec.afastamentoLateralMax)} m`], ['Vagas', `${rec.vagas}`],
  ], M, (UTIL - 10) / 2);
  const yEsq = y; y = yFicha;
  chaveValor(op.incluirValores ? [
    ['VGV', R$(rec.financeiro.vgv)], ['Custo de obra (CUB)', R$(rec.financeiro.custoObra)], ['Outorga onerosa', R$(rec.outorga.valor)],
    ['Lucro estimado', R$(rec.financeiro.lucro)], ['ROI', pct(rec.financeiro.roi)], ['Valor máx. do terreno', R$(rec.financeiro.valorResidualTerreno)],
  ] : [
    ['Área computável', `${num(rec.areaComputavel)} m²`], ['Acima do CA básico', `${num(rec.outorga.areaExcedente)} m²`], ['PGUrb', `R$ ${num(rec.outorga.pgUrb)}/m²`],
    ['Outorga onerosa', R$(rec.outorga.valor)], ['Unidades', `${rec.unidades}`], ['Critério', 'Maior aproveitamento'],
  ], M + (UTIL + 10) / 2, (UTIL - 10) / 2);
  y = Math.max(y, yEsq) + 2;
  fonte(8, 'normal', CINZA); doc.text(t(`Incentivos: ${rec.incentivos.join(', ') || 'nenhum'}`), M, y);

  if (!simp) {
  // ================= TERRENO =================
  titulo('O terreno e a documentação', true);
  paragrafo(par.terreno);
  const mat = e.matricula;
  tabela(['Fonte', 'Informação'], [
    ['Consulta de viabilidade', `Nº ${e.consulta?.numero || '-'} de ${e.consulta?.dataEmissao || '-'} · inscrição ${e.consulta?.inscricaoImobiliaria || '-'} · área no cadastro ${num(e.consulta?.areaCadastro)} m²`],
    ['Geoportal (GeoFloripa)', e.geoportal?.encontrado ? `Lote localizado · polígono ${num(e.geoportal?.areaPoligono)} m² · ${e.geoportal?.plusCode || ''}` : 'Lote não localizado'],
    [docImovel(mat).nome, mat ? `${docImovel(mat).contrato ? `${mat.dataContrato ? `assinado em ${mat.dataContrato} · ` : ''}${mat.numero ? `matrícula ${mat.numero} · ` : ''}` : `${mat.numero || '-'} · ${mat.cartorio || ''} · `}${num(mat.area)} m² · inscrição ${mat.inscricaoImobiliaria || '-'}` : 'Não enviada'],
    [docImovel(mat).contrato ? 'Compradores' : 'Proprietários', mat?.proprietarios?.map((p) => p.nome).join('; ') || '-'],
    ['Ônus ativos', mat?.onusAtivos?.length ? mat.onusAtivos.join('; ') : 'Nenhum identificado'],
    ['Ônus cancelados', mat?.onusCancelados?.join('; ') || '-'],
    ['Construções averbadas', mat?.construcoesAverbadas?.join('; ') || '-'],
    ['Área adotada no estudo', `${num(r.areaReferencia)} m² (área útil ${num(r.areaUtil)} m²) · testada ~${num(r.lote.testada)} m · profundidade média ~${num(r.lote.profundidade)} m`],
  ], [1.2, 3.6]);
  if (e.lotes && e.lotes.length > 1) {
    subtitulo(`Remembramento: ${e.lotes.length} lotes estudados como um terreno só`);
    tabela(['#', 'Inscrição', 'Matrícula', 'Área (matrícula)', 'Consulta de viabilidade', 'Consulta ambiental'],
      e.lotes.map((l, i) => [`${i + 1}`, l.inscricao, l.matricula?.numero || '-', l.matricula?.area ? `${num(l.matricula.area)} m²` : '-', l.consulta?.numero || '-', l.ambiental?.numero || '-']),
      [0.3, 1.3, 1, 1.1, 1.3, 1.2]);
    fonte(8, 'normal', CINZA); doc.text(t('A unificação das matrículas no Registro de Imóveis é necessária antes da aprovação do projeto na Prefeitura.'), M, y); y += 5;
  }
  const bi = e.geoportal?.bairroInfo;
  if (bi) {
    subtitulo(`Bairro ${bi.nome}`);
    kpis([['População 2022', num(bi.populacao, 0)], ['Domicílios', num(bi.domicilios, 0)], ['Moradores/domicílio', num(bi.mediaMoradores)], ['Densidade (hab/km²)', num(bi.densidade, 0)]]);
  }
  // ================= ZONEAMENTO =================
  titulo('Zoneamento e índices urbanísticos');
  paragrafo(par.zoneamento);
  const z = r.zonaPrincipal;
  tabela(['Parâmetro', 'Valor', 'Parâmetro', 'Valor'], [
    ['Zoneamento', z.nome, 'Pavimentos padrão', `${z.pavimentos}`],
    ['Taxa de ocupação', pct(z.taxaOcupacao), 'Taxa de impermeabilização', pct(z.taxaImpermeabilizacao)],
    ['Altura máx. de fachada', `${num(z.alturaFachada, 1)} m`, 'Altura máx. de cumeeira', `${num(z.alturaCumeeira, 1)} m`],
    ['CA mínimo', num(z.caMinimo), 'CA básico', num(z.caBasico)],
    ['Acréscimo por outorga', num(z.caOODC), 'Subsolo (TDC)', num(z.caSubsolo)],
    ['CA máximo total', num(z.caMaximo), 'Lote mínimo / testada', z.areaMinimaLote ? `${z.areaMinimaLote} m² / ${z.testadaMinima} m` : '-'],
  ], [1.3, 1, 1.3, 1]);
  if (via) {
    subtitulo('Sistema viário');
    tabela(['Via', 'Hierarquia', 'Faixa de domínio', 'Edificação ao eixo', 'Muro ao eixo', 'Passeio'], [[via.nome, via.hierarquia || '-', `${num(via.faixaDominio)} m`, `${num(via.afastamentoEdificacaoEixo)} m`, `${num(via.alinhamentoMuroEixo)} m`, `${num(via.larguraPasseio)} m`]], [1.5, 1.4, 1, 1.1, 0.9, 0.8]);
  }

  }
  if (rec.niveis.length) {
    titulo('Implantação', true);
    imagem(desenhoImplantacao(r, rec, 1600, 1100, via?.nome || 'Via'), UTIL, UTIL * 0.6875);
    paragrafo('Divisas e lotes vizinhos conforme o cadastro territorial do Geoportal de Florianópolis. A faixa hachurada em azul corresponde aos recuos mínimos; a projeção do pavimento tipo considera os afastamentos laterais e de fundos exigidos para a altura do edifício.', 8.6, CINZA);
  }


  if (!simp) {
  // ================= INCENTIVOS E OUTORGA =================
  titulo('Incentivos e outorga onerosa', true);
  tabela(['Incentivo', 'Base legal', 'Aplica', 'Efeito'], r.incentivosAplicaveis.map((i) => [i.nome, i.artigo, i.aplica ? 'Sim' : 'Não', i.efeito]), [1.4, 1.2, 0.5, 2.7],
    { tam: 7.9, corCol: (i, k) => (k === 2 ? (r.incentivosAplicaveis[i].aplica ? [22, 128, 61] : [150, 150, 160]) : undefined) });
  subtitulo('Valor aproximado da outorga por cenário');
  paragrafo('LC 755/2023, Art. 4º: CP = PGUrb × FM × IE. PGUrb é o valor da Planta Genérica Urbanística na face de quadra; FM é a área computável acima do CA básico (1,0); IE é o índice de estímulo do uso (adotado 1,00, sem desconto, salvo ajuste do profissional).', 8.6, CINZA);
  const comOutorga = r.cenarios.filter((c) => c.adequacao !== 'inadequado' && c.pavimentos > 0);
  tabela(['Cenário', 'Área computável', 'Acima do CA básico', 'PGUrb', 'IE', 'Outorga'],
    comOutorga.map((c) => [c.nome, `${num(c.areaComputavel)} m²`, `${num(c.outorga.areaExcedente)} m²`, `R$ ${num(c.outorga.pgUrb)}`, num(c.outorga.ie), R$(c.outorga.valor)]),
    [2.3, 1, 1.1, 0.9, 0.5, 1], { destaque: comOutorga.findIndex((c) => c.id === r.recomendado) });
  paragrafo(par.incentivos, 9);

  // ================= AMBIENTAL =================
  titulo('Restrições ambientais e condicionantes');
  paragrafo(par.ambiental);
  const restr = e.geoportal?.restricoes || [];
  if (restr.length) tabela(['Camada', 'Tipo', 'Área afetada', 'Fonte'], restr.map((x) => [x.camada, x.tipo, x.areaAfetada ? `${num(x.areaAfetada)} m² (${pct(x.percentual)})` : '-', x.fonte]), [2, 1, 1.2, 1]);
  if (e.consulta?.restricoesOutras?.length) { subtitulo('Condicionantes da consulta de viabilidade'); paragrafo(e.consulta.restricoesOutras.map((x) => `· ${x}`).join('\n'), 8.8, CINZA); }

  }
  // ================= TIPOLOGIAS =================
  titulo('O que pode ser construído', true);
  paragrafo(par.tipologias, 9.4);
  if (op.incluirValores) tabela(['Cenário', 'Situação', 'Pav.', 'Área constr.', 'Produto', 'Outorga', 'VGV', 'Margem'],
    r.cenarios.map((c) => [c.nome, ADEQ[c.adequacao], `${c.pavimentos}`, `${num(c.areaConstruidaTotal, 0)} m²`, c.descricaoUnidades, R$(c.outorga.valor), R$(c.financeiro.vgv), c.financeiro.vgv ? pct(c.financeiro.margem) : '-']),
    [2, 0.95, 0.4, 0.9, 2, 0.85, 1, 0.65], { tam: 7.4, destaque: r.cenarios.findIndex((c) => c.id === r.recomendado), corCol: (i, k) => (k === 1 ? COR_ADEQ[r.cenarios[i].adequacao] : undefined) });
  else tabela(['Cenário', 'Situação', 'Pav.', 'Área constr.', 'Área privativa', 'Produto', 'CA', 'Outorga'],
    r.cenarios.map((c) => [c.nome, ADEQ[c.adequacao], `${c.pavimentos}`, `${num(c.areaConstruidaTotal, 0)} m²`, `${num(c.areaPrivativa, 0)} m²`, c.descricaoUnidades, num(c.caUtilizado), R$(c.outorga.valor)]),
    [2, 0.95, 0.4, 0.9, 0.9, 2, 0.45, 0.85], { tam: 7.4, destaque: r.cenarios.findIndex((c) => c.id === r.recomendado), corCol: (i, k) => (k === 1 ? COR_ADEQ[r.cenarios[i].adequacao] : undefined) });

  const detalhar = r.cenarios.filter((c) => c.niveis.length && c.adequacao !== 'inadequado');
  detalhar.sort((a, b) => (a.id === r.recomendado ? -1 : b.id === r.recomendado ? 1 : 0));
  const outros = r.cenarios.filter((c) => !c.niveis.length || c.adequacao === 'inadequado');
  if (outros.length) { subtitulo('Alternativas não viáveis'); for (const c of outros) paragrafo(`${c.nome}: ${c.observacoes.join(' ')}`, 8.8, CINZA); }
  if (!simp) for (const c of detalhar) paginaCenario(c);

  function paginaCenario(c: Cenario) {
    novaPagina();
    fonte(8, 'bold', ACENTO); doc.text(c.id === r.recomendado ? 'CENÁRIO RECOMENDADO' : 'CENÁRIO', M, y);
    const corA = COR_ADEQ[c.adequacao];
    fonte(8, 'bold', corA); doc.text(t(ADEQ[c.adequacao].toUpperCase()), LARG - M, y, { align: 'right' });
    y += 7; fonte(15, 'bold'); doc.text(t(c.nome), M, y); y += 5;
    fonte(9, 'normal', CINZA); doc.text(t(`${c.descricaoUnidades} · incentivos: ${c.incentivos.join(', ') || 'nenhum'}`), M, y); y += 7;
    imagem(imagemVolumetria(r, c, 2000, 920, 'iso'), UTIL, UTIL * 0.46);
    kpis([['Pavimentos', `${c.pavimentos}`], ['Área construída', `${num(c.areaConstruidaTotal, 0)} m²`], ['Unidades', `${c.unidades}`], ['Outorga', R$(c.outorga.valor)], op.incluirValores ? ['VGV', R$(c.financeiro.vgv)] : ['Área privativa', `${num(c.areaPrivativa, 0)} m²`]]);
    imagem(desenhoCorte(r, c, 1600, 1000), UTIL * 0.56, UTIL * 0.56 * 0.625);
    const yTab = y;
    // tabela de pavimentos à direita do corte
    const xT = M + UTIL * 0.56 + 5, wT = UTIL * 0.44 - 5;
    y = yTab - UTIL * 0.56 * 0.625 - 3;
    fonte(6.8, 'bold', CINZA); doc.text('PAVIMENTO', xT, y); doc.text('ÁREA', xT + wT, y, { align: 'right' });
    y += 2; doc.setDrawColor(...TINTA); doc.setLineWidth(0.35); doc.line(xT, y, xT + wT, y); y += 4.5;
    for (const n of c.niveis) {
      fonte(8.2, 'bold'); doc.text(t(n.nivel), xT, y);
      fonte(7.4, 'normal', CINZA); doc.text(t(n.uso + (n.computavel ? '' : ' · não computável')), xT, y + 3.6);
      fonte(8.2, 'normal'); doc.text(t(`${num(n.areaPiso)} m²`), xT + wT, y, { align: 'right' });
      y += 8.6; doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(xT, y - 4.4, xT + wT, y - 4.4);
    }
    y = Math.max(y, yTab) + 2;
    const meio = (UTIL - 10) / 2, y0 = y;
    chaveValor([['CA utilizado', num(c.caUtilizado)], ['TO do térreo', pct(c.taxaOcupacaoTerreo)], ['Afastamento frontal', `${num(c.afastamentoFrontal)} m`], ['Afastamento lateral máx.', `${num(c.afastamentoLateralMax)} m`], ['Área privativa', `${num(c.areaPrivativa)} m²`], ['Vagas', `${c.vagas}`]], M, meio, 8.6);
    const yE = y; y = y0;
    if (!op.incluirValores) chaveValor([['Área computável', `${num(c.areaComputavel)} m²`], ['Acima do CA básico', `${num(c.outorga.areaExcedente)} m²`], ['PGUrb', `R$ ${num(c.outorga.pgUrb)}/m²`], ['Índice de estímulo (IE)', num(c.outorga.ie)], ['Outorga onerosa', R$(c.outorga.valor)], ['Incentivos', c.incentivos.join(', ') || 'nenhum']], M + meio + 10, meio, 8.6);
    else chaveValor([['Custo de obra (CUB)', R$(c.financeiro.custoObra)], ['Custos indiretos', R$(c.financeiro.custosIndiretos)], ['Impostos e comercialização', R$(c.financeiro.impostos)], ['Terreno / permuta', R$(c.financeiro.terreno)], ['Lucro · margem', `${R$(c.financeiro.lucro)} · ${pct(c.financeiro.margem)}`], ['Valor máx. do terreno', R$(c.financeiro.valorResidualTerreno)]], M + meio + 10, meio, 8.6);
    y = Math.max(y, yE) + 1;
    paragrafo([`Outorga: ${c.outorga.formula}.`, ...c.observacoes].join(' · '), 7.4, CINZA);
  }

  if (!simp) {
  // ================= MERCADO =================
  if (op.incluirValores && !comAnuncios) {
    titulo('Estudo de valores', true);
    paragrafo(par.mercado);
    kpis([['Venda residencial', `${R$(e.premissas.precoM2Venda)}/m²`], ['Venda comercial', `${R$(e.premissas.precoM2Comercial)}/m²`], ['VGV do recomendado', R$(rec.financeiro.vgv)], ['Margem', pct(rec.financeiro.margem)]], true);
  }
  if (comAnuncios && e.mercado) {
    titulo(`Pesquisa de mercado · raio de ${e.mercado.raioKm} km`, true);
    if (op.incluirValores) paragrafo(par.mercado); else paragrafo(`Pesquisa de ${e.mercado.anuncios.length} anúncios reais de venda num raio de ${e.mercado.raioKm} km, para referência de mercado.`);
    kpis([['Apartamentos', `${R$(e.mercado.medianaM2Apartamento)}/m²`], ['Salas e lojas', `${R$(e.mercado.medianaM2Comercial)}/m²`], ['Casas', `${R$(e.mercado.medianaM2Casa)}/m²`], ['Anúncios', `${e.mercado.anuncios.length}`]], true);
    tabela(['Anúncio (link)', 'Tipo', 'Bairro', 'Dist.', 'Área', 'Preço', 'R$/m²'],
      e.mercado.anuncios.map((a) => [a.titulo, a.tipo, a.bairro || '-', a.distanciaKm !== undefined ? `${num(a.distanciaKm, 1)} km` : '-', a.areaPrivativa ? `${num(a.areaPrivativa, 0)} m²` : '-', R$(a.preco), R$(a.precoM2)]),
      [2.7, 0.95, 1.05, 0.5, 0.55, 0.9, 0.75], { tam: 7.1, links: e.mercado.anuncios.map((a) => a.url) });
    paragrafo(`Pesquisa feita em ${dataBR(e.mercado.dataPesquisa)} com anúncios públicos de portais e imobiliárias. Preço anunciado não é preço de fechamento. Distâncias estimadas pelo bairro quando o anúncio não traz endereço. ${e.mercado.observacoes?.join(' ') || ''}`, 7.8, CINZA);
  }

  }
  // ================= RISCOS / PASSOS / PREMISSAS =================
  if (simp) { titulo('Próximos passos'); paragrafo(par.proximosPassos); }
  else {
    titulo('Riscos e próximos passos', true);
    subtitulo('Riscos e pontos de atenção'); paragrafo(par.riscos);
    subtitulo('Próximos passos'); paragrafo(par.proximosPassos);
  }
  if (e.notasProfissional) { titulo('Parecer do profissional'); paragrafo(e.notasProfissional); }
  if (!simp) titulo('Premissas e referências');
  const p = e.premissas;
  if (simp) { /* versão simplificada: só o aviso e as assinaturas */ }
  else if (!op.incluirValores) tabela(['Premissa', 'Valor', 'Premissa', 'Valor'], [
    ['Unidade-tipo', `${p.areaUnidade} m² privativos`, 'Eficiência privativa', pct(p.eficienciaPrivativa)],
    ['Vagas por unidade', `${p.vagasPorUnidade}`, 'Pé-direito (piso a piso)', `${num(p.peDireito)} m`],
    ['IE da outorga', num(p.ieOutorga), 'Contrapartida não pecuniária', p.descontoOutorgaNaoPecuniaria ? 'Sim (−20%)' : 'Não'],
  ], [1.3, 1, 1.3, 1], { tam: 8 });
  else tabela(['Premissa', 'Valor', 'Premissa', 'Valor'], [
    ['Venda residencial (m² privativo)', `${R$(p.precoM2Venda)}/m²${p.precoM2VendaManual ? ' (informado)' : comAnuncios ? ' (anúncios)' : ' (referência)'}`, 'Venda comercial (m² privativo)', `${R$(p.precoM2Comercial)}/m²${p.precoM2ComercialManual ? ' (informado)' : ''}`],
    ['CUB/SC adotado', `${R$(p.cub)}/m²`, 'Padrão construtivo', `× ${num(p.fatorPadrao)}`],
    ['Unidade-tipo', `${p.areaUnidade} m² privativos`, 'Eficiência privativa', pct(p.eficienciaPrivativa)],
    ['Vagas por unidade', `${p.vagasPorUnidade}`, 'Pé-direito (piso a piso)', `${num(p.peDireito)} m`],
    ['Custos indiretos', pct(p.custosIndiretos), 'Impostos e comercialização', pct(p.impostosComercializacao)],
    ['Terreno', p.valorTerreno ? R$(p.valorTerreno) : `Permuta de ${pct(p.permutaPercentual)} do VGV`, 'IE da outorga · margem-alvo', `${num(p.ieOutorga)} · ${pct(p.margemAlvo)}`],
  ], [1.3, 1, 1.3, 1], { tam: 8 });
  aviso('Importante', [`Este estudo é uma análise preliminar baseada nos documentos enviados${comAnuncios ? ', no Geoportal da Prefeitura de Florianópolis e em anúncios públicos' : ' e no Geoportal da Prefeitura de Florianópolis'}. Não substitui a consulta de viabilidade, a aprovação de projeto pela SMDU, o licenciamento ambiental nem o levantamento topográfico, e não gera direito de construir. ${op.incluirValores ? 'Valores de outorga, custos e vendas são estimativas.' : 'O valor da outorga é uma estimativa.'}`], CINZA, FUNDO);
  if (!simp) { subtitulo('Referências legais'); paragrafo(REFERENCIAS_LEGAIS.join(' · '), 7.6, CINZA); }
  // assinaturas: de quem preparou o estudo (marca do usuário) e do responsável técnico, se for outra pessoa
  const rt = e.perfil === 'profissional' && e.responsavelTecnico?.nome ? e.responsavelTecnico : null;
  const mesmoNome = !!(rt && marca?.nome && rt.nome.trim().toLowerCase() === marca.nome.trim().toLowerCase());
  const assinaturas: { m: MarcaUsuario; rotulo: string }[] = [];
  if (marca && (marca.nome || marca.assinatura)) assinaturas.push({ m: mesmoNome ? { ...marca, registro: marca.registro || rt!.registro } : marca, rotulo: mesmoNome ? 'Estudo preparado por / responsável técnico' : 'Estudo preparado por' });
  if (rt && !mesmoNome) assinaturas.push({ m: { nome: rt.nome, registro: rt.registro }, rotulo: 'Responsável técnico' });
  if (assinaturas.length) {
    espaco(48); y += 12;
    const cxs = assinaturas.length === 1 ? [LARG / 2] : [M + UTIL / 4, M + (UTIL * 3) / 4];
    const h = Math.max(...assinaturas.map((a, i) => blocoAssinatura(doc, a.m, cxs[i], y, fonte, t, a.rotulo)));
    y += h + 4;
  }

  // ================= SUMÁRIO (preenchido ao final) =================
  doc.setPage(paginaSumario);
  let ys = ySumario + 2;
  for (const s of sumario) {
    fonte(9.5, 'bold', ACENTO); doc.text(s.n, M, ys);
    fonte(9.5, 'normal'); doc.text(t(s.titulo), M + 9, ys);
    fonte(9.5, 'normal', CINZA); doc.text(String(s.pagina), LARG - M, ys, { align: 'right' });
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.setLineDashPattern([0.6, 1], 0);
    doc.line(M + 10 + doc.getTextWidth(t(s.titulo)) + 2, ys - 0.8, LARG - M - 8, ys - 0.8);
    doc.setLineDashPattern([], 0);
    ys += 5.4;
  }

  // rodapé com paginação (exceto capa)
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, ALT - 13, LARG - M, ALT - 13);
    fonte(7, 'normal', CINZA);
    doc.text(t(`Estudo preliminar gerado pelo Ajuda Imob Viabilidades em ${new Date().toLocaleDateString('pt-BR')} · não gera direito de construir`), M, ALT - 8.5);
    doc.text(`${i} / ${n}`, LARG - M, ALT - 8.5, { align: 'right' });
  }
  return doc;
}
