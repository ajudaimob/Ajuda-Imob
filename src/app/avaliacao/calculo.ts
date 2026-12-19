// Cálculo da avaliação pelo método comparativo direto de dados de mercado (NBR 14653-2),
// com tratamento por fatores, saneamento pelo critério de Chauvenet e intervalo de confiança de 80%.
import type { Amostra, Avaliacao, FatoresAmostra, ResultadoAvaliacao, TipoImovel } from './tipos.js';

export const FATOR_OFERTA = 0.9;          // anúncios: 10% de margem de negociação
export const ARBITRIO = 0.15;             // campo de arbítrio de ±15% (NBR 14653-2)
export const MIN_AMOSTRAS = 3;

/** Tipo de anúncio aceito como comparável para cada tipo de imóvel. */
export function mesmoTipo(tipoImovel: TipoImovel, tipoAnuncio: string): boolean {
  const a = (tipoAnuncio || '').toLowerCase();
  switch (tipoImovel) {
    case 'apartamento': return /apart|studio|kitnet|flat|loft/.test(a) && !/cobertura/.test(a);
    case 'cobertura': return /cobertura|apart/.test(a);
    case 'casa': return /casa|sobrado|geminad/.test(a);
    case 'sala comercial': return /sala|conjunto|escrit/.test(a);
    case 'loja': return /loja|ponto|comercial/.test(a) && !/sala/.test(a);
    case 'terreno': return /terreno|lote/.test(a);
    case 'galpão': return /galp|dep[óo]sito|barrac/.test(a);
  }
}

const T80: Record<number, number> = { 1: 3.078, 2: 1.886, 3: 1.638, 4: 1.533, 5: 1.476, 6: 1.44, 7: 1.415, 8: 1.397, 9: 1.383, 10: 1.372, 11: 1.363, 12: 1.356, 13: 1.35, 14: 1.345, 15: 1.341, 16: 1.337, 17: 1.333, 18: 1.33, 19: 1.328, 20: 1.325, 21: 1.323, 22: 1.321, 23: 1.319, 24: 1.318, 25: 1.316, 26: 1.315, 27: 1.314, 28: 1.313, 29: 1.311, 30: 1.31 };
/** t de Student unicaudal 0,90 (intervalo bilateral de 80%). */
export const tStudent80 = (gl: number) => (gl <= 0 ? 3.078 : T80[Math.min(gl, 30)] ?? (gl > 30 ? 1.282 + 0.9 / gl : 1.31));

const CHAUVENET: [number, number][] = [[3, 1.38], [4, 1.54], [5, 1.65], [6, 1.73], [7, 1.8], [8, 1.86], [9, 1.92], [10, 1.96], [12, 2.03], [14, 2.1], [16, 2.15], [18, 2.2], [20, 2.24], [25, 2.33], [30, 2.39], [40, 2.5], [50, 2.58]];
export function limiteChauvenet(n: number): number {
  let r = CHAUVENET[0][1];
  for (const [k, v] of CHAUVENET) if (n >= k) r = v;
  return r;
}

export const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
export const desvioPadrao = (v: number[]) => { if (v.length < 2) return 0; const m = media(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)); };

/** Arredondamento da NBR 14653-1: até 1% do valor calculado. */
export function arredondar(v: number): number {
  const passo = v >= 2_000_000 ? 10_000 : v >= 500_000 ? 5_000 : v >= 100_000 ? 1_000 : 500;
  const r = Math.round(v / passo) * passo;
  return Math.abs(r - v) / v <= 0.01 ? r : Math.round(v / 100) * 100;
}

/** Fator de área (Abunahman): (Aamostra / Aavaliando)^n, n = 1/4 até 30% de diferença e 1/8 acima. */
export function fatorArea(aAmostra: number, aAvaliando: number): number {
  const r = aAmostra / aAvaliando;
  return Math.pow(r, Math.abs(r - 1) <= 0.3 ? 0.25 : 0.125);
}

function usaQuartos(t: TipoImovel) { return t === 'apartamento' || t === 'casa' || t === 'cobertura'; }

/** Escolhe os comparáveis: mesmo tipo, dentro do raio e com área parecida (0,5× a 2× da área avaliada). */
export function selecionarAmostras(a: Avaliacao): Amostra[] {
  const area = a.imovel.area;
  const base = a.amostras.filter((x) => !x.excluida && (x.manual || mesmoTipo(a.imovel.tipo, x.tipo)) && (x.areaPrivativa ?? 0) > 0 && (x.preco ?? 0) > 0 && (x.distanciaKm === undefined || x.distanciaKm <= a.raioKm));
  let faixa = base.filter((x) => x.manual || (x.areaPrivativa! >= area * 0.5 && x.areaPrivativa! <= area * 2));
  if (faixa.length < 6) faixa = base.filter((x) => x.manual || (x.areaPrivativa! >= area / 3 && x.areaPrivativa! <= area * 3));
  // os mais parecidos primeiro: área, quartos e distância
  const nota = (x: Amostra) => Math.abs(Math.log(x.areaPrivativa! / area)) * 2
    + (usaQuartos(a.imovel.tipo) && x.dormitorios && a.imovel.dormitorios ? Math.abs(x.dormitorios - a.imovel.dormitorios) * 0.3 : 0)
    + (x.distanciaKm ?? 5) / 10 - (x.manual ? 10 : 0);
  return [...faixa].sort((p, q) => nota(p) - nota(q)).slice(0, 25);
}

export function calcularAvaliacao(a: Avaliacao): ResultadoAvaliacao {
  const avisos: string[] = [];
  const im = a.imovel;
  const pesquisadas = a.amostras.filter((x) => !x.excluida).length;
  const escolhidas = selecionarAmostras(a);
  const fatores: FatoresAmostra[] = escolhidas.map((x) => {
    const vu = x.preco! / x.areaPrivativa!;
    const fa = fatorArea(x.areaPrivativa!, im.area);
    const fd = usaQuartos(im.tipo) && x.dormitorios && im.dormitorios ? Math.min(1.15, Math.max(0.85, 1 + 0.04 * (im.dormitorios - x.dormitorios))) : 1;
    const fv = im.tipo !== 'terreno' && x.vagas !== undefined && x.vagas !== null && im.vagas !== undefined ? Math.min(1.12, Math.max(0.88, 1 + 0.03 * (im.vagas - x.vagas))) : 1;
    const conjunto = fa * fd * fv;
    return { id: x.id, vu, oferta: x.manual && x.titulo?.toLowerCase().includes('vendid') ? 1 : FATOR_OFERTA, area: fa, dormitorios: fd, vagas: fv, conjunto, vuHomogeneizado: vu * FATOR_OFERTA * conjunto };
  });
  // NBR 14653-2: o conjunto de fatores deve ficar entre 0,50 e 2,00 (grau II); fora disso a amostra sai
  for (const f of fatores) if (f.conjunto < 0.5 || f.conjunto > 2) f.descartada = 'fora do intervalo de ajuste';
  // saneamento pelo critério de Chauvenet, um dado por vez
  for (;;) {
    const ok = fatores.filter((f) => !f.descartada);
    if (ok.length <= MIN_AMOSTRAS) break;
    const v = ok.map((f) => f.vuHomogeneizado), m = media(v), s = desvioPadrao(v);
    if (!s) break;
    const pior = ok.reduce((p, f) => (Math.abs(f.vuHomogeneizado - m) > Math.abs(p.vuHomogeneizado - m) ? f : p));
    if (Math.abs(pior.vuHomogeneizado - m) / s > limiteChauvenet(ok.length)) pior.descartada = 'saneamento (Chauvenet)'; else break;
  }
  const ok = fatores.filter((f) => !f.descartada);
  const n = ok.length;
  if (n < MIN_AMOSTRAS) avisos.push(`Só ${n} comparável(is) válido(s): a NBR 14653-2 pede no mínimo 3 (grau I), 5 (grau II) ou 12 (grau III). Inclua anúncios à mão ou amplie a pesquisa.`);
  const v = ok.map((f) => f.vuHomogeneizado);
  const m = n ? media(v) : 0, s = desvioPadrao(v), cv = m ? s / m : 0;
  const t = tStudent80(n - 1);
  const meia = n > 1 ? (t * s) / Math.sqrt(n) : m * 0.25;
  const icMin = m - meia, icMax = m + meia, amplitude = m ? (2 * meia) / m : 1;
  const grauPrecisao = amplitude <= 0.3 ? 'III' : amplitude <= 0.4 ? 'II' : amplitude <= 0.5 ? 'I' : 'fora';
  // grau de fundamentação – tratamento por fatores (NBR 14653-2, tabela 3), itens 1 a 4
  const caracterizacaoCompleta = !!(im.area && im.conservacao && im.padrao && (im.tipo === 'terreno' || im.idade !== undefined) && a.fotos.length);
  const i1 = caracterizacaoCompleta ? 3 : im.area && (im.conservacao || im.padrao) ? 2 : 1;
  const i2 = n >= 12 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
  const i3 = ok.every((f) => { const x = escolhidas.find((e) => e.id === f.id)!; return !!x.url && !!x.bairro; }) ? 2 : 1;
  const maxDesvio = ok.reduce((d, f) => Math.max(d, f.conjunto, 1 / f.conjunto), 1);
  const i4 = maxDesvio <= 1.25 ? 3 : maxDesvio <= 2 ? 2 : 1;
  const pontos = [i1, i2, i3, i4], soma = pontos.reduce((x, y) => x + y, 0);
  const grauFundamentacao = soma >= 10 && i2 === 3 && i4 === 3 && Math.min(...pontos) >= 2 ? 'III'
    : soma >= 6 && i2 >= 2 && i4 >= 2 && Math.min(...pontos) >= 1 ? 'II'
    : soma >= 4 && Math.min(...pontos) >= 1 ? 'I' : 'fora';
  if (grauFundamentacao === 'fora') avisos.push('A amostra ainda não atinge o grau I de fundamentação. O valor serve como estimativa até completar a pesquisa.');
  const valorCalculado = m * im.area;
  const valorMercado = valorCalculado ? arredondar(valorCalculado) : 0;
  const liquidez = cv <= 0.15 && n >= 8 ? 'alta' : cv <= 0.25 ? 'média' : 'baixa';
  const descartes = fatores.filter((f) => f.descartada).length;
  if (descartes) avisos.push(`${descartes} anúncio(s) descartado(s) no tratamento (fora do intervalo de ajuste ou pelo critério de Chauvenet).`);
  return {
    amostrasUsadas: n, amostrasPesquisadas: pesquisadas, fatores, media: m, desvio: s, cv, t, icMin, icMax, amplitude,
    grauPrecisao, pontosFundamentacao: pontos, grauFundamentacao, valorCalculado, valorMercado,
    valorMinimo: arredondar(Math.max(0, icMin) * im.area || 1), valorMaximo: arredondar(icMax * im.area || 1),
    arbitrioMin: arredondar(valorMercado * (1 - ARBITRIO) || 1), arbitrioMax: arredondar(valorMercado * (1 + ARBITRIO) || 1),
    liquidez, diferencaPretendido: a.valorPretendido && valorMercado ? (a.valorPretendido - valorMercado) / valorMercado : undefined,
    avisos,
  };
}
