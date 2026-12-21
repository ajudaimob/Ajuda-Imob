// PDF da avaliação: PTAM (Resolução COFECI 1.066/2007) ou laudo (NBR 14653-1/-2).
// Documento formal, com a identidade do avaliador (logomarca, nome e registro): papel branco, tipografia serifada,
// azul-marinho e dourado discreto.
import { jsPDF } from 'jspdf';
import { imagemNaCaixa, marcaParaPDF, type MarcaUsuario } from '../viabilidade/marca';
import { carregarSatelite } from '../viabilidade/satelite';
import { localizarBairro } from '../viabilidade/mercado';
import { haversineKm } from '../viabilidade/geometria';
import { docImovel, type LonLat } from '../viabilidade/tipos';
import { ARBITRIO, FATOR_OFERTA, calcularAvaliacao, selecionarAmostras } from './calculo';
import { porExtenso } from './extenso';
import { PROFISSOES, TIPOS_IMOVEL, valorFinal, type Avaliacao, type ModeloVisual, type Paleta } from './tipos';

type RGB = [number, number, number];
let TINTA: RGB = [33, 36, 44];
let TEXTO: RGB = [52, 55, 64];
let NAVY: RGB = [23, 37, 64];        // cor principal da paleta
let OURO: RGB = [160, 126, 66];      // cor de destaque
let OURO_CLARO: RGB = [214, 194, 152];
let CINZA: RGB = [116, 118, 126];
let LINHA: RGB = [222, 217, 206];
let CREME: RGB = [250, 247, 240];    // fundo claro
const hex = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

export const MODELOS_VISUAIS: { id: ModeloVisual; nome: string; descricao: string }[] = [
  { id: 'classico', nome: 'Clássico', descricao: 'Capa com moldura, tudo centralizado e letra serifada' },
  { id: 'moderno', nome: 'Moderno', descricao: 'Foto grande na capa, faixas de cor e letra sem serifa' },
  { id: 'executivo', nome: 'Executivo', descricao: 'Faixa lateral com a sua marca e títulos com barra' },
];
export const PALETAS: { id: Paleta; nome: string; principal: RGB; destaque: RGB; claro: RGB; destaqueClaro: RGB; linha: RGB }[] = [
  { id: 'marinho', nome: 'Azul-marinho e dourado', principal: [23, 37, 64], destaque: [160, 126, 66], claro: [250, 247, 240], destaqueClaro: [214, 194, 152], linha: [222, 217, 206] },
  { id: 'verde', nome: 'Verde-musgo e cobre', principal: [27, 64, 50], destaque: [170, 104, 60], claro: [246, 248, 243], destaqueClaro: [222, 184, 156], linha: [214, 222, 212] },
  { id: 'grafite', nome: 'Grafite e bordô', principal: [40, 42, 48], destaque: [128, 32, 52], claro: [248, 246, 246], destaqueClaro: [214, 168, 176], linha: [224, 218, 220] },
];
function aplicarPaleta(id?: Paleta) {
  const p = PALETAS.find((x) => x.id === id) || PALETAS[0];
  NAVY = p.principal; OURO = p.destaque; CREME = p.claro; OURO_CLARO = p.destaqueClaro; LINHA = p.linha;
  TINTA = [33, 36, 44]; TEXTO = [52, 55, 64]; CINZA = [116, 118, 126];
}
const M = 20, LARG = 210, ALT = 297, UTIL = LARG - 2 * M;
const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = (n?: number, d = 0) => (n ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n?: number, d = 1) => `${((n ?? 0) * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const dataBR = (s?: string) => (s ? new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString('pt-BR') : '-');
const dataExtenso = (d = new Date()) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

export const NOME_MODELO = { ptam: 'Parecer Técnico de Avaliação Mercadológica', laudo: 'Laudo de Avaliação de Imóvel Urbano' } as const;
export const SIGLA_MODELO = { ptam: 'PTAM', laudo: 'Laudo de avaliação' } as const;

/** Número do documento como sai no papel: AVA-2026-000012 → 000012/2026. */
export const numeroDocumento = (codigo?: string) => {
  const m = /(\d{4})-(\d+)$/.exec(codigo || '');
  return m ? `${m[2]}/${m[1]}` : 'minuta';
};

let SERIF = 'times';
let SANS = 'helvetica';
let unicode = false;
const t = (s: unknown) => (unicode ? String(s ?? '').replace(/[\u{10000}-\u{10FFFF}]/gu, '') : String(s ?? '')
  .replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[^\x00-\xff]/g, ''));

async function carregarFontes(doc: jsPDF) {
  try {
    const b64 = async (url: string) => {
      const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    };
    const [reg, bold, ital, sreg, sbold] = await Promise.all([...['Regular', 'Bold', 'Italic'].map((p) => b64(`/fonts/CrimsonText-${p}.ttf`)), b64('/fonts/LiberationSans-Regular.ttf'), b64('/fonts/LiberationSans-Bold.ttf')]);
    doc.addFileToVFS('CrimsonText-Regular.ttf', reg); doc.addFont('CrimsonText-Regular.ttf', 'crimson', 'normal');
    doc.addFileToVFS('CrimsonText-Bold.ttf', bold); doc.addFont('CrimsonText-Bold.ttf', 'crimson', 'bold');
    doc.addFileToVFS('CrimsonText-Italic.ttf', ital); doc.addFont('CrimsonText-Italic.ttf', 'crimson', 'italic');
    doc.addFileToVFS('LiberationSans-Regular.ttf', sreg); doc.addFont('LiberationSans-Regular.ttf', 'liberation', 'normal');
    doc.addFileToVFS('LiberationSans-Bold.ttf', sbold); doc.addFont('LiberationSans-Bold.ttf', 'liberation', 'bold');
    SERIF = 'crimson'; SANS = 'liberation'; unicode = true;
  } catch { SERIF = 'times'; SANS = 'helvetica'; unicode = false; }
}

async function cobrir(url: string, w: number, h: number): Promise<string> {
  const img = await new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const f = Math.max(w / img.width, h / img.height);
  c.getContext('2d')!.drawImage(img, (w - img.width * f) / 2, (h - img.height * f) / 2, img.width * f, img.height * f);
  return c.toDataURL('image/jpeg', 0.9);
}

function pino(g: CanvasRenderingContext2D, x: number, y: number, r: number, cor: string, rotulo?: string) {
  g.beginPath(); g.arc(x, y - r * 1.4, r, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath();
  g.fillStyle = cor; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = '#fff'; g.stroke();
  if (rotulo) { g.fillStyle = '#fff'; g.font = `bold ${r * 1.05}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rotulo, x, y - r * 1.4); }
  else { g.beginPath(); g.arc(x, y - r * 1.4, r * 0.36, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }
}

/** Foto de satélite com o contorno do lote e um marcador no centro. */
async function mapaLocalizacao(a: Avaliacao, raio = 170): Promise<string | null> {
  const f = await carregarSatelite(a.localizacao, raio, 1400).catch(() => null);
  if (!f) return null;
  const c = document.createElement('canvas'); c.width = f.imagem.width; c.height = f.imagem.height;
  const g = c.getContext('2d')!; g.drawImage(f.imagem, 0, 0);
  const lado = c.width, mx = 111320 * Math.cos((a.localizacao.lat * Math.PI) / 180), my = 110540;
  const px = (lon: number, lat: number): [number, number] => [lado / 2 + ((lon - a.localizacao.lon) * mx * lado) / (2 * raio), lado / 2 - ((lat - a.localizacao.lat) * my * lado) / (2 * raio)];
  for (const anel of a.aneisLote || []) {
    g.beginPath(); anel.forEach(([lo, la], i) => { const [x, y] = px(lo, la); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
    g.fillStyle = 'rgba(255,240,200,0.2)'; g.fill(); g.lineWidth = lado / 280; g.strokeStyle = '#f2d58f'; g.stroke();
  }
  pino(g, lado / 2, lado / 2, lado / 36, hex(NAVY));
  return c.toDataURL('image/jpeg', 0.88);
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
  const vistos = new Map<string, number>();
  for (const u of usadas) {
    let [x, y] = px(u.pos);
    const k = `${Math.round(x / 8)},${Math.round(y / 8)}`, q = vistos.get(k) || 0; vistos.set(k, q + 1);
    if (q) { const ang = q * 2.4, rr = (lado / 60) * Math.sqrt(q); x += Math.cos(ang) * rr; y += Math.sin(ang) * rr; }
    pino(g, x, y, lado / 50, hex(OURO), String(u.n));
  }
  pino(g, lado / 2, lado / 2, lado / 38, hex(NAVY));
  return c.toDataURL('image/jpeg', 0.88);
}

export async function gerarPDFAvaliacao(a: Avaliacao & { somenteLeitura?: boolean }): Promise<jsPDF> {
  const ap = a.aparencia || a.marca?.aparencia;
  aplicarPaleta(ap?.paleta as Paleta | undefined);
  const visual: ModeloVisual = (ap?.modelo as ModeloVisual) || 'classico';
  const r = a.resultado || calcularAvaliacao(a);
  const im = a.imovel;
  const vf = valorFinal(a);
  const difPret = a.valorPretendido && vf ? (a.valorPretendido - vf) / vf : undefined;
  const nDoc = numeroDocumento(a.codigo);
  const sigla = a.modelo === 'ptam' ? 'PTAM' : 'Laudo';
  const nomeTipo = TIPOS_IMOVEL.find((x) => x.id === im.tipo)?.nome || im.tipo;
  const rotArea = im.tipo === 'terreno' ? 'Área do terreno' : /casa|galp/.test(im.tipo) ? 'Área construída' : 'Área privativa';
  const prof = PROFISSOES.find((p) => p.id === (a.responsavel.profissao || (a.modelo === 'ptam' ? 'corretor' : 'engenheiro')))!;
  const rotuloAvaliador = prof.id === 'corretor' ? 'Corretor de Imóveis Avaliador' : prof.id === 'engenheiro' ? 'Engenheiro(a) Avaliador(a)' : 'Arquiteto(a) Avaliador(a)';
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  await carregarFontes(doc);
  const marca: MarcaUsuario | null = await marcaParaPDF(a);
  const assinante = marca?.nome || '';
  const escolhidas = selecionarAmostras(a);
  const usadasIds = new Set(r.fatores.filter((f) => !f.descartada).map((f) => f.id));
  const numero = new Map(escolhidas.map((x, i) => [x.id, i + 1]));
  const posicoes = escolhidas.filter((x) => usadasIds.has(x.id)).map((x) => ({ n: numero.get(x.id)!, pos: (x.lat && x.lon ? { lat: x.lat, lon: x.lon } : localizarBairro(x.bairro)) as LonLat })).filter((x) => x.pos);
  const [imgLocal, imgAmostras] = await Promise.all([mapaLocalizacao(a), posicoes.length ? mapaAmostras(a, posicoes) : Promise.resolve(null)]);
  let y = M, secao = 0;
  const secoes: { n: number; titulo: string; pagina: number }[] = [];

  // família do texto corrido e dos títulos conforme o modelo visual
  const CORPO = visual === 'moderno' ? SANS : SERIF;
  const TIT = visual === 'classico' ? SERIF : visual === 'moderno' ? SANS : SERIF;
  const escala = CORPO === SANS ? 0.9 : 1;   // a sem serifa é mais larga
  const usar = (fam: string, tam: number, peso: 'normal' | 'bold' | 'italic', cor: RGB) => {
    const p = fam === SANS && peso === 'italic' ? 'normal' : peso;
    doc.setFont(fam, p); doc.setFontSize(fam === SANS ? tam * 0.9 : tam); doc.setTextColor(...cor);
  };
  const fonte = (tam: number, peso: 'normal' | 'bold' | 'italic' = 'normal', cor: RGB = TEXTO) => usar(CORPO, tam, peso, cor);
  const fonteTit = (tam: number, peso: 'normal' | 'bold' | 'italic' = 'bold', cor: RGB = NAVY) => usar(TIT, tam, peso, cor);
  void escala;
  const versal = (s: string, x: number, yy: number, tam: number, cor: RGB, opts: { align?: 'left' | 'center' | 'right'; espaco?: number; peso?: 'normal' | 'bold' } = {}) => {
    fonteTit(tam, opts.peso || 'bold', cor);
    doc.text(t(s.toUpperCase()), x, yy, { align: opts.align || 'left', charSpace: opts.espaco ?? 0.6 } as any);
  };
  const filete = (yy: number, x0 = M, x1 = LARG - M, cor: RGB = LINHA, larg = 0.25) => { doc.setDrawColor(...cor); doc.setLineWidth(larg); doc.line(x0, yy, x1, yy); };
  const filetesDuplos = (yy: number, x0 = M, x1 = LARG - M) => { filete(yy, x0, x1, OURO, 0.5); filete(yy + 1.1, x0, x1, OURO, 0.15); };

  const cabecalho = () => {
    if (visual === 'moderno') { doc.setFillColor(...NAVY); doc.rect(0, 0, LARG, 3, 'F'); doc.setFillColor(...OURO); doc.rect(0, 3, LARG * 0.28, 0.9, 'F'); }
    if (visual === 'executivo') { doc.setFillColor(...NAVY); doc.rect(0, 0, 7, ALT, 'F'); doc.setFillColor(...OURO); doc.rect(7, 0, 0.8, ALT, 'F'); }
    if (marca?.logo) imagemNaCaixa(doc, marca.logo, M, 7, 34, 9);
    else if (marca?.empresa || assinante) versal(marca?.empresa || assinante, M, 12.5, 7.5, NAVY);
    fonte(8.5, 'italic', CINZA); doc.text(t(`${NOME_MODELO[a.modelo]} · nº ${nDoc}`), LARG - M, 12.5, { align: 'right' });
    filete(17.5, M, LARG - M, visual === 'classico' ? OURO : LINHA, visual === 'classico' ? 0.35 : 0.3);
    y = 29;
  };
  const novaPagina = () => { doc.addPage(); cabecalho(); };
  const espaco = (h: number) => { if (y + h > ALT - 22) novaPagina(); };
  const titulo = (s: string, novaPag = false) => {
    if (novaPag) novaPagina(); else { espaco(32); if (y > 32) y += 4; }
    secao++;
    secoes.push({ n: secao, titulo: s, pagina: doc.getNumberOfPages() });
    if (visual === 'moderno') {
      doc.setFillColor(...NAVY); doc.rect(M, y - 6, 9, 9, 'F');
      fonteTit(10.5, 'bold', [255, 255, 255]); doc.text(String(secao), M + 4.5, y, { align: 'center' });
      versal(s, M + 13, y, 12, NAVY, { espaco: 0.15 });
      y += 4; doc.setFillColor(...OURO); doc.rect(M + 13, y - 1.2, 18, 0.9, 'F');
      y += 7;
    } else if (visual === 'executivo') {
      doc.setFillColor(...OURO); doc.rect(M, y - 6, 1.6, 8.5, 'F');
      fonteTit(14, 'bold', NAVY); doc.text(`${secao}`, M + 5, y);
      fonteTit(14, 'bold', NAVY); doc.text(t(s), M + 13, y);
      y += 3.2; filete(y, M + 5, LARG - M, LINHA, 0.3);
      y += 7.5;
    } else {
      fonte(15, 'bold', OURO); doc.text(`${secao}.`, M, y);
      versal(s, M + 9, y, 12.5, NAVY, { espaco: 0.5 });
      y += 3; filete(y, M, LARG - M, LINHA, 0.3);
      y += 7.5;
    }
  };
  const paragrafo = (s: string, tam = 10.6, cor: RGB = TEXTO, estilo: 'normal' | 'italic' = 'normal') => {
    fonte(tam, estilo, cor);
    for (const bloco of t(s).split('\n').filter(Boolean)) {
      const linhas = doc.splitTextToSize(bloco, UTIL) as string[];
      linhas.forEach((l, i) => {
        espaco(5.6);
        if (i < linhas.length - 1) doc.text(l, M, y, { maxWidth: UTIL, align: 'justify' } as any); else doc.text(l, M, y);
        y += tam * 0.47;
      });
      y += 2.4;
    }
  };
  const fichas = (linhas: [string, string][], colunas = 2) => {
    const w = UTIL / colunas;
    for (let i = 0; i < linhas.length; i += colunas) {
      const grupo = linhas.slice(i, i + colunas);
      fonte(10.4);
      const alturas = grupo.map(([, v]) => (doc.splitTextToSize(t(v || '-'), w - 5) as string[]).length);
      const h = Math.max(...alturas) * 4.5 + 7;
      espaco(h);
      grupo.forEach(([k, v], j) => {
        const x = M + j * w;
        versal(k, x, y, 6.8, CINZA, { espaco: 0.5 });
        fonte(10.4, 'normal', TINTA); doc.text(doc.splitTextToSize(t(v || '-'), w - 5) as string[], x, y + 4.8);
      });
      y += h;
      filete(y - 3, M, LARG - M, LINHA, 0.15);
      y += 1.2;
    }
    y += 2;
  };
  const tabela = (cab: string[], linhas: string[][], larg: number[], opts: { tam?: number; apagadas?: number[]; alinhar?: ('l' | 'r' | 'c')[]; total?: boolean } = {}) => {
    const tam = opts.tam ?? 9.2;
    const soma = larg.reduce((s, x) => s + x, 0);
    const L = larg.map((x) => (x / soma) * UTIL);
    const al = opts.alinhar || cab.map((_, k) => (k === 0 ? 'l' : 'r'));
    const xCol = (k: number) => M + L.slice(0, k).reduce((s, x) => s + x, 0);
    const xTxt = (k: number) => (al[k] === 'r' ? xCol(k) + L[k] - 1.2 : al[k] === 'c' ? xCol(k) + L[k] / 2 : xCol(k) + 1.2);
    const alg = (k: number) => (al[k] === 'r' ? 'right' : al[k] === 'c' ? 'center' : 'left') as 'right' | 'center' | 'left';
    const cabTab = () => {
      fonte(6.6, 'bold', visual === 'moderno' ? [255, 255, 255] : NAVY);
      const partes = cab.map((h, k) => doc.splitTextToSize(t(h.toUpperCase()), L[k] - 1.5) as string[]);
      const hc = Math.max(...partes.map((p) => p.length));
      if (visual !== 'classico') { doc.setFillColor(...(visual === 'moderno' ? NAVY : CREME)); doc.rect(M, y - 4, UTIL, (hc - 1) * 2.8 + 6, 'F'); fonte(6.6, 'bold', visual === 'moderno' ? [255, 255, 255] : NAVY); }
      partes.forEach((p, k) => doc.text(p, xTxt(k), y, { align: alg(k) }));
      y += (hc - 1) * 2.8 + 2; filete(y, M, LARG - M, OURO, visual === 'moderno' ? 0.8 : 0.45); y += 4.4;
    };
    const estimada = linhas.length * (tam * 0.4 + 2.8) + 14;
    espaco(estimada <= 150 ? estimada : 16); cabTab();
    linhas.forEach((cel, i) => {
      const ultima = opts.total && i === linhas.length - 1;
      const apagada = opts.apagadas?.includes(i);
      fonte(tam);
      const partes = cel.map((s, k) => doc.splitTextToSize(t(s), L[k] - 2.2) as string[]);
      const h = Math.max(...partes.map((q) => q.length)) * tam * 0.4 + 2.6;
      if (y + h > ALT - 22) { novaPagina(); cabTab(); }
      if (i % 2 === 1 || ultima) { doc.setFillColor(...CREME); doc.rect(M, y - 3.7, UTIL, h, 'F'); }
      partes.forEach((q, k) => { fonte(tam, ultima ? 'bold' : 'normal', apagada ? [176, 176, 180] : TINTA); doc.text(q, xTxt(k), y, { align: alg(k) }); });
      if (apagada) { doc.setDrawColor(180, 180, 186); doc.setLineWidth(0.18); doc.line(M + 1, y - 1.1, LARG - M - 1, y - 1.1); }
      y += h;
    });
    filete(y - 3.3, M, LARG - M, LINHA, 0.3);
    y += 4;
  };
  const nota = (tit: string, linhas: string[]) => {
    fonte(10);
    const q = linhas.map((l) => doc.splitTextToSize(t(l), UTIL - 14) as string[]);
    const h = q.reduce((s, x) => s + x.length * 4.4 + 1.6, 0) + 11;
    espaco(h + 2);
    doc.setFillColor(...CREME); doc.rect(M, y - 4, UTIL, h, 'F');
    doc.setFillColor(...OURO); doc.rect(M, y - 4, 0.9, h, 'F');
    versal(tit, M + 7, y + 1.5, 7.4, OURO);
    let yy = y + 7.5;
    fonte(10, 'normal', TEXTO);
    for (const x of q) { doc.text(x, M + 7, yy); yy += x.length * 4.4 + 1.6; }
    y += h + 4;
  };
  const caixaValor = (rotulo: string, valor: number, sub?: string) => {
    espaco(42);
    const h = 33;
    const escuro = visual === 'moderno';
    if (escuro) { doc.setFillColor(...NAVY); doc.rect(M, y, UTIL, h, 'F'); doc.setFillColor(...OURO); doc.rect(M, y + h - 1.2, UTIL, 1.2, 'F'); }
    else if (visual === 'executivo') { doc.setFillColor(...CREME); doc.rect(M, y, UTIL, h, 'F'); doc.setFillColor(...OURO); doc.rect(M, y, 2, h, 'F'); }
    else { doc.setFillColor(...CREME); doc.rect(M, y, UTIL, h, 'F'); filetesDuplos(y); filete(y + h - 1.1, M, LARG - M, OURO, 0.15); filete(y + h, M, LARG - M, OURO, 0.5); }
    versal(rotulo, LARG / 2, y + 8, 7.6, escuro ? OURO_CLARO : OURO, { align: 'center', espaco: 1 });
    fonteTit(25, 'bold', escuro ? [255, 255, 255] : NAVY); doc.text(t(R$(valor)), LARG / 2, y + 19, { align: 'center' });
    fonte(10.5, 'italic', escuro ? [225, 228, 236] : TEXTO); doc.text(doc.splitTextToSize(t(`(${porExtenso(valor)})`), UTIL - 20) as string[], LARG / 2, y + 25.5, { align: 'center' });
    y += h + 6;
    if (sub) { fonte(9.4, 'italic', CINZA); doc.text(t(sub), LARG / 2, y - 1.5, { align: 'center' }); y += 4; }
  };
  const figura = (img: string, lado: number, legenda: string) => {
    espaco(lado + 12);
    const x = M + (UTIL - lado) / 2;
    doc.addImage(img, 'JPEG', x, y, lado, lado, undefined, 'FAST');
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.rect(x - 1.2, y - 1.2, lado + 2.4, lado + 2.4);
    y += lado + 6;
    fonte(8.6, 'italic', CINZA); doc.text(doc.splitTextToSize(t(legenda), UTIL) as string[], LARG / 2, y, { align: 'center' }); y += 9;
  };

  // ======================= CAPA =======================

  const fotoCapaX = a.fotos[0]?.url || imgLocal;
  const titCapaX = a.modelo === 'ptam' ? ['Parecer Técnico de', 'Avaliação Mercadológica'] : ['Laudo de Avaliação', 'de Imóvel Urbano'];
  const enderecoCapa = `${nomeTipo} – ${[im.endereco, im.complemento].filter(Boolean).join(', ')}`;
  const localCapa = `${im.bairro ? `${im.bairro} · ` : ''}${im.cidade}/SC · ${num(im.area, 2)} m² de ${rotArea.toLowerCase()}`;
  const di = docImovel(a.matricula);
  const semMat = a.possuiMatricula === false;              // informado: imóvel sem matrícula
  const temDoc = !!a.matricula;
  const certidao = temDoc && !di.contrato;                  // certidão de matrícula apresentada
  const rotDoc = semMat || di.contrato ? 'Documento do imóvel' : 'Matrícula';
  const matCapa = semMat ? 'Sem matrícula' : di.contrato ? `Contrato${a.matricula?.dataContrato ? ` ${a.matricula.dataContrato}` : ''}` : a.matricula?.numero ? `nº ${a.matricula.numero}` : '-';
  const matRef = semMat ? `Imóvel sem matrícula no Registro de Imóveis${di.contrato ? ` · contrato de compra e venda${a.matricula?.dataContrato ? ` de ${a.matricula.dataContrato}` : ''}` : ''}` : !temDoc ? 'Matrícula não apresentada' : di.contrato ? di.resumo : a.matricula?.numero ? `nº ${a.matricula.numero}${a.matricula.cartorio ? ` – ${a.matricula.cartorio}` : ''}` : '-';
  if (visual === 'moderno') {
    const hFoto = 148;
    if (fotoCapaX) doc.addImage(await cobrir(fotoCapaX, 1600, Math.round((1600 * hFoto) / LARG)), 'JPEG', 0, 0, LARG, hFoto, undefined, 'FAST');
    else { doc.setFillColor(...CREME); doc.rect(0, 0, LARG, hFoto, 'F'); }
    doc.setFillColor(...NAVY); doc.rect(0, hFoto, LARG, ALT - hFoto, 'F');
    doc.setFillColor(...OURO); doc.rect(0, hFoto, LARG, 1.6, 'F');
    if (marca?.logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(M - 4, 12, 62, 24, 2, 2, 'F'); imagemNaCaixa(doc, marca.logo, M - 4 + 31, 15, 54, 18, 'centro'); }
    else if (marca?.empresa || assinante) { doc.setFillColor(255, 255, 255); doc.roundedRect(M - 4, 12, 70, 14, 2, 2, 'F'); versal(marca?.empresa || assinante, M, 21, 9, NAVY, { espaco: 0.4 }); }
    let ym = hFoto + 18;
    versal(`${sigla} nº ${nDoc}`, M, ym, 8.5, OURO_CLARO, { espaco: 1 }); ym += 9;
    fonteTit(24, 'bold', [255, 255, 255]); doc.text(t(titCapaX[0]), M, ym); ym += 10; doc.text(t(titCapaX[1]), M, ym); ym += 10;
    fonte(12.5, 'bold', [255, 255, 255]); const le = (doc.splitTextToSize(t(enderecoCapa), UTIL) as string[]).slice(0, 2); doc.text(le, M, ym); ym += le.length * 5.6;
    fonte(10.5, 'normal', [200, 206, 220]); doc.text(t(localCapa), M, ym); ym += 11;
    const itemM = (k: string, v: string, x: number) => { versal(k, x, ym, 6.6, OURO_CLARO, { espaco: 0.5 }); fonte(10.2, 'normal', [255, 255, 255]); doc.text((doc.splitTextToSize(t(v), 40) as string[]).slice(0, 2), x, ym + 5); };
    itemM('Solicitante', a.solicitante.nome, M); itemM('Finalidade', a.finalidade, M + 43); itemM(semMat || di.contrato ? 'Documento' : 'Matrícula', matCapa, M + 86); itemM('Referência', dataBR(a.dataPesquisa || a.criadoEm), M + 129); ym += 17;
    doc.setDrawColor(...OURO); doc.setLineWidth(0.5); doc.rect(M, ym, UTIL, 24);
    versal('Valor de mercado', M + 6, ym + 8, 7.2, OURO_CLARO, { espaco: 1 });
    fonteTit(21, 'bold', [255, 255, 255]); doc.text(t(R$(vf)), M + 6, ym + 18);
    fonte(9.4, 'italic', [210, 214, 226]); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), 88) as string[], LARG - M - 6, ym + 11, { align: 'right' });
    const yAm = ALT - 16;
    fonte(10.5, 'bold', [255, 255, 255]); doc.text(t(assinante || rotuloAvaliador), M, yAm);
    fonte(9, 'normal', [200, 206, 220]); doc.text(t([rotuloAvaliador, marca?.registro].filter(Boolean).join(' · ')), M, yAm + 4.6);
    doc.text(t(`${im.cidade}/SC, ${dataExtenso()}`), LARG - M, yAm + 4.6, { align: 'right' });
  } else if (visual === 'executivo') {
    const SB = 64;
    doc.setFillColor(...NAVY); doc.rect(0, 0, SB, ALT, 'F'); doc.setFillColor(...OURO); doc.rect(SB, 0, 1.2, ALT, 'F');
    if (marca?.logo) { doc.setFillColor(255, 255, 255); doc.rect(8, 18, SB - 16, 30, 'F'); imagemNaCaixa(doc, marca.logo, SB / 2, 21, SB - 22, 24, 'centro'); }
    else if (marca?.empresa || assinante) { fonteTit(12, 'bold', [255, 255, 255]); doc.text(doc.splitTextToSize(t(marca?.empresa || assinante), SB - 16) as string[], 8, 30); }
    let ys2 = 70;
    const itemE = (k: string, v: string) => { versal(k, 9, ys2, 6.6, OURO_CLARO, { espaco: 0.6 }); fonte(10.2, 'normal', [255, 255, 255]); const l = (doc.splitTextToSize(t(v), SB - 18) as string[]).slice(0, 3); doc.text(l, 9, ys2 + 5); ys2 += 9 + l.length * 4.4; };
    itemE('Documento', `${sigla} nº ${nDoc}`); itemE('Data de referência', dataBR(a.dataPesquisa || a.criadoEm)); itemE('Solicitante', a.solicitante.nome); itemE('Finalidade', a.finalidade); itemE(rotDoc, matRef);
    fonteTit(11, 'bold', [255, 255, 255]); doc.text(doc.splitTextToSize(t(assinante || rotuloAvaliador), SB - 18) as string[], 9, ALT - 40);
    fonte(9, 'normal', [205, 210, 222]); doc.text(doc.splitTextToSize(t([rotuloAvaliador, marca?.registro, marca?.empresa].filter(Boolean).join(' · ')), SB - 18) as string[], 9, ALT - 33);
    const X = SB + 12, W2 = LARG - X - 16;
    let ye = 40;
    fonteTit(24, 'bold', NAVY); doc.text(t(titCapaX[0]), X, ye); ye += 10.5; doc.text(t(titCapaX[1]), X, ye); ye += 6;
    doc.setFillColor(...OURO); doc.rect(X, ye, 26, 1.4, 'F'); ye += 12;
    if (fotoCapaX) { const hF2 = 84; doc.addImage(await cobrir(fotoCapaX, 1400, Math.round((1400 * hF2) / W2)), 'JPEG', X, ye, W2, hF2, undefined, 'FAST'); ye += hF2 + 11; }
    fonteTit(14.5, 'bold', TINTA); const le2 = (doc.splitTextToSize(t(enderecoCapa), W2) as string[]).slice(0, 2); doc.text(le2, X, ye); ye += le2.length * 6;
    fonte(11, 'italic', CINZA); doc.text(doc.splitTextToSize(t(localCapa), W2) as string[], X, ye); ye += 14;
    doc.setFillColor(...CREME); doc.rect(X, ye, W2, 32, 'F'); doc.setFillColor(...OURO); doc.rect(X, ye, 2, 32, 'F');
    versal('Valor de mercado', X + 8, ye + 9, 7.4, OURO, { espaco: 1 });
    fonteTit(23, 'bold', NAVY); doc.text(t(R$(vf)), X + 8, ye + 20);
    fonte(9.8, 'italic', TEXTO); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), W2 - 14) as string[], X + 8, ye + 26.5);
    fonte(9.6, 'italic', CINZA); doc.text(t(`${im.cidade}/SC, ${dataExtenso()}`), LARG - 16, ALT - 18, { align: 'right' });
  } else {
    doc.setDrawColor(...OURO); doc.setLineWidth(0.5); doc.rect(10, 10, LARG - 20, ALT - 20);
    doc.setLineWidth(0.15); doc.rect(11.6, 11.6, LARG - 23.2, ALT - 23.2);
    let yc = 24;
    if (marca?.logo) { imagemNaCaixa(doc, marca.logo, LARG / 2, yc, 70, 24, 'centro'); yc += 30; }
    else if (marca?.empresa || assinante) { versal(marca?.empresa || assinante, LARG / 2, yc + 10, 13, NAVY, { align: 'center', espaco: 1.2 }); yc += 18; }
    filetesDuplos(yc, 50, LARG - 50); yc += 13;
    const titCapa = a.modelo === 'ptam' ? ['Parecer Técnico de', 'Avaliação Mercadológica'] : ['Laudo de Avaliação', 'de Imóvel Urbano'];
    versal(titCapa[0], LARG / 2, yc, 17, NAVY, { align: 'center', espaco: 1.1 }); yc += 8.5;
    versal(titCapa[1], LARG / 2, yc, 17, NAVY, { align: 'center', espaco: 1.1 }); yc += 8;
    fonte(11.5, 'italic', OURO); doc.text(t(`${sigla} nº ${nDoc}`), LARG / 2, yc, { align: 'center' }); yc += 8;
    const fotoCapa = a.fotos[0]?.url || imgLocal;
    const wF = 128, hF = 78;
    if (fotoCapa) {
      const img = await cobrir(fotoCapa, 1500, Math.round((1500 * hF) / wF));
      doc.addImage(img, 'JPEG', (LARG - wF) / 2, yc, wF, hF, undefined, 'FAST');
      doc.setDrawColor(...OURO_CLARO); doc.setLineWidth(0.35); doc.rect((LARG - wF) / 2 - 1.6, yc - 1.6, wF + 3.2, hF + 3.2);
      yc += hF + 11;
    } else yc += 6;
    fonte(15, 'bold', TINTA);
    const linhasImovel = (doc.splitTextToSize(t(`${nomeTipo} – ${[im.endereco, im.complemento].filter(Boolean).join(', ')}`), UTIL - 10) as string[]).slice(0, 2);
    doc.text(linhasImovel, LARG / 2, yc, { align: 'center' }); yc += linhasImovel.length * 6.2;
    fonte(11, 'italic', CINZA); doc.text(t(`${im.bairro ? `${im.bairro} · ` : ''}${im.cidade}/SC · ${num(im.area, 2)} m² de ${rotArea.toLowerCase()}`), LARG / 2, yc, { align: 'center' }); yc += 9;
    const colCapa = [M + 8, LARG / 2 + 4];
    const itemCapa = (k: string, v: string, x: number, yy: number) => { versal(k, x, yy, 6.6, CINZA, { espaco: 0.6 }); fonte(10.6, 'normal', TINTA); doc.text((doc.splitTextToSize(t(v), UTIL / 2 - 12) as string[]).slice(0, 2), x, yy + 5); };
    itemCapa('Solicitante', a.solicitante.nome, colCapa[0], yc); itemCapa('Finalidade', a.finalidade, colCapa[1], yc); yc += 13;
    itemCapa(rotDoc, matRef, colCapa[0], yc); itemCapa('Data de referência', dataBR(a.dataPesquisa || a.criadoEm), colCapa[1], yc); yc += 16;
    const hv = 27, yv = Math.min(yc, ALT - 72);
    doc.setFillColor(...CREME); doc.rect(M + 8, yv, UTIL - 16, hv, 'F');
    filetesDuplos(yv, M + 8, LARG - M - 8); filete(yv + hv - 1.1, M + 8, LARG - M - 8, OURO, 0.15); filete(yv + hv, M + 8, LARG - M - 8, OURO, 0.5);
    versal('Valor de mercado', LARG / 2, yv + 7.5, 7.4, OURO, { align: 'center', espaco: 1 });
    fonte(22, 'bold', NAVY); doc.text(t(R$(vf)), LARG / 2, yv + 17, { align: 'center' });
    fonte(9.6, 'italic', TEXTO); doc.text(doc.splitTextToSize(t(`(${porExtenso(vf)})`), UTIL - 30) as string[], LARG / 2, yv + 22.5, { align: 'center' });
    const yAss = ALT - 34;
    filete(yAss - 6, 70, LARG - 70, OURO, 0.3);
    fonte(11.5, 'bold', TINTA); doc.text(t(assinante || rotuloAvaliador), LARG / 2, yAss, { align: 'center' });
    fonte(9.4, 'normal', CINZA); doc.text(t([rotuloAvaliador, marca?.registro, marca?.empresa].filter(Boolean).join(' · ')), LARG / 2, yAss + 5, { align: 'center' });
    fonte(9.4, 'italic', CINZA); doc.text(t(`${im.cidade}/SC, ${dataExtenso()}`), LARG / 2, yAss + 10.5, { align: 'center' });

  }

  // ======================= QUADRO-RESUMO =======================
  novaPagina();
  versal('Quadro-resumo', M, y, 13, NAVY, { espaco: 0.8 }); y += 3; filete(y, M, LARG - M, OURO, 0.5); y += 8;
  const resumo: [string, string][] = [
    ['Imóvel', `${nomeTipo} – ${[im.endereco, im.complemento].filter(Boolean).join(', ')}`],
    ['Localização', `${im.bairro ? `${im.bairro}, ` : ''}${im.cidade}/SC`],
    [rotDoc, matRef],
    [di.contrato ? 'Comprador(es)' : 'Proprietário(s)', a.matricula?.proprietarios?.map((p) => p.nome).join('; ') || '-'],
    [rotArea, `${num(im.area, 2)} m²`],
    ['Solicitante', a.solicitante.nome],
    ['Finalidade', a.finalidade],
    ['Vistoria / referência', `${dataBR(a.dataVistoria)} / ${dataBR(a.dataPesquisa || a.criadoEm)}`],
    ['Metodologia', 'Método Comparativo Direto de Dados de Mercado (ABNT NBR 14653-2), com tratamento por fatores'],
    ['Amostra', `${r.amostrasUsadas} imóveis comparáveis num raio de ${a.raioKm} km`],
    ['Enquadramento', `Fundamentação grau ${r.grauFundamentacao === 'fora' ? '-' : r.grauFundamentacao} · precisão grau ${r.grauPrecisao === 'fora' ? '-' : r.grauPrecisao}`],
    ['Avaliador', `${assinante || '-'}${marca?.registro ? ` – ${marca.registro}` : ''}`],
  ];
  resumo.forEach(([k, v], i) => {
    fonte(10.4); const lin = doc.splitTextToSize(t(v), UTIL - 58) as string[];
    const h = lin.length * 4.6 + 3.6;
    if (i % 2 === 0) { doc.setFillColor(...CREME); doc.rect(M, y - 4.4, UTIL, h, 'F'); }
    versal(k, M + 3, y, 6.8, CINZA, { espaco: 0.5 });
    fonte(10.4, 'normal', TINTA); doc.text(lin, M + 56, y);
    y += h;
  });
  y += 6;
  caixaValor('Valor de mercado adotado', vf, `${R$(vf / im.area)}/m² · faixa indicada pela amostra: ${R$(r.valorMinimo)} a ${R$(r.valorMaximo)}`);
  y += 2;
  versal('Sumário', M, y, 10.5, NAVY, { espaco: 0.8 }); y += 3; filete(y, M, M + 30, OURO, 0.4); y += 6;
  const ySumario = y;
  const paginaSumario = doc.getNumberOfPages();

  // ======================= 1. SOLICITANTE =======================
  novaPagina();
  titulo('Solicitante e objetivo');
  fichas([['Solicitante', a.solicitante.nome], ['CPF / CNPJ', a.solicitante.documento || '-'], ['Telefone', a.solicitante.telefone || '-'], ['E-mail', a.solicitante.email || '-'], ['Finalidade', a.finalidade], ['Data da vistoria', dataBR(a.dataVistoria)]]);
  paragrafo(a.objetivo);
  paragrafo(a.modelo === 'ptam'
    ? 'Parecer elaborado por corretor de imóveis, nos termos da Lei nº 6.530/1978 e das Resoluções COFECI nº 957/2006 e nº 1.066/2007, observando a metodologia das normas ABNT NBR 14653-1 (procedimentos gerais) e NBR 14653-2 (imóveis urbanos).'
    : 'Laudo elaborado conforme as normas ABNT NBR 14653-1 (procedimentos gerais) e NBR 14653-2 (imóveis urbanos), sob a responsabilidade técnica do profissional identificado ao final.', 9.8, CINZA, 'italic');

  // ======================= 2. IDENTIFICAÇÃO =======================
  titulo('Identificação do imóvel');
  const prop = a.matricula?.proprietarios?.map((p) => p.nome + (p.documento ? ` (${p.documento})` : '')).join('; ');
  fichas([
    [temDoc ? di.rotuloDono : 'Proprietário(s)', prop || (di.contrato ? 'não identificado no contrato' : temDoc ? 'não identificado na matrícula' : 'não informado')],
    ...(di.contrato ? [['Vendedor(es)', a.matricula?.vendedores?.map((p) => p.nome).join('; ') || '-'], ['Contrato de compra e venda', `${a.matricula?.dataContrato ? `assinado em ${a.matricula.dataContrato}` : 'data não identificada'}`]] as [string, string][] : []),
    ['Matrícula', semMat ? 'Não possui (informado pelo solicitante)' : a.matricula?.numero ? `nº ${a.matricula.numero}${a.matricula.cnm ? ` · CNM ${a.matricula.cnm}` : ''}${di.contrato ? ' (citada no contrato; certidão não apresentada)' : ''}` : 'Não apresentada'],
    ['Cartório', a.matricula?.cartorio || '-'], ['Inscrição imobiliária', im.inscricao || a.matricula?.inscricaoImobiliaria || '-'],
    ['Endereço', [im.endereco, im.complemento].filter(Boolean).join(', ')], ['Bairro / município', `${im.bairro || '-'} · ${im.cidade}/SC`],
    ['Coordenadas', `${a.localizacao.lat.toFixed(6)}, ${a.localizacao.lon.toFixed(6)}`], certidao ? ['Certidão emitida em', a.matricula?.dataEmissao || '-'] : ['Documento apresentado', di.contrato ? 'Contrato de compra e venda' : 'Nenhum'],
  ]);
  if (a.matricula?.descricaoImovel) paragrafo(`Descrição constante ${di.contrato ? 'do contrato' : 'da matrícula'}: ${a.matricula.descricaoImovel}`, 9.8, CINZA, 'italic');

  // ======================= 3. CARACTERIZAÇÃO =======================
  titulo('Caracterização do imóvel');
  const sn = (v?: number) => (v === undefined || v === null ? '-' : String(v));
  fichas([
    ['Tipo', nomeTipo], [rotArea, `${num(im.area, 2)} m²`],
    ...(im.areaTotal ? [['Área total', `${num(im.areaTotal, 2)} m²`] as [string, string]] : []),
    ...(im.areaTerreno && im.tipo !== 'terreno' ? [['Área do terreno', `${num(im.areaTerreno, 2)} m²`] as [string, string]] : []),
    ...(im.tipo !== 'terreno' ? [['Dormitórios / suítes', `${sn(im.dormitorios)} / ${sn(im.suites)}`], ['Banheiros', sn(im.banheiros)], ['Vagas de garagem', sn(im.vagas)], ['Pavimento', sn(im.andar)], ['Idade aparente', im.idade !== undefined ? `${im.idade} ano(s)` : '-'], ['Estado de conservação', im.conservacao || '-']] as [string, string][] : []),
    ['Padrão construtivo', im.tipo === 'terreno' ? 'não se aplica' : im.padrao || '-'], ['Uso', /sala|loja|galp/.test(im.tipo) ? 'Comercial' : im.tipo === 'terreno' ? 'Terreno urbano' : 'Residencial'],
  ]);
  if (im.diferenciais?.length) paragrafo(`Diferenciais: ${im.diferenciais.join(', ')}.`);
  if (im.descricao) paragrafo(`Vistoria: ${im.descricao}`);
  paragrafo(`Localização: imóvel situado no bairro ${im.bairro || '-'}, em ${im.cidade}/SC, conferido no cadastro territorial do Município. A região conta com a infraestrutura urbana observada na vistoria.`);
  if (imgLocal) figura(imgLocal, 104, 'Figura 1 – Localização do imóvel, com o contorno do lote do cadastro municipal. Imagem de satélite: Esri World Imagery.');

  // ======================= 4. DOCUMENTAÇÃO =======================
  titulo('Situação documental');
  const onus = a.matricula?.onusAtivos?.filter(Boolean) || [];
  if (semMat) paragrafo(`Conforme informado pelo solicitante, o imóvel não possui matrícula no Registro de Imóveis. ${di.contrato ? `A identificação baseou-se no contrato de compra e venda apresentado${a.matricula?.dataContrato ? `, assinado em ${a.matricula.dataContrato}` : ''}.` : 'Não foi apresentado documento de titularidade; a identificação baseou-se nas informações do solicitante, no cadastro municipal e na vistoria.'} Sem matrícula, a titularidade e a existência de ônus não podem ser conferidas em certidão, e a falta de registro pode reduzir a liquidez e o valor de mercado do imóvel. Recomenda-se a regularização registral antes de qualquer negociação ou garantia.`);
  else if (!temDoc) paragrafo('A certidão de matrícula do imóvel não foi apresentada. A titularidade e a existência de ônus não foram conferidas em certidão atualizada; a identificação baseou-se nas informações do solicitante, no cadastro municipal e na vistoria.');
  else if (di.contrato) paragrafo(`O imóvel foi identificado por contrato de compra e venda${a.matricula?.dataContrato ? ` assinado em ${a.matricula.dataContrato}` : ''}${a.matricula?.numero ? `, que faz referência à matrícula nº ${a.matricula.numero}${a.matricula.cartorio ? ` do ${a.matricula.cartorio}` : ''}` : ''}. A certidão de matrícula não foi apresentada e o contrato não a substitui: a titularidade e a existência de ônus não foram conferidas em certidão atualizada.`);
  if (onus.length) nota(di.contrato ? 'Ônus e condições citados no contrato' : 'Ônus e gravames ativos na matrícula', onus);
  else if (certidao) paragrafo('Na certidão apresentada não constam ônus ou gravames ativos (hipoteca, alienação fiduciária, penhora, usufruto ou indisponibilidade).');
  if (a.matricula?.construcoesAverbadas?.filter(Boolean).length) paragrafo(`Construções averbadas: ${a.matricula.construcoesAverbadas.filter(Boolean).join('; ')}.`);
  if (a.matricula?.observacoes?.filter(Boolean).length) paragrafo(`Observações: ${a.matricula.observacoes.filter(Boolean).join('; ')}.`);
  paragrafo('A avaliação considera o imóvel livre e desembaraçado de ônus, com a documentação regular. Pendências documentais podem reduzir o valor ou a liquidez e devem ser conferidas na certidão atualizada.', 9.8, CINZA, 'italic');

  // ======================= 5. METODOLOGIA =======================
  titulo('Metodologia');
  paragrafo(`Adotou-se o Método Comparativo Direto de Dados de Mercado (ABNT NBR 14653-2, item 8.2.1), que identifica o valor de mercado do imóvel pela comparação com imóveis semelhantes ofertados na mesma região, num raio de até ${a.raioKm} km.`);
  paragrafo([
    `Tratamento por fatores: o valor unitário de cada dado de mercado foi ajustado às características do imóvel avaliando – fator oferta de ${num(FATOR_OFERTA, 2)} (margem de negociação das ofertas); fator área pela fórmula de Abunahman, (Adado / Aavaliando)^n, com n = 1/4 até 30% de diferença e 1/8 acima${im.tipo !== 'terreno' ? '; fator dormitórios (4% por dormitório) e fator vagas (3% por vaga), quando informados' : ''}. O conjunto de fatores de cada dado ficou contido no intervalo de 0,50 a 2,00.`,
    'Saneamento: os valores discrepantes foram retirados pelo critério de Chauvenet, um a um.',
    `Inferência: intervalo de confiança de 80% pela distribuição t de Student; valor central igual à média saneada aplicada à área do imóvel, arredondado em até 1% (NBR 14653-1), com campo de arbítrio de ±${pct(ARBITRIO, 0)}.`,
  ].join('\n'));

  // ======================= 6. PESQUISA =======================
  titulo('Pesquisa de mercado', true);
  paragrafo(`Pesquisa realizada em ${dataBR(a.dataPesquisa || a.criadoEm)} em portais imobiliários e em sites de imobiliárias da região. Foram levantados ${r.amostrasPesquisadas} dados; ${escolhidas.length} foram selecionados pela semelhança de tipo, área e localização, e ${r.amostrasUsadas} permaneceram após o tratamento.`);
  tabela(['Nº', 'Localização', 'Área m²', 'Valor ofertado', 'R$/m²', 'Dorm.', 'Vagas', 'Dist. km', 'Fonte'],
    escolhidas.map((x, i) => [String(i + 1), [x.bairro, (x as { endereco?: string }).endereco].filter(Boolean).join(' – ') || '-', num(x.areaPrivativa, 0), R$(x.preco), num((x.preco || 0) / (x.areaPrivativa || 1), 0), sn(x.dormitorios), sn(x.vagas), x.distanciaKm !== undefined ? num(x.distanciaKm, 1) : '-', x.manual ? 'avaliador' : x.portal || 'internet']),
    [0.4, 2.3, 0.8, 1.3, 0.85, 0.55, 0.55, 0.7, 1.15], { tam: 8.6, alinhar: ['c', 'l', 'r', 'r', 'r', 'c', 'c', 'r', 'l'], apagadas: escolhidas.map((x, i) => (usadasIds.has(x.id) ? -1 : i)).filter((i) => i >= 0) });
  if (imgAmostras) figura(imgAmostras, 96, 'Figura 2 – Imóvel avaliando (marcador azul) e dados de mercado utilizados (numerados). Dados sem coordenada aparecem no centro do bairro.');

  // ======================= 7. HOMOGENEIZAÇÃO =======================
  { const hTab = r.fatores.length * (8.6 * 0.4 + 2.8) + 50; if (hTab < ALT - 50) espaco(hTab); }
  titulo('Homogeneização');
  paragrafo('Valores unitários ajustados às características do imóvel avaliando. As linhas riscadas correspondem a dados descartados no tratamento.');
  tabela(['Nº', 'R$/m² ofertado', 'F. oferta', 'F. área', 'F. dorm.', 'F. vagas', 'Conjunto', 'R$/m² homog.', 'Situação'],
    r.fatores.map((f) => [String(numero.get(f.id)), num(f.vu, 0), num(f.oferta, 2), num(f.area, 3), num(f.dormitorios, 2), num(f.vagas, 2), num(f.conjunto, 3), num(f.vuHomogeneizado, 0), f.descartada || 'utilizado']),
    [0.4, 1.1, 0.7, 0.7, 0.7, 0.7, 0.8, 1.1, 1.6], { tam: 8.6, alinhar: ['c', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'l'], apagadas: r.fatores.map((f, i) => (f.descartada ? i : -1)).filter((i) => i >= 0) });

  // ======================= 8. ESTATÍSTICA =======================
  espaco(90);
  titulo('Tratamento estatístico e enquadramento');
  tabela(['Indicador', 'Resultado'], [
    ['Dados utilizados', String(r.amostrasUsadas)],
    ['Média saneada (R$/m²)', num(r.media, 2)],
    ['Desvio padrão (R$/m²)', num(r.desvio, 2)],
    ['Coeficiente de variação', pct(r.cv)],
    [`t de Student (80%, ${Math.max(0, r.amostrasUsadas - 1)} graus de liberdade)`, num(r.t, 3)],
    ['Intervalo de confiança de 80% (R$/m²)', `${num(r.icMin, 0)} a ${num(r.icMax, 0)}`],
    ['Amplitude do intervalo / média', pct(r.amplitude)],
    ['Grau de precisão (NBR 14653-2, tabela 5)', r.grauPrecisao === 'fora' ? 'não enquadrado' : `Grau ${r.grauPrecisao}`],
    ['Pontuação de fundamentação (itens 1 a 4)', `${r.pontosFundamentacao.join(' + ')} = ${r.pontosFundamentacao.reduce((s, x) => s + x, 0)}`],
    ['Grau de fundamentação (NBR 14653-2, tabela 3)', r.grauFundamentacao === 'fora' ? 'não enquadrado' : `Grau ${r.grauFundamentacao}`],
    ['Liquidez estimada', r.liquidez],
  ], [3, 1.6], { alinhar: ['l', 'r'] });
  paragrafo('Itens da fundamentação: (1) caracterização do imóvel avaliando; (2) quantidade de dados de mercado efetivamente utilizados; (3) identificação dos dados de mercado; (4) intervalo admissível de ajuste para o conjunto de fatores.', 9.4, CINZA, 'italic');

  // ======================= 9. VALOR =======================
  espaco(100);
  titulo('Conclusão de valor');
  const ajustou = !!a.valorAvaliador && Math.abs(a.valorAvaliador - r.valorMercado) / (r.valorMercado || 1) > 0.005;
  const quem = prof.id === 'corretor' ? 'o corretor avaliador' : 'o responsável técnico';
  paragrafo(`Aplicada a média saneada de ${R$(r.media)}/m² à ${rotArea.toLowerCase()} de ${num(im.area, 2)} m², a amostra indica o valor de ${R$(r.valorMercado)}. ${ajustou
    ? `Considerando a vistoria e o conhecimento do mercado local, ${quem} adota ${a.valorAvaliador! >= r.arbitrioMin && a.valorAvaliador! <= r.arbitrioMax ? `valor dentro do campo de arbítrio de ±${pct(ARBITRIO, 0)}` : 'valor fora do campo de arbítrio, pelas razões expostas'}.`
    : `${quem.charAt(0).toUpperCase()}${quem.slice(1)} adota o valor indicado.`}`);
  if (a.justificativaAvaliador?.trim()) paragrafo(`Fundamentação do avaliador: ${a.justificativaAvaliador.trim()}`, 10.4, TINTA, 'italic');
  caixaValor(`Valor de mercado em ${dataBR(a.dataPesquisa || a.criadoEm)}`, vf);
  tabela(['Referência', 'Valor'], [
    ['Valor indicado pela amostra (arredondado)', R$(r.valorMercado)],
    ['Intervalo de confiança de 80%', `${R$(r.valorMinimo)} a ${R$(r.valorMaximo)}`],
    [`Campo de arbítrio (±${pct(ARBITRIO, 0)})`, `${R$(r.arbitrioMin)} a ${R$(r.arbitrioMax)}`],
    ['Valor adotado por m²', `${R$(vf / im.area)}/m²`],
    ...(a.valorPretendido && difPret !== undefined ? [['Valor pretendido pelo proprietário', `${R$(a.valorPretendido)} (${difPret >= 0 ? '+' : ''}${pct(difPret)})`]] : []),
  ], [2.4, 2.2], { alinhar: ['l', 'r'] });

  // ======================= 10. RESSALVAS =======================
  titulo('Pressupostos, ressalvas e limitações');
  paragrafo([
    'O valor refere-se à data de referência e às condições de mercado então vigentes, podendo variar com o tempo.',
    `As informações do imóvel foram obtidas ${di.contrato ? 'do contrato de compra e venda apresentado' : certidao ? 'da certidão de matrícula' : 'das informações do solicitante'}, do cadastro municipal e da vistoria. ` + 'Não foram realizadas medições, análises estruturais nem investigação de vícios ocultos.',
    'Os dados de mercado são ofertas públicas; as áreas e os preços foram considerados conforme ofertados e ajustados pelo fator oferta.',
    ...(semMat ? ['Conforme informado pelo solicitante, o imóvel não possui matrícula no Registro de Imóveis. O valor considera o imóvel livre e desembaraçado de ônus e não inclui custos de regularização registral; a falta de matrícula pode reduzir a liquidez e restringir financiamento.']
      : !certidao ? ['A certidão de matrícula do Registro de Imóveis não foi apresentada; considera-se o imóvel livre e desembaraçado de ônus, com a documentação regular.'] : []),
    certidao ? 'Considera-se o imóvel livre e desembaraçado de ônus, com a documentação regular, e o pagamento à vista.' : 'Considera-se o pagamento à vista.',
    ...(a.observacoes?.trim() ? [`Observações: ${a.observacoes.trim()}`] : []),
  ].join('\n'));

  // ======================= 11. AVALIADOR =======================
  if (marca && (assinante || marca.registro)) {
    espaco(70);
    titulo(a.modelo === 'ptam' ? 'Identificação do avaliador' : 'Identificação do responsável técnico');
    fichas([
      ['Nome', assinante || '-'], ['CPF', marca.cpf || '-'],
      [prof.registro, (prof.id === 'corretor' && a.responsavel.tipoRegistro === 'CRECI' && a.responsavel.cnai ? `CRECI ${a.responsavel.cnai}` : marca.registro) || '-'],
      ...(prof.id === 'corretor' ? (a.responsavel.tipoRegistro === 'CRECI' ? [] : [['CNAI', a.responsavel.cnai || marca.cnai || '-'] as [string, string]]) : [[prof.id === 'arquiteto' ? 'RRT' : 'ART', a.responsavel.art || '-'] as [string, string]]),
      ['Empresa', marca.empresa || '-'], ['Endereço profissional', marca.enderecoProfissional || '-'],
      ['Telefone', marca.telefone || '-'], ['E-mail', marca.email || '-'],
    ]);
    if (marca.curriculo?.trim()) paragrafo(`Currículo resumido: ${marca.curriculo.trim()}`);
  }

  // ======================= 12. ENCERRAMENTO =======================
  espaco(95);
  titulo('Encerramento');
  paragrafo(`Nada mais havendo a acrescentar, encerra-se o presente ${a.modelo === 'ptam' ? 'parecer' : 'laudo'}, composto pelas páginas numeradas e pelos anexos, que vai datado e assinado.`);
  fonte(10.6, 'normal', TINTA); doc.text(t(`${im.cidade}/SC, ${dataExtenso()}.`), LARG - M, y + 2, { align: 'right' }); y += 14;
  const cx = a.modelo === 'ptam' ? M + (UTIL - 46) / 2 : LARG / 2;
  const yA = y;
  if (marca?.assinatura) imagemNaCaixa(doc, marca.assinatura, cx, yA, 64, 18, 'centro');
  filete(yA + 20, cx - 40, cx + 40, TINTA, 0.3);
  fonte(11.5, 'bold', TINTA); doc.text(t(assinante || ' '), cx, yA + 26, { align: 'center' });
  fonte(9.6, 'normal', CINZA); doc.text(t(rotuloAvaliador), cx, yA + 31, { align: 'center' });
  const regs = [marca?.registro, prof.id === 'corretor' && a.responsavel.cnai && a.responsavel.tipoRegistro !== 'CRECI' ? `CNAI ${a.responsavel.cnai}` : '', prof.id !== 'corretor' && a.responsavel.art ? `${prof.id === 'arquiteto' ? 'RRT' : 'ART'} ${a.responsavel.art}` : '', marca?.cpf ? `CPF ${marca.cpf}` : ''].filter(Boolean).join(' · ');
  if (regs) { fonte(9.6, 'normal', CINZA); doc.text(t(regs), cx, yA + 36, { align: 'center' }); }
  if (a.modelo === 'ptam') {
    doc.setDrawColor(...OURO_CLARO); doc.setLineWidth(0.3); (doc as any).setLineDashPattern?.([1.4, 1.2], 0); doc.rect(LARG - M - 40, yA - 2, 40, 38); (doc as any).setLineDashPattern?.([], 0);
    fonte(8.6, 'italic', CINZA); doc.text(t('Selo certificador'), LARG - M - 20, yA + 15, { align: 'center' }); doc.text(t('CNAI / CRECI'), LARG - M - 20, yA + 19.5, { align: 'center' });
  }
  y = yA + 44;

  // ======================= ANEXOS =======================
  const anexo = (s: string) => { novaPagina(); secoes.push({ n: 0, titulo: s, pagina: doc.getNumberOfPages() }); versal(s, M, y, 12.5, NAVY, { espaco: 0.5 }); y += 3; filete(y, M, LARG - M, OURO, 0.4); y += 9; };
  if (a.fotos.length) {
    anexo('Anexo I – Relatório fotográfico');
    const w = (UTIL - 8) / 2, h = 70;
    a.fotos.forEach((f, i) => {
      if (i && i % 4 === 0) novaPagina();
      const col = i % 2, lin = Math.floor((i % 4) / 2);
      const x = M + col * (w + 8), yy = y + lin * (h + 14);
      const p = doc.getImageProperties(f.url);
      const k = Math.min(w / p.width, h / p.height);
      doc.setFillColor(...CREME); doc.rect(x, yy, w, h, 'F');
      doc.addImage(f.url, 'JPEG', x + (w - p.width * k) / 2, yy + (h - p.height * k) / 2, p.width * k, p.height * k, undefined, 'FAST');
      doc.setDrawColor(...LINHA); doc.setLineWidth(0.25); doc.rect(x, yy, w, h);
      fonte(9, 'italic', CINZA); doc.text(t(`Foto ${i + 1}${f.legenda ? ` – ${f.legenda}` : ''}`), x, yy + h + 5);
    });
  }
  const comLink = escolhidas.filter((x) => x.url && /^https?:/.test(x.url));
  if (comLink.length) {
    anexo(`Anexo ${a.fotos.length ? 'II' : 'I'} – Fontes dos dados de mercado`);
    for (const x of comLink) {
      espaco(11);
      fonte(10, 'bold', TINTA); doc.text(t(`${numero.get(x.id)}. ${x.titulo || x.tipo}`.slice(0, 105)), M, y); y += 4.4;
      fonte(8.6, 'normal', NAVY);
      const lin = doc.splitTextToSize(x.url, UTIL) as string[];
      doc.textWithLink(lin[0], M, y, { url: x.url }); y += 6;
    }
  }
  const nAnexo = [a.fotos.length, comLink.length].filter(Boolean).length;
  const rotCarteira = `Anexo ${['I', 'II', 'III'][nAnexo]} – Carteira profissional do avaliador`;
  if (marca?.carteira && !marca.carteira.startsWith('data:application/pdf')) {
    anexo(rotCarteira);
    try {
      const p = doc.getImageProperties(marca.carteira);
      const k = Math.min(UTIL / p.width, (ALT - y - 34) / p.height);
      doc.addImage(marca.carteira, p.fileType || 'JPEG', M + (UTIL - p.width * k) / 2, y, p.width * k, p.height * k, undefined, 'FAST');
    } catch { paragrafo('Não foi possível incluir a imagem da carteira.'); }
  }

  // sumário (preenchido no fim, com as páginas reais)
  doc.setPage(paginaSumario);
  const temCarteiraPDF = !!marca?.carteira?.startsWith('data:application/pdf');
  const itensSum = [...secoes, ...(temCarteiraPDF ? [{ n: 0, titulo: rotCarteira, pagina: doc.getNumberOfPages() + 1 }] : [])];
  const meio = Math.ceil(itensSum.length / 2), colW = UTIL / 2 - 5;
  itensSum.forEach((sc, i) => {
    const col = i < meio ? 0 : 1, lin = col ? i - meio : i;
    const x = M + col * (colW + 10), yy = ySumario + lin * 6;
    if (yy > ALT - 24) return;
    fonte(10, sc.n ? 'normal' : 'italic', TINTA);
    let rot = t(sc.n ? `${sc.n}. ${sc.titulo}` : sc.titulo);
    while (doc.getTextWidth(rot) > colW - 10 && rot.length > 10) rot = `${rot.slice(0, -2)}…`;
    doc.text(rot, x, yy);
    const wr = doc.getTextWidth(rot);
    fonte(10, 'normal', CINZA); doc.text(String(sc.pagina), x + colW, yy, { align: 'right' });
    doc.setDrawColor(200, 196, 186); doc.setLineWidth(0.15); (doc as any).setLineDashPattern?.([0.3, 1], 0); doc.line(x + wr + 1.5, yy - 0.5, x + colW - 6, yy - 0.5); (doc as any).setLineDashPattern?.([], 0);
  });

  // rodapé (da 2ª página em diante)
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    filete(ALT - 15, M, LARG - M, LINHA, 0.25);
    fonte(8.6, 'normal', CINZA);
    doc.text(t([assinante, marca?.registro].filter(Boolean).join(' · ') || NOME_MODELO[a.modelo]), M, ALT - 10);
    doc.text(t(`Página ${i} de ${n}${temCarteiraPDF ? ' + anexo' : ''}`), LARG - M, ALT - 10, { align: 'right' });
  }
  return doc;
}

/** PDF final: o parecer e, se a carteira do avaliador for PDF, as páginas dela no fim. */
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
