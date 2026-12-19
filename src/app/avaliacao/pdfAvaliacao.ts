// PDF da avaliação: PTAM (Resolução COFECI 1.066/2007) ou laudo (NBR 14653-1/-2), mesma identidade visual do estudo.
import { jsPDF } from 'jspdf';
import { blocoAssinatura, logoNaCapa, logoNoCabecalho, marcaParaPDF, preparadoPorNaCapa, type MarcaUsuario } from '../viabilidade/marca';
import { carregarFonte, escurecerBase, FONTE, textoPDF as t } from '../viabilidade/pdf';
import { carregarSatelite } from '../viabilidade/satelite';
import { localizarBairro } from '../viabilidade/mercado';
import { haversineKm } from '../viabilidade/geometria';
import type { LonLat } from '../viabilidade/tipos';
import { ARBITRIO, FATOR_OFERTA, calcularAvaliacao, selecionarAmostras } from './calculo';
import { porExtenso } from './extenso';
import { PROFISSOES, TIPOS_IMOVEL, valorFinal, type Avaliacao } from './tipos';

type RGB = [number, number, number];
const TINTA: RGB = [27, 35, 51];
const ACENTO: RGB = [91, 63, 209];
const ACENTO_CLARO: RGB = [243, 241, 252];
const CINZA: RGB = [112, 118, 132];
const LINHA: RGB = [226, 228, 234];
const AMBAR: RGB = [180, 83, 9];
const VERDE: RGB = [22, 128, 61];
const M = 18, LARG = 210, ALT = 297, UTIL = LARG - 2 * M;
const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 0) => (n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n?: number, d = 1) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const dataBR = (s?: string) => (s ? new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString('pt-BR') : '-');

export const NOME_MODELO = { ptam: 'Parecer Técnico de Avaliação Mercadológica', laudo: 'Laudo de Avaliação de Imóvel' } as const;
export const SIGLA_MODELO = { ptam: 'PTAM', laudo: 'Laudo de avaliação' } as const;

/** Foto de satélite com o lote (contorno amarelo) e um marcador no centro. */
async function mapaLocalizacao(a: Avaliacao, raio = 170): Promise<string | null> {
  const f = await carregarSatelite(a.localizacao, raio, 1400).catch(() => null);
  if (!f) return null;
  const c = document.createElement('canvas'); c.width = f.imagem.width; c.height = f.imagem.height;
  const g = c.getContext('2d')!; g.drawImage(f.imagem, 0, 0);
  const lado = c.width, mx = 111320 * Math.cos((a.localizacao.lat * Math.PI) / 180), my = 110540;
  const px = (lon: number, lat: number): [number, number] => [lado / 2 + ((lon - a.localizacao.lon) * mx * lado) / (2 * raio), lado / 2 - ((lat - a.localizacao.lat) * my * lado) / (2 * raio)];
  for (const anel of a.aneisLote || []) {
    g.beginPath(); anel.forEach(([lo, la], i) => { const [x, y] = px(lo, la); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
    g.fillStyle = 'rgba(250,204,21,0.18)'; g.fill(); g.lineWidth = lado / 260; g.strokeStyle = '#facc15'; g.stroke();
  }
  pino(g, lado / 2, lado / 2, lado / 34, '#6d28d9');
  return c.toDataURL('image/jpeg', 0.86);
}

async function cobrir(url: string, w: number, h: number): Promise<string> {
  const img = await new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const f = Math.max(w / img.width, h / img.height);
  c.getContext('2d')!.drawImage(img, (w - img.width * f) / 2, (h - img.height * f) / 2, img.width * f, img.height * f);
  return c.toDataURL('image/jpeg', 0.88);
}

function pino(g: CanvasRenderingContext2D, x: number, y: number, r: number, cor: string, rotulo?: string) {
  g.beginPath(); g.arc(x, y - r * 1.4, r, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath();
  g.fillStyle = cor; g.fill(); g.lineWidth = r * 0.22; g.strokeStyle = '#fff'; g.stroke();
  if (rotulo) { g.fillStyle = '#fff'; g.font = `bold ${r * 1.1}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rotulo, x, y - r * 1.4); }
  else { g.beginPath(); g.arc(x, y - r * 1.4, r * 0.38, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }
}

/** Mapa da região com o imóvel e as amostras usadas (posição do anúncio ou centro do bairro). */
async function mapaAmostras(a: Avaliacao, usadas: { n: number; pos: LonLat }[]): Promise<string | null> {
  const dist = Math.max(1.2, ...usadas.map((u) => haversineKm(a.localizacao, u.pos))) * 1000;
  const raio = Math.min(8000, dist * 1.18);
  const f = await carregarSatelite(a.localizacao, raio, 1400).catch(() => null);
  if (!f) return null;
  const c = document.createElement('canvas'); c.width = f.imagem.width; c.height = f.imagem.height;
  const g = c.getContext('2d')!; g.drawImage(f.imagem, 0, 0);
  const lado = c.width, mx = 111320 * Math.cos((a.localizacao.lat * Math.PI) / 180), my = 110540;
  const px = (p: LonLat): [number, number] => [lado / 2 + ((p.lon - a.localizacao.lon) * mx * lado) / (2 * raio), lado / 2 - ((p.lat - a.localizacao.lat) * my * lado) / (2 * raio)];
  // amostras do mesmo bairro caem no mesmo ponto: espalha num pequeno círculo
  const vistos = new Map<string, number>();
  for (const u of usadas) {
    let [x, y] = px(u.pos);
    const k = `${Math.round(x / 8)},${Math.round(y / 8)}`, q = vistos.get(k) || 0; vistos.set(k, q + 1);
    if (q) { const ang = q * 2.4, rr = lado / 60 * Math.sqrt(q); x += Math.cos(ang) * rr; y += Math.sin(ang) * rr; }
    pino(g, x, y, lado / 48, '#d97706', String(u.n));
  }
  pino(g, lado / 2, lado / 2, lado / 36, '#6d28d9');
  return c.toDataURL('image/jpeg', 0.86);
}

export async function gerarPDFAvaliacao(aOriginal: Avaliacao & { somenteLeitura?: boolean }): Promise<jsPDF> {
  const a = aOriginal;
  const r = a.resultado || calcularAvaliacao(a);
  const im = a.imovel;
  const vf = valorFinal(a);
  const difPret = a.valorPretendido && vf ? (a.valorPretendido - vf) / vf : undefined;
  const codigo = a.codigo || 'AVA-TESTE';
  const nomeTipo = TIPOS_IMOVEL.find((x) => x.id === im.tipo)?.nome || im.tipo;
  const rotArea = im.tipo === 'terreno' ? 'Área do terreno' : /casa|galp/.test(im.tipo) ? 'Área construída' : 'Área privativa';
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  await carregarFonte(doc);
  let logo: string | null = null;
  try { const b = await (await fetch('/logo-512.png')).blob(); logo = await new Promise<string>((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(b); }); } catch { logo = null; }
  const marca: MarcaUsuario | null = await marcaParaPDF(a);
  const escolhidas = selecionarAmostras(a);
  const usadasIds = new Set(r.fatores.filter((f) => !f.descartada).map((f) => f.id));
  const numero = new Map(escolhidas.map((x, i) => [x.id, i + 1]));
  const posicoes = escolhidas.filter((x) => usadasIds.has(x.id)).map((x) => ({ n: numero.get(x.id)!, pos: (x.lat && x.lon ? { lat: x.lat, lon: x.lon } : localizarBairro(x.bairro)) as LonLat })).filter((x) => x.pos);
  const [imgLocal, imgAmostras] = await Promise.all([mapaLocalizacao(a), posicoes.length ? mapaAmostras(a, posicoes) : Promise.resolve(null)]);
  let y = M, secao = 0;
  const secoes: { n: number; titulo: string; pagina: number }[] = [];
  const prof = PROFISSOES.find((p) => p.id === (a.responsavel.profissao || (a.modelo === 'ptam' ? 'corretor' : 'engenheiro')))!;
  const rotuloAvaliador = prof.id === 'corretor' ? 'Corretor de imóveis avaliador' : prof.id === 'engenheiro' ? 'Engenheiro(a) avaliador(a) – responsável técnico' : 'Arquiteto(a) avaliador(a) – responsável técnico';

  const fonte = (tam: number, peso: 'normal' | 'bold' = 'normal', cor: RGB = TINTA) => { doc.setFont(FONTE, peso); doc.setFontSize(tam); doc.setTextColor(...cor); };
  const cabecalho = () => {
    if (logo) doc.addImage(logo, 'PNG', M, 6.6, 5.6, 5.6, 'logo', 'FAST');
    fonte(7.5, 'bold', ACENTO); doc.text(t(SIGLA_MODELO[a.modelo].toUpperCase()), M + (logo ? 7.4 : 0), 11);
    const wl = logoNoCabecalho(doc, marca, LARG, M);
    fonte(7.5, 'normal', CINZA); doc.text(t(`${codigo}  ·  ${nomeTipo} – ${im.bairro || im.cidade}`), LARG - M - wl, 11, { align: 'right' });
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, 14, LARG - M, 14);
    y = 24;
  };
  const novaPagina = () => { doc.addPage(); cabecalho(); };
  const espaco = (h: number) => { if (y + h > ALT - 20) novaPagina(); };
  const titulo = (s: string, novaPag = false) => {
    if (novaPag) novaPagina(); else { espaco(30); if (y > 30) y += 5; }
    secao++;
    secoes.push({ n: secao, titulo: s, pagina: doc.getNumberOfPages() });
    doc.setFillColor(...ACENTO); doc.roundedRect(M, y - 5.6, 8, 8, 1.4, 1.4, 'F');
    fonte(8.5, 'bold', [255, 255, 255]); doc.text(String(secao), M + 4, y - 0.4, { align: 'center' });
    fonte(14, 'bold'); doc.text(t(s.toUpperCase()), M + 11, y);
    y += 3.2; doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, y, LARG - M, y);
    doc.setDrawColor(...ACENTO); doc.setLineWidth(0.8); doc.line(M, y, M + 22, y);
    y += 8;
  };
  const paragrafo = (s: string, tam = 9.4, cor: RGB = [55, 60, 72]) => {
    fonte(tam, 'normal', cor);
    for (const bloco of t(s).split('\n').filter(Boolean)) {
      for (const l of doc.splitTextToSize(bloco, UTIL) as string[]) { espaco(5.4); doc.text(l, M, y); y += tam * 0.5; }
      y += 2;
    }
  };
  const fichas = (linhas: [string, string][], colunas = 2) => {
    const w = UTIL / colunas;
    for (let i = 0; i < linhas.length; i += colunas) {
      const grupo = linhas.slice(i, i + colunas);
      fonte(9);
      const alturas = grupo.map(([, v]) => (doc.splitTextToSize(t(v || '-'), w - 4) as string[]).length);
      const h = Math.max(...alturas) * 4.3 + 6.5;
      espaco(h);
      grupo.forEach(([k, v], j) => {
        const x = M + j * w;
        fonte(6.8, 'bold', CINZA); doc.text(t(k.toUpperCase()), x, y);
        fonte(9.2, 'normal', TINTA); doc.text(doc.splitTextToSize(t(v || '-'), w - 4) as string[], x, y + 4.6);
      });
      y += h;
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(M, y - 3, M + UTIL, y - 3);
      y += 1.5;
    }
    y += 2;
  };
  const tabela = (cab: string[], linhas: string[][], larg: number[], opts: { tam?: number; destaque?: number[]; apagadas?: number[]; alinhar?: ('l' | 'r' | 'c')[]; total?: boolean } = {}) => {
    const tam = opts.tam ?? 8.2;
    const soma = larg.reduce((s, x) => s + x, 0);
    const L = larg.map((x) => (x / soma) * UTIL);
    const al = opts.alinhar || cab.map((_, k) => (k === 0 ? 'l' : 'r'));
    const xCol = (k: number) => M + L.slice(0, k).reduce((s, x) => s + x, 0);
    const xTxt = (k: number) => (al[k] === 'r' ? xCol(k) + L[k] - 1 : al[k] === 'c' ? xCol(k) + L[k] / 2 : xCol(k) + 1);
    const alg = (k: number) => (al[k] === 'r' ? 'right' : al[k] === 'c' ? 'center' : 'left') as 'right' | 'center' | 'left';
    const cabTab = () => {
      fonte(6.4, 'bold', CINZA);
      const partes = cab.map((h, k) => doc.splitTextToSize(t(h.toUpperCase()), L[k] - 1.5) as string[]);
      const hc = Math.max(...partes.map((p) => p.length));
      partes.forEach((p, k) => doc.text(p, xTxt(k), y, { align: alg(k) }));
      y += (hc - 1) * 2.8 + 2; doc.setDrawColor(...TINTA); doc.setLineWidth(0.35); doc.line(M, y, M + UTIL, y); y += 4.2;
    };
    espaco(14); cabTab();
    linhas.forEach((cel, i) => {
      const ultima = opts.total && i === linhas.length - 1;
      const apagada = opts.apagadas?.includes(i);
      doc.setFont(FONTE, 'normal'); doc.setFontSize(tam);
      const partes = cel.map((s, k) => doc.splitTextToSize(t(s), L[k] - 2) as string[]);
      const h = Math.max(...partes.map((q) => q.length)) * tam * 0.42 + 2.4;
      if (y + h > ALT - 20) { novaPagina(); cabTab(); }
      if (opts.destaque?.includes(i) || ultima) { doc.setFillColor(...ACENTO_CLARO); doc.rect(M, y - 3.5, UTIL, h, 'F'); }
      partes.forEach((q, k) => {
        fonte(tam, ultima || opts.destaque?.includes(i) ? 'bold' : 'normal', apagada ? [170, 174, 184] : TINTA);
        doc.text(q, xTxt(k), y, { align: alg(k) });
      });
      if (apagada) { doc.setDrawColor(190, 194, 204); doc.setLineWidth(0.2); doc.line(M, y - 1.2, M + UTIL, y - 1.2); }
      y += h;
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(M, y - 3.1, M + UTIL, y - 3.1);
    });
    y += 4;
  };
  const aviso = (tit: string, linhas: string[], cor: RGB = AMBAR, fundo: RGB = [255, 248, 235]) => {
    fonte(8.6);
    const q = linhas.map((l) => doc.splitTextToSize(t(l), UTIL - 12) as string[]);
    const h = q.reduce((s, x) => s + x.length * 4 + 1.6, 0) + 10;
    espaco(h + 2);
    doc.setFillColor(...fundo); doc.rect(M, y - 4, UTIL, h, 'F');
    doc.setFillColor(...cor); doc.rect(M, y - 4, 1.2, h, 'F');
    fonte(8.3, 'bold', cor); doc.text(t(tit.toUpperCase()), M + 6, y + 1);
    let yy = y + 7;
    fonte(8.6, 'normal', [60, 50, 40]);
    for (const x of q) { doc.text(x, M + 6, yy); yy += x.length * 4 + 1.6; }
    y += h + 4;
  };
  const kpis = (itens: [string, string][], destaque = false) => {
    const w = (UTIL - (itens.length - 1) * 3) / itens.length;
    espaco(22);
    itens.forEach(([rot, val], i) => {
      const x = M + i * (w + 3);
      if (destaque) { doc.setFillColor(...ACENTO); doc.rect(x, y - 4, w, 18, 'F'); } else { doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.rect(x, y - 4, w, 18); }
      fonte(6.6, 'bold', destaque ? [220, 214, 250] : CINZA); doc.text(t(rot.toUpperCase()), x + 3.5, y + 1);
      let tam = 12.5; fonte(tam, 'bold', destaque ? [255, 255, 255] : TINTA);
      while (tam > 8 && doc.getTextWidth(t(val)) > w - 7) { tam -= 0.5; doc.setFontSize(tam); }
      doc.text(t(val), x + 3.5, y + 9.5);
    });
    y += 21;
  };

  // ================= CAPA =================
  const hHero = 160;
  const fundoCapa = a.fotos[0]?.url || imgLocal;
  if (fundoCapa) {
    // a foto cobre a área da capa inteira (corta as sobras, como object-fit: cover)
    const capa = await cobrir(fundoCapa, 1600, Math.round((1600 * hHero) / LARG));
    const img = await escurecerBase(capa, 1);
    doc.addImage(img, 'JPEG', 0, 0, LARG, hHero, undefined, 'FAST');
  }
  doc.setFillColor(...TINTA); doc.rect(0, hHero, LARG, ALT - hHero, 'F');
  if (!fundoCapa) doc.rect(0, 0, LARG, hHero, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 8, 9, 9, 'logo', 'FAST');
  fonte(9, 'bold', [255, 255, 255]); doc.text('AJUDA IMOB', M + (logo ? 11.5 : 0), 14);
  const yLogoCapa = logoNaCapa(doc, marca, LARG, M);
  fonte(8, 'normal', [235, 235, 245]);
  if (yLogoCapa) { const wc = doc.getTextWidth(t(`Nº ${codigo}`)) + 6; doc.setFillColor(...TINTA); doc.roundedRect(LARG - M - wc, yLogoCapa - 4.6, wc, 6.4, 1.5, 1.5, 'F'); }
  doc.text(t(`Nº ${codigo}`), LARG - M - (yLogoCapa ? 3 : 0), yLogoCapa || 14, { align: 'right' });
  fonte(9, 'bold', [252, 211, 77]); doc.text(t(NOME_MODELO[a.modelo].toUpperCase()), M, hHero - 30);
  fonte(21, 'bold', [255, 255, 255]);
  const linhasTit = doc.splitTextToSize(t(`${nomeTipo} – ${[im.endereco, im.complemento].filter(Boolean).join(', ')}`), UTIL) as string[];
  doc.text(linhasTit.slice(0, 2), M, hHero - 20);
  fonte(10, 'normal', [210, 214, 226]);
  doc.text(t(`${im.bairro ? `${im.bairro} · ` : ''}${im.cidade}/SC · ${num(im.area, 2)} m² (${rotArea.toLowerCase()})`), M, hHero - 4);
  let yc = hHero + 15;
  const linhaCapa = (k: string, v: string, x: number) => { fonte(7, 'bold', [150, 156, 175]); doc.text(t(k.toUpperCase()), x, yc); fonte(10, 'normal', [255, 255, 255]); doc.text(doc.splitTextToSize(t(v), UTIL / 2 - 6) as string[], x, yc + 5.5); };
  linhaCapa('Solicitante', a.solicitante.nome, M); linhaCapa('Finalidade', a.finalidade, LARG / 2 + 4); yc += 15;
  linhaCapa('Data de referência', dataBR(a.dataPesquisa || a.criadoEm), M); linhaCapa('Matrícula', a.matricula?.numero ? `nº ${a.matricula.numero}${a.matricula.cartorio ? ` – ${a.matricula.cartorio}` : ''}` : '-', LARG / 2 + 4); yc += 18;
  // valor em destaque
  doc.setFillColor(...ACENTO); doc.roundedRect(M, yc - 2, UTIL, 26, 2, 2, 'F');
  fonte(7.2, 'bold', [220, 214, 250]); doc.text('VALOR DE MERCADO', M + 5, yc + 4.5);
  fonte(22, 'bold', [255, 255, 255]); doc.text(t(R$(vf)), M + 5, yc + 15);
  fonte(8.5, 'normal', [230, 226, 255]); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), UTIL * 0.55) as string[], M + 5, yc + 20.5);
  fonte(7.2, 'bold', [220, 214, 250]); doc.text('FAIXA (IC 80%)', LARG - M - 5, yc + 4.5, { align: 'right' });
  fonte(10, 'bold', [255, 255, 255]); doc.text(t(`${R$(r.valorMinimo)} a ${R$(r.valorMaximo)}`), LARG - M - 5, yc + 11, { align: 'right' });
  fonte(8.5, 'normal', [230, 226, 255]); doc.text(t(`${R$(vf / im.area)}/m² · grau ${r.grauFundamentacao === 'fora' ? '-' : r.grauFundamentacao} de fundamentação`), LARG - M - 5, yc + 17, { align: 'right' });
  preparadoPorNaCapa(doc, marca, M, ALT - 24, UTIL, fonte, t);

  // ================= QUADRO-RESUMO =================
  novaPagina();
  fonte(8, 'bold', ACENTO); doc.text(t(NOME_MODELO[a.modelo].toUpperCase()), M, y); y += 7;
  fonte(18, 'bold'); doc.text(t('Quadro-resumo da avaliação'), M, y); y += 10;
  const resumo: [string, string][] = [
    ['Imóvel', `${nomeTipo} – ${[im.endereco, im.complemento].filter(Boolean).join(', ')}`],
    ['Localização', `${im.bairro ? `${im.bairro}, ` : ''}${im.cidade}/SC`],
    ['Matrícula', a.matricula?.numero ? `nº ${a.matricula.numero}${a.matricula.cartorio ? ` – ${a.matricula.cartorio}` : ''}` : '-'],
    ['Proprietário(s)', a.matricula?.proprietarios?.map((p) => p.nome).join('; ') || '-'],
    [rotArea, `${num(im.area, 2)} m²`],
    ['Solicitante', a.solicitante.nome],
    ['Finalidade', a.finalidade],
    ['Data da vistoria / referência', `${dataBR(a.dataVistoria)} / ${dataBR(a.dataPesquisa || a.criadoEm)}`],
    ['Metodologia', 'Método Comparativo Direto de Dados de Mercado (NBR 14653-2), tratamento por fatores'],
    ['Amostra', `${r.amostrasUsadas} imóveis comparáveis num raio de ${a.raioKm} km`],
    ['Enquadramento', `Fundamentação grau ${r.grauFundamentacao === 'fora' ? '-' : r.grauFundamentacao} · precisão grau ${r.grauPrecisao === 'fora' ? '-' : r.grauPrecisao}`],
    ['Avaliador', `${marca?.nome || '-'}${marca?.registro ? ` – ${marca.registro}` : ''}`],
  ];
  resumo.forEach(([k, v], i) => {
    fonte(9.2); const lin = doc.splitTextToSize(t(v), UTIL - 62) as string[];
    const h = lin.length * 4.4 + 3.4;
    if (i % 2 === 0) { doc.setFillColor(248, 247, 253); doc.rect(M, y - 4.4, UTIL, h, 'F'); }
    fonte(7.4, 'bold', CINZA); doc.text(t(k.toUpperCase()), M + 3, y);
    fonte(9.2, 'normal', TINTA); doc.text(lin, M + 62, y);
    y += h;
  });
  y += 4;
  doc.setFillColor(...ACENTO); doc.roundedRect(M, y, UTIL, 30, 2.5, 2.5, 'F');
  fonte(7.4, 'bold', [220, 214, 250]); doc.text('VALOR DE MERCADO ADOTADO', M + 6, y + 8);
  fonte(24, 'bold', [255, 255, 255]); doc.text(t(R$(vf)), M + 6, y + 19);
  fonte(8.4, 'normal', [230, 226, 255]); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), UTIL * 0.58) as string[], M + 6, y + 25);
  fonte(7.4, 'bold', [220, 214, 250]); doc.text(t('VALOR POR M²'), LARG - M - 6, y + 8, { align: 'right' });
  fonte(13, 'bold', [255, 255, 255]); doc.text(t(`${R$(vf / im.area)}/m²`), LARG - M - 6, y + 16, { align: 'right' });
  fonte(8.2, 'normal', [230, 226, 255]); doc.text(t(`Faixa da amostra: ${R$(r.valorMinimo)} a ${R$(r.valorMaximo)}`), LARG - M - 6, y + 23, { align: 'right' });
  y += 40;
  const ySumario = y;
  fonte(11, 'bold'); doc.text('Sumário', M, y); y += 7;
  const paginaSumario = doc.getNumberOfPages();

  // ================= 1. SOLICITANTE E OBJETIVO =================
  novaPagina();
  titulo('Solicitante e objetivo');
  fichas([['Solicitante', a.solicitante.nome], ['CPF / CNPJ', a.solicitante.documento || '-'], ['Telefone', a.solicitante.telefone || '-'], ['E-mail', a.solicitante.email || '-'], ['Finalidade', a.finalidade], ['Data da vistoria', dataBR(a.dataVistoria)]]);
  paragrafo(a.objetivo);
  paragrafo(a.modelo === 'ptam'
    ? 'Parecer elaborado por corretor de imóveis, nos termos da Lei nº 6.530/1978 e das Resoluções COFECI nº 957/2006 e nº 1.066/2007, seguindo a metodologia da ABNT NBR 14653-1 (procedimentos gerais) e NBR 14653-2 (imóveis urbanos).'
    : 'Laudo elaborado conforme a ABNT NBR 14653-1 (procedimentos gerais) e NBR 14653-2 (imóveis urbanos), sob responsabilidade técnica do profissional identificado ao final, com a respectiva ART/RRT.', 8.8, CINZA);

  // ================= 2. IDENTIFICAÇÃO =================
  titulo('Identificação do imóvel');
  const prop = a.matricula?.proprietarios?.map((p) => p.nome + (p.documento ? ` (${p.documento})` : '')).join('; ');
  fichas([
    ['Proprietário(s) – conforme matrícula', prop || 'não identificado na matrícula'], ['Matrícula', a.matricula?.numero ? `nº ${a.matricula.numero}${a.matricula.cnm ? ` · CNM ${a.matricula.cnm}` : ''}` : '-'],
    ['Cartório', a.matricula?.cartorio || '-'], ['Inscrição imobiliária', im.inscricao || a.matricula?.inscricaoImobiliaria || '-'],
    ['Endereço', [im.endereco, im.complemento].filter(Boolean).join(', ')], ['Bairro / cidade', `${im.bairro || '-'} · ${im.cidade}/SC`],
    ['Coordenadas', `${a.localizacao.lat.toFixed(6)}, ${a.localizacao.lon.toFixed(6)}`], ['Certidão emitida em', a.matricula?.dataEmissao || '-'],
  ]);
  if (a.matricula?.descricaoImovel) paragrafo(`Descrição na matrícula: ${a.matricula.descricaoImovel}`, 8.8, CINZA);

  // ================= 3. CARACTERIZAÇÃO =================
  titulo('Caracterização do imóvel');
  const sn = (v?: number) => (v === undefined || v === null ? '-' : String(v));
  fichas([
    ['Tipo', nomeTipo], [rotArea, `${num(im.area, 2)} m²`],
    ...(im.areaTotal ? [['Área total', `${num(im.areaTotal, 2)} m²`] as [string, string]] : []),
    ...(im.areaTerreno && im.tipo !== 'terreno' ? [['Área do terreno', `${num(im.areaTerreno, 2)} m²`] as [string, string]] : []),
    ...(im.tipo !== 'terreno' ? [['Dormitórios / suítes', `${sn(im.dormitorios)} / ${sn(im.suites)}`], ['Banheiros', sn(im.banheiros)], ['Vagas de garagem', sn(im.vagas)], ['Andar', sn(im.andar)], ['Idade aparente', im.idade !== undefined ? `${im.idade} ano(s)` : '-'], ['Estado de conservação', im.conservacao || '-']] as [string, string][] : []),
    ['Padrão construtivo', im.tipo === 'terreno' ? 'não se aplica' : im.padrao || '-'], ['Uso econômico', /sala|loja|galp/.test(im.tipo) ? 'Comercial' : im.tipo === 'terreno' ? 'Terreno urbano' : 'Residencial'],
  ]);
  if (im.diferenciais?.length) paragrafo(`Diferenciais: ${im.diferenciais.join(', ')}.`);
  if (im.descricao) paragrafo(`Vistoria: ${im.descricao}`);
  paragrafo(`Localização: imóvel situado no bairro ${im.bairro || '-'}, em ${im.cidade}/SC. A posição foi conferida no cadastro territorial da Prefeitura (Geoportal) e aparece na foto de satélite abaixo; a região conta com a infraestrutura urbana observada na vistoria.`);
  if (imgLocal) {
    const lado = Math.min(UTIL, 110);
    espaco(lado + 10);
    doc.addImage(imgLocal, 'JPEG', M + (UTIL - lado) / 2, y, lado, lado, undefined, 'FAST');
    y += lado + 4;
    fonte(7.2, 'normal', CINZA); doc.text(t('Localização do imóvel (contorno do lote do cadastro da Prefeitura). Imagem de satélite: Esri World Imagery.'), LARG / 2, y, { align: 'center' }); y += 8;
  }

  // ================= 4. SITUAÇÃO DOCUMENTAL =================
  titulo('Situação da matrícula');
  const onus = a.matricula?.onusAtivos?.filter(Boolean) || [];
  if (onus.length) aviso('Ônus e gravames ativos na matrícula', onus);
  else paragrafo('Na leitura da certidão apresentada, não foram identificados ônus ou gravames ativos (hipoteca, alienação fiduciária, penhora, usufruto ou indisponibilidade).');
  if (a.matricula?.construcoesAverbadas?.filter(Boolean).length) paragrafo(`Construções averbadas: ${a.matricula.construcoesAverbadas.filter(Boolean).join('; ')}.`);
  if (a.matricula?.observacoes?.filter(Boolean).length) paragrafo(`Observações: ${a.matricula.observacoes.filter(Boolean).join('; ')}.`);
  paragrafo('A avaliação considera o imóvel livre e desembaraçado de ônus, com a documentação regular. Pendências documentais podem reduzir o valor ou a liquidez e devem ser conferidas na certidão atualizada.', 8.6, CINZA);

  // ================= 5. METODOLOGIA =================
  titulo('Metodologia');
  paragrafo(`Foi usado o Método Comparativo Direto de Dados de Mercado (NBR 14653-2, item 8.2.1), que identifica o valor de mercado do imóvel pela comparação com imóveis semelhantes à venda na região, num raio de até ${a.raioKm} km.`);
  paragrafo([
    `Tratamento por fatores: o preço por m² de cada anúncio é ajustado ao imóvel avaliado. Fator oferta ${num(FATOR_OFERTA, 2)} (margem de negociação de anúncios); fator área pela fórmula de Abunahman, (Aamostra / Aavaliando)^n, com n = 1/4 até 30% de diferença e 1/8 acima; ${im.tipo !== 'terreno' ? 'fator dormitórios (4% por dormitório de diferença) e fator vagas (3% por vaga), quando o anúncio informa;' : ''} os fatores combinados de cada amostra devem ficar entre 0,50 e 2,00.`,
    'Saneamento: valores discrepantes são retirados pelo critério de Chauvenet, um por vez.',
    `Intervalo de confiança de 80% pela distribuição t de Student; o valor adotado é a média saneada aplicada à área do imóvel, arredondada em até 1% (NBR 14653-1). Campo de arbítrio de ±${pct(ARBITRIO, 0)} em torno da estimativa central.`,
  ].join('\n'));

  // ================= 6. PESQUISA DE MERCADO =================
  titulo('Pesquisa de mercado', true);
  paragrafo(`Pesquisa feita em ${dataBR(a.dataPesquisa || a.criadoEm)} em portais imobiliários e sites de imobiliárias. ${r.amostrasPesquisadas} anúncio(s) encontrado(s); ${escolhidas.length} selecionado(s) por tipo, área e distância; ${r.amostrasUsadas} usado(s) no cálculo após o tratamento.`);
  tabela(['Nº', 'Bairro / local', 'Área m²', 'Preço anunciado', 'R$/m²', 'Dorm.', 'Vagas', 'Dist. km', 'Fonte'],
    escolhidas.map((x, i) => [String(i + 1), [x.bairro, (x as { endereco?: string }).endereco].filter(Boolean).join(' – ') || '-', num(x.areaPrivativa, 0), R$(x.preco), num((x.preco || 0) / (x.areaPrivativa || 1), 0), sn(x.dormitorios), sn(x.vagas), x.distanciaKm !== undefined ? num(x.distanciaKm, 1) : '-', x.manual ? 'informado' : x.portal || 'web']),
    [0.4, 2.2, 0.8, 1.3, 0.9, 0.6, 0.6, 0.7, 1.1], { tam: 7.6, alinhar: ['c', 'l', 'r', 'r', 'r', 'c', 'c', 'r', 'l'], apagadas: escolhidas.map((x, i) => (usadasIds.has(x.id) ? -1 : i)).filter((i) => i >= 0) });
  if (imgAmostras) {
    const lado = 100;
    espaco(lado + 12);
    doc.addImage(imgAmostras, 'JPEG', M + (UTIL - lado) / 2, y, lado, lado, undefined, 'FAST');
    y += lado + 4;
    fonte(7.2, 'normal', CINZA); doc.text(t('Imóvel avaliado (roxo) e amostras usadas (laranja). Sem coordenada no anúncio, a amostra aparece no centro do bairro.'), LARG / 2, y, { align: 'center' }); y += 8;
  }

  // ================= 7. HOMOGENEIZAÇÃO =================
  titulo('Homogeneização');
  paragrafo('Preço por m² de cada amostra ajustado às características do imóvel avaliado. Linhas riscadas foram descartadas no tratamento.');
  tabela(['Nº', 'R$/m² anunciado', 'F. oferta', 'F. área', 'F. dorm.', 'F. vagas', 'Fatores combinados', 'R$/m² homogeneizado', 'Situação'],
    r.fatores.map((f) => [String(numero.get(f.id)), num(f.vu, 0), num(f.oferta, 2), num(f.area, 3), num(f.dormitorios, 2), num(f.vagas, 2), num(f.conjunto, 3), num(f.vuHomogeneizado, 0), f.descartada || 'usada']),
    [0.4, 1.1, 0.7, 0.7, 0.7, 0.7, 1, 1.2, 1.5], { tam: 7.6, alinhar: ['c', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'l'], apagadas: r.fatores.map((f, i) => (f.descartada ? i : -1)).filter((i) => i >= 0) });

  // ================= 8. TRATAMENTO ESTATÍSTICO =================
  espaco(90);
  titulo('Tratamento estatístico e enquadramento');
  kpis([['Amostras usadas', String(r.amostrasUsadas)], ['Média R$/m²', num(r.media, 0)], ['Desvio padrão', num(r.desvio, 0)], ['Coef. de variação', pct(r.cv)]]);
  tabela(['Indicador', 'Valor'], [
    ['t de Student (80%, ' + Math.max(0, r.amostrasUsadas - 1) + ' graus de liberdade)', num(r.t, 3)],
    ['Intervalo de confiança de 80% (R$/m²)', `${num(r.icMin, 0)} a ${num(r.icMax, 0)}`],
    ['Amplitude do intervalo em relação à média', pct(r.amplitude)],
    ['Grau de precisão (NBR 14653-2, tabela 5)', r.grauPrecisao === 'fora' ? 'não enquadrado' : `Grau ${r.grauPrecisao}`],
    ['Pontos de fundamentação (itens 1 a 4)', `${r.pontosFundamentacao.join(' + ')} = ${r.pontosFundamentacao.reduce((s, x) => s + x, 0)}`],
    ['Grau de fundamentação (NBR 14653-2, tabela 3)', r.grauFundamentacao === 'fora' ? 'não enquadrado' : `Grau ${r.grauFundamentacao}`],
    ['Liquidez estimada', r.liquidez],
  ], [3, 1.6], { alinhar: ['l', 'r'] });
  paragrafo('Itens da fundamentação: (1) caracterização do imóvel avaliado; (2) quantidade de dados de mercado efetivamente usados; (3) identificação dos dados de mercado; (4) intervalo admissível de ajuste para o conjunto de fatores.', 8.2, CINZA);
  if (r.avisos.length) aviso('Observações do cálculo', r.avisos);

  // ================= 9. RESULTADO =================
  espaco(95);
  titulo('Valor de mercado');
  paragrafo(`Aplicando a média saneada de ${R$(r.media)}/m² à ${rotArea.toLowerCase()} de ${num(im.area, 2)} m², a amostra indica ${R$(r.valorCalculado)} (${R$(r.valorMercado)} arredondado). ${a.valorAvaliador && Math.abs(a.valorAvaliador - r.valorMercado) / (r.valorMercado || 1) > 0.005
    ? `Considerando a vistoria e o conhecimento do mercado local, o avaliador adota, ${a.valorAvaliador >= r.arbitrioMin && a.valorAvaliador <= r.arbitrioMax ? `dentro do campo de arbítrio (±${pct(ARBITRIO, 0)})` : 'fora do campo de arbítrio, com a justificativa abaixo'}, o valor de:`
    : 'O avaliador adota o valor indicado pela amostra:'}`);
  if (a.justificativaAvaliador?.trim()) paragrafo(`Justificativa do avaliador: ${a.justificativaAvaliador.trim()}`, 9, TINTA);
  espaco(34);
  doc.setFillColor(...ACENTO); doc.roundedRect(M, y - 2, UTIL, 28, 2, 2, 'F');
  fonte(7.2, 'bold', [220, 214, 250]); doc.text(t(`VALOR DE MERCADO EM ${dataBR(a.dataPesquisa || a.criadoEm)}`), LARG / 2, y + 4.5, { align: 'center' });
  fonte(22, 'bold', [255, 255, 255]); doc.text(t(R$(vf)), LARG / 2, y + 15, { align: 'center' });
  fonte(8.8, 'normal', [230, 226, 255]); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), UTIL - 10) as string[], LARG / 2, y + 21.5, { align: 'center' });
  y += 34;
  tabela(['Referência', 'Valor'], [
    ['Faixa do intervalo de confiança (80%)', `${R$(r.valorMinimo)} a ${R$(r.valorMaximo)}`],
    [`Campo de arbítrio (±${pct(ARBITRIO, 0)})`, `${R$(r.arbitrioMin)} a ${R$(r.arbitrioMax)}`],
    ['Valor indicado pela amostra (arredondado)', R$(r.valorMercado)],
    ['Valor adotado por m²', `${R$(vf / im.area)}/m²`],
    ...(a.valorPretendido && difPret !== undefined ? [['Valor pretendido pelo proprietário', `${R$(a.valorPretendido)} (${difPret >= 0 ? '+' : ''}${pct(difPret)} em relação ao valor adotado)`]] : []),
  ], [2.4, 2.2], { alinhar: ['l', 'r'] });
  if (a.valorPretendido && difPret !== undefined) {
    const d = difPret;
    paragrafo(Math.abs(d) <= 0.05 ? 'O valor pretendido está alinhado ao mercado.' : d > 0 ? `O valor pretendido está ${pct(d)} acima do valor de mercado; tende a alongar o tempo de venda.` : `O valor pretendido está ${pct(-d)} abaixo do valor de mercado.`, 9, d > 0.1 ? AMBAR : VERDE);
  }

  // ================= 10. CONSIDERAÇÕES =================
  titulo('Pressupostos, ressalvas e limitações');
  paragrafo([
    'O valor refere-se à data da pesquisa e às condições de mercado dessa data; pode mudar com o tempo.',
    'Os dados do imóvel vêm da certidão de matrícula, do cadastro da Prefeitura e das informações e fotos da vistoria. Não foram feitas medições, análise estrutural ou de vícios ocultos.',
    'Os anúncios são ofertas públicas na internet; as informações de área e preço foram consideradas como anunciadas e ajustadas pelo fator oferta.',
    'Considera-se o imóvel livre e desembaraçado de ônus, com a documentação regular, e o pagamento à vista.',
    ...(a.observacoes?.trim() ? [`Observações de quem avalia: ${a.observacoes.trim()}`] : []),
  ].join('\n'), 9);

  // ================= 11. AVALIADOR =================
  if (marca && (marca.nome || marca.registro)) {
    espaco(60);
    titulo(a.modelo === 'ptam' ? 'Identificação do corretor avaliador' : 'Identificação do responsável técnico');
    fichas([
      ['Nome', marca.nome || '-'], ['CPF', marca.cpf || '-'],
      [a.modelo === 'ptam' ? 'CRECI' : 'Registro profissional', (a.responsavel.tipoRegistro === 'CRECI' && a.responsavel.cnai ? `CRECI ${a.responsavel.cnai}` : marca.registro) || '-'], ...(a.modelo === 'ptam' ? (a.responsavel.tipoRegistro === 'CRECI' ? [] : [['CNAI', a.responsavel.cnai || marca.cnai || '-'] as [string, string]]) : [['ART / RRT', a.responsavel.art || '-'] as [string, string]]),
      ['Imobiliária / empresa', marca.empresa || '-'], ['Endereço profissional', marca.enderecoProfissional || '-'],
      ['Telefone', marca.telefone || '-'], ['E-mail', marca.email || '-'],
    ]);
    if (marca.curriculo?.trim()) paragrafo(`Currículo resumido: ${marca.curriculo.trim()}`);
    if (marca.carteira) paragrafo('Cópia da carteira profissional no anexo.', 8.6, CINZA);
  }

  // ================= 12. ENCERRAMENTO =================
  espaco(80);
  titulo('Encerramento');
  paragrafo(`Este ${a.modelo === 'ptam' ? 'parecer' : 'laudo'} é composto pelas páginas numeradas no rodapé${a.fotos.length ? ', incluindo o relatório fotográfico' : ''} e pelos anexos, e é assinado por quem o elaborou.`);
  fonte(9, 'normal'); doc.text(t(`${im.cidade}/SC, ${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.`), M, y); y += 8;
  espaco(72); y += 4;
  const caixaY = y, caixaH = 62;
  doc.setDrawColor(...LINHA); doc.setLineWidth(0.4); doc.roundedRect(M, caixaY, UTIL, caixaH, 2.5, 2.5);
  doc.setFillColor(...ACENTO); doc.rect(M, caixaY + 2.5, 1.4, caixaH - 5, 'F');
  const cx = a.modelo === 'ptam' ? M + (UTIL - 50) / 2 : LARG / 2;
  y = caixaY + 7;
  if (marca && (marca.nome || marca.assinatura)) {
    blocoAssinatura(doc, marca, cx, y, fonte, t, rotuloAvaliador);
  } else {
    fonte(7.5, 'bold', CINZA); doc.text(t(rotuloAvaliador.toUpperCase()), cx, y, { align: 'center' });
    doc.setDrawColor(30, 34, 44); doc.setLineWidth(0.3); doc.line(cx - 38, y + 20, cx + 38, y + 20);
  }
  const regs = [marca?.cpf ? `CPF ${marca.cpf}` : '', a.modelo === 'ptam' && a.responsavel.cnai ? `${a.responsavel.tipoRegistro === 'CRECI' ? 'CRECI' : 'CNAI'} nº ${a.responsavel.cnai}` : '', a.modelo === 'laudo' && a.responsavel.art ? `${prof.id === 'arquiteto' ? 'RRT' : 'ART'} nº ${a.responsavel.art}` : ''].filter(Boolean).join(' · ');
  if (regs) { fonte(8, 'bold', TINTA); doc.text(t(regs), cx, caixaY + caixaH - 5, { align: 'center' }); }
  if (a.modelo === 'ptam') {
    doc.setDrawColor(...CINZA); doc.setLineWidth(0.3); (doc as any).setLineDashPattern?.([1.5, 1.2], 0); doc.rect(LARG - M - 46, caixaY + 12, 40, 34); (doc as any).setLineDashPattern?.([], 0);
    fonte(6.8, 'normal', CINZA); doc.text(t('Selo certificador'), LARG - M - 26, caixaY + 27, { align: 'center' }); doc.text(t('CNAI / CRECI'), LARG - M - 26, caixaY + 31, { align: 'center' });
  }
  y = caixaY + caixaH + 6;

  // ================= ANEXO: FOTOS =================
  if (a.fotos.length) {
    novaPagina();
    fonte(15, 'bold'); doc.text('Anexo – Relatório fotográfico', M, y); y += 9;
    secoes.push({ n: 0, titulo: 'Anexo – Relatório fotográfico', pagina: doc.getNumberOfPages() });
    const w = (UTIL - 6) / 2, h = 72;
    a.fotos.forEach((f, i) => {
      if (i && i % 4 === 0) { novaPagina(); }
      const col = i % 2, lin = Math.floor((i % 4) / 2);
      const x = M + col * (w + 6), yy = y + lin * (h + 12);
      doc.setFillColor(244, 245, 248); doc.rect(x, yy, w, h, 'F');
      const p = doc.getImageProperties(f.url);
      const k = Math.min(w / p.width, h / p.height);
      doc.addImage(f.url, 'JPEG', x + (w - p.width * k) / 2, yy + (h - p.height * k) / 2, p.width * k, p.height * k, undefined, 'FAST');
      fonte(7.6, 'normal', CINZA); doc.text(t(`Foto ${i + 1}${f.legenda ? ` – ${f.legenda}` : ''}`), x, yy + h + 4.5);
    });
  }

  // ================= ANEXO: CARTEIRA (imagem) =================
  if (marca?.carteira && !marca.carteira.startsWith('data:application/pdf')) {
    novaPagina();
    secoes.push({ n: 0, titulo: 'Anexo – Carteira profissional do avaliador', pagina: doc.getNumberOfPages() });
    fonte(15, 'bold'); doc.text(t(`Anexo – Carteira profissional (${prof.id === 'corretor' ? 'CRECI / CNAI' : prof.registro})`), M, y); y += 9;
    try {
      const p = doc.getImageProperties(marca.carteira);
      const k = Math.min(UTIL / p.width, (ALT - y - 30) / p.height);
      doc.addImage(marca.carteira, p.fileType || 'JPEG', M + (UTIL - p.width * k) / 2, y, p.width * k, p.height * k, undefined, 'FAST');
    } catch { paragrafo('Não foi possível incluir a imagem da carteira.'); }
  }

  // ================= ANEXO: LINKS =================
  const comLink = escolhidas.filter((x) => x.url && /^https?:/.test(x.url));
  if (comLink.length) {
    novaPagina();
    fonte(15, 'bold'); doc.text('Anexo – Fontes das amostras', M, y); y += 9;
    secoes.push({ n: 0, titulo: 'Anexo – Fontes das amostras', pagina: doc.getNumberOfPages() });
    for (const x of comLink) {
      fonte(8, 'bold'); espaco(10);
      doc.text(t(`${numero.get(x.id)}. ${x.titulo || x.tipo}`.slice(0, 110)), M, y); y += 4;
      fonte(7.4, 'normal', ACENTO);
      const lin = doc.splitTextToSize(x.url, UTIL) as string[];
      doc.textWithLink(lin[0], M, y, { url: x.url }); y += 5.4;
    }
  }

  // sumário (preenchido no fim, com as páginas reais)
  doc.setPage(paginaSumario);
  let ys = ySumario + 7;
  const temCarteiraPDF = !!marca?.carteira?.startsWith('data:application/pdf');
  const itensSum = [...secoes, ...(temCarteiraPDF ? [{ n: 0, titulo: 'Anexo – Carteira profissional do avaliador', pagina: doc.getNumberOfPages() + 1 }] : [])];
  const colW = UTIL / 2 - 4;
  itensSum.forEach((sc, i) => {
    const col = i < Math.ceil(itensSum.length / 2) ? 0 : 1, lin = col ? i - Math.ceil(itensSum.length / 2) : i;
    const x = M + col * (colW + 8), yy = ys + lin * 5.6;
    if (yy > ALT - 22) return;
    fonte(8.6, sc.n ? 'normal' : 'bold', sc.n ? TINTA : ACENTO);
    const rot = t(sc.n ? `${sc.n}. ${sc.titulo}` : sc.titulo);
    doc.text(rot, x, yy);
    const wr = doc.getTextWidth(rot);
    fonte(8.6, 'normal', CINZA); doc.text(String(sc.pagina), x + colW, yy, { align: 'right' });
    doc.setDrawColor(210, 212, 220); doc.setLineWidth(0.15); (doc as any).setLineDashPattern?.([0.4, 0.9], 0); doc.line(x + wr + 1.5, yy - 0.6, x + colW - 6, yy - 0.6); (doc as any).setLineDashPattern?.([], 0);
  });

  // rodapé
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, ALT - 13, LARG - M, ALT - 13);
    fonte(7, 'normal', CINZA);
    doc.text(t(`${SIGLA_MODELO[a.modelo]} ${codigo} · ${marca?.nome ? `${marca.nome}${marca.registro ? ` – ${marca.registro}` : ''}` : 'Ajuda Imob'} · gerado em ${new Date().toLocaleDateString('pt-BR')}`), M, ALT - 8.5);
    doc.text(t(`Página ${i} de ${n}${temCarteiraPDF ? ' + anexo' : ''}`), LARG - M, ALT - 8.5, { align: 'right' });
  }
  return doc;
}

/** PDF final: o parecer e, se a carteira do corretor for PDF, as páginas dela no fim. */
export async function pdfAvaliacaoBlob(a: Avaliacao & { somenteLeitura?: boolean }): Promise<Blob> {
  const doc = await gerarPDFAvaliacao(a);
  const marca = await marcaParaPDF(a);
  const base = doc.output('arraybuffer');
  if (!marca?.carteira?.startsWith('data:application/pdf')) return new Blob([base], { type: 'application/pdf' });
  try {
    const { PDFDocument } = await import('pdf-lib');
    const final = await PDFDocument.load(base);
    const bytes = Uint8Array.from(atob(marca.carteira.split(',')[1]), (c) => c.charCodeAt(0));
    const cart = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const paginas = await final.copyPages(cart, cart.getPageIndices());
    paginas.forEach((p) => final.addPage(p));
    return new Blob([(await final.save()) as BlobPart], { type: 'application/pdf' });
  } catch {
    return new Blob([base], { type: 'application/pdf' });
  }
}
