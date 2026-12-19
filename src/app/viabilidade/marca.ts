// Marca e assinatura de cada usuário: logomarca e assinatura que saem nos PDFs (estudo e orçamento).
import type { jsPDF } from 'jspdf';
import { supabase } from '../../lib/supabase.js';

export interface MarcaUsuario {
  nome?: string;        // como assina (ex.: "Ana Souza")
  registro?: string;    // CRECI, CAU ou CREA
  cnai?: string;        // Cadastro Nacional de Avaliadores Imobiliários (PTAM)
  cpf?: string;
  aparencia?: { modelo: 'classico' | 'moderno' | 'executivo'; paleta: 'marinho' | 'verde' | 'grafite' };   // preferida para os PDFs de avaliação
  profissao?: 'corretor' | 'engenheiro' | 'arquiteto';
  enderecoProfissional?: string;
  curriculo?: string;   // currículo resumido (Resolução COFECI 1.066/2007, art. 5º, VI)
  carteira?: string;    // carteira profissional (CRECI, CNAI, CREA ou CAU): data URL (PDF ou imagem), anexada às avaliações
  empresa?: string;     // imobiliária / construtora / escritório
  telefone?: string;
  email?: string;
  logo?: string;        // data URL PNG
  assinatura?: string;  // data URL PNG (desenhada ou enviada)
}

export const temMarca = (m?: MarcaUsuario | null): m is MarcaUsuario => !!m && !!(m.logo || m.assinatura || m.nome);

export async function minhaMarca(): Promise<MarcaUsuario | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase.from('marcas_usuario').select('dados').eq('user_id', u.user.id).maybeSingle();
  if (error) return null; // banco ainda sem a tabela: segue sem marca
  return (data?.dados as MarcaUsuario) || null;
}

export async function salvarMinhaMarca(m: MarcaUsuario) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Faça login.');
  const { error } = await supabase.from('marcas_usuario').upsert({ user_id: u.user.id, dados: m, atualizado_em: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/** Marca que vai no PDF: a copiada no estudo; se o estudo é meu e ainda não tem, a minha atual. */
export async function marcaParaPDF(e: { marca?: MarcaUsuario; somenteLeitura?: boolean }): Promise<MarcaUsuario | null> {
  if (temMarca(e.marca)) return e.marca;
  if (e.somenteLeitura) return null;
  try { const m = await minhaMarca(); return temMarca(m) ? m : null; } catch { return null; }
}

/** Lê uma imagem enviada, reduz e corta as bordas vazias/brancas. Devolve PNG em data URL. */
export async function prepararImagem(arquivo: File | Blob, maxL = 900, maxA = 360, limparFundoBranco = false): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Imagem inválida.')); i.src = url; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
    return recortar(c, maxL, maxA, limparFundoBranco);
  } finally { URL.revokeObjectURL(url); }
}

/** Corta as margens vazias de um canvas e reduz para caber em maxL × maxA. */
export function recortar(c: HTMLCanvasElement, maxL: number, maxA: number, limparFundoBranco = false): string {
  const g = c.getContext('2d')!;
  const d = g.getImageData(0, 0, c.width, c.height);
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const k = (y * c.width + x) * 4, a = d.data[k + 3];
    const branco = d.data[k] > 235 && d.data[k + 1] > 235 && d.data[k + 2] > 235;
    if (limparFundoBranco && branco) { d.data[k + 3] = 0; continue; }
    if (a > 12 && !(branco && limparFundoBranco)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (limparFundoBranco) g.putImageData(d, 0, 0);
  if (x1 < 0) throw new Error('A imagem está vazia.');
  const w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.min(1, maxL / w, maxA / h);
  const o = document.createElement('canvas'); o.width = Math.round(w * f); o.height = Math.round(h * f);
  const og = o.getContext('2d')!; og.imageSmoothingQuality = 'high'; og.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}

/** Desenha uma imagem mantendo a proporção dentro de uma caixa; devolve a largura usada. */
export function imagemNaCaixa(doc: jsPDF, url: string, x: number, y: number, wMax: number, hMax: number, alinhar: 'esquerda' | 'direita' | 'centro' = 'esquerda'): number {
  try {
    const p = doc.getImageProperties(url);
    const f = Math.min(wMax / p.width, hMax / p.height), w = p.width * f, h = p.height * f;
    const xx = alinhar === 'direita' ? x - w : alinhar === 'centro' ? x - w / 2 : x;
    doc.addImage(url, 'PNG', xx, y + (hMax - h) / 2, w, h, undefined, 'FAST');
    return w;
  } catch { return 0; }
}

/** Linhas de contato da marca: "CRECI 12345 · Imobiliária X" e "(48) 9... · email". */
export function linhasMarca(m: MarcaUsuario): string[] {
  return [[m.registro, m.empresa].filter(Boolean).join(' · '), [m.telefone, m.email].filter(Boolean).join(' · ')].filter(Boolean);
}

type Fonte = (tam: number, peso?: 'normal' | 'bold', cor?: [number, number, number]) => void;

/** Capa: logomarca do usuário num cartão branco no canto superior direito; devolve o y logo abaixo (ou 0 sem logo). */
export function logoNaCapa(doc: jsPDF, m: MarcaUsuario | null, larg: number, margem: number): number {
  if (!m?.logo) return 0;
  const w = 50, h = 20, x = larg - margem - w, y = 6;
  doc.setFillColor(255, 255, 255); doc.roundedRect(x, y, w, h, 2, 2, 'F');
  imagemNaCaixa(doc, m.logo, x + w / 2, y + 2.5, w - 6, h - 5, 'centro');
  return y + h + 6;
}

/** Cabeçalho das páginas internas: logomarca pequena à direita; devolve a largura ocupada (para afastar o texto). */
export function logoNoCabecalho(doc: jsPDF, m: MarcaUsuario | null, larg: number, margem: number): number {
  if (!m?.logo) return 0;
  const w = imagemNaCaixa(doc, m.logo, larg - margem, 5.2, 26, 7.2, 'direita');
  return w ? w + 4 : 0;
}

/** Linha "Preparado por" na faixa escura da capa. */
export function preparadoPorNaCapa(doc: jsPDF, m: MarcaUsuario | null, x: number, y: number, larg: number, fonte: Fonte, t: (s: unknown) => string) {
  if (!m?.nome) return;
  fonte(7, 'bold', [150, 158, 180]); doc.text('PREPARADO POR', x, y);
  fonte(10, 'bold', [255, 255, 255]); doc.text(t(m.nome), x, y + 5.2);
  const resto = linhasMarca(m).join('  ·  ');
  if (resto) { fonte(8.5, 'normal', [200, 205, 220]); doc.text(doc.splitTextToSize(t(resto), larg) as string[], x, y + 10); }
}

/** Bloco de assinatura (imagem sobre a linha, nome e contatos). Devolve a altura usada. */
export function blocoAssinatura(doc: jsPDF, m: MarcaUsuario, cx: number, y: number, fonte: Fonte, t: (s: unknown) => string, rotulo = 'Estudo preparado por'): number {
  const cinza: [number, number, number] = [110, 116, 130];
  fonte(7.5, 'bold', cinza); doc.text(t(rotulo.toUpperCase()), cx, y, { align: 'center' });
  let yy = y + 3;
  if (m.assinatura) imagemNaCaixa(doc, m.assinatura, cx, yy, 62, 16, 'centro');
  yy += 17;
  doc.setDrawColor(30, 34, 44); doc.setLineWidth(0.3); doc.line(cx - 38, yy, cx + 38, yy);
  if (m.nome) { fonte(9.5, 'bold', [20, 22, 30]); doc.text(t(m.nome), cx, yy + 5, { align: 'center' }); }
  let yl = yy + 10;
  for (const l of linhasMarca(m)) { fonte(8, 'normal', cinza); doc.text(t(l), cx, yl, { align: 'center' }); yl += 4.4; }
  return yl - y;
}
