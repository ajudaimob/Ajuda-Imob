import { haversineKm } from './geometria.js';
import type { AnuncioMercado, LonLat, PesquisaMercado } from './tipos.js';

/** Centróides aproximados de bairros (fallback quando o anúncio não traz coordenadas). */
export const CENTROIDES_BAIRROS: Record<string, LonLat> = {
  'INGLESES': { lon: -48.397, lat: -27.436 }, 'INGLESES DO RIO VERMELHO': { lon: -48.397, lat: -27.436 },
  'SANTINHO': { lon: -48.381, lat: -27.462 }, 'CACHOEIRA DO BOM JESUS': { lon: -48.432, lat: -27.427 },
  'PONTA DAS CANAS': { lon: -48.431, lat: -27.396 }, 'LAGOINHA': { lon: -48.418, lat: -27.389 },
  'CANASVIEIRAS': { lon: -48.463, lat: -27.431 }, 'JURERÊ': { lon: -48.495, lat: -27.438 }, 'JURERE': { lon: -48.495, lat: -27.438 },
  'VARGEM GRANDE': { lon: -48.449, lat: -27.452 }, 'VARGEM PEQUENA': { lon: -48.457, lat: -27.474 }, 'VARGEM DO BOM JESUS': { lon: -48.437, lat: -27.441 },
  'RIO VERMELHO': { lon: -48.418, lat: -27.495 }, 'SÃO JOÃO DO RIO VERMELHO': { lon: -48.418, lat: -27.495 }, 'MOÇAMBIQUE': { lon: -48.405, lat: -27.52 },
  'RATONES': { lon: -48.49, lat: -27.477 }, 'DANIELA': { lon: -48.53, lat: -27.45 }, 'SANTO ANTÔNIO DE LISBOA': { lon: -48.52, lat: -27.507 },
  'CACUPÉ': { lon: -48.523, lat: -27.538 }, 'SACO GRANDE': { lon: -48.505, lat: -27.553 }, 'JOÃO PAULO': { lon: -48.513, lat: -27.565 },
  'BARRA DA LAGOA': { lon: -48.425, lat: -27.575 }, 'LAGOA DA CONCEIÇÃO': { lon: -48.468, lat: -27.602 }, 'ITACORUBI': { lon: -48.498, lat: -27.583 },
  'TRINDADE': { lon: -48.52, lat: -27.592 }, 'CENTRO': { lon: -48.548, lat: -27.595 }, 'AGRONÔMICA': { lon: -48.535, lat: -27.578 },
  'CÓRREGO GRANDE': { lon: -48.505, lat: -27.598 }, 'SANTA MÔNICA': { lon: -48.508, lat: -27.59 }, 'PANTANAL': { lon: -48.52, lat: -27.605 },
  'SACO DOS LIMÕES': { lon: -48.535, lat: -27.61 }, 'COSTEIRA DO PIRAJUBAÉ': { lon: -48.528, lat: -27.632 }, 'CARIANOS': { lon: -48.545, lat: -27.664 },
  'CAMPECHE': { lon: -48.48, lat: -27.68 }, 'RIO TAVARES': { lon: -48.485, lat: -27.643 }, 'ARMAÇÃO': { lon: -48.507, lat: -27.75 },
  'PÂNTANO DO SUL': { lon: -48.51, lat: -27.78 }, 'RIBEIRÃO DA ILHA': { lon: -48.56, lat: -27.72 }, 'TAPERA': { lon: -48.565, lat: -27.69 },
  'ESTREITO': { lon: -48.575, lat: -27.592 }, 'COQUEIROS': { lon: -48.578, lat: -27.61 }, 'CAPOEIRAS': { lon: -48.59, lat: -27.598 },
  'ABRAÃO': { lon: -48.585, lat: -27.61 }, 'ITAGUAÇU': { lon: -48.583, lat: -27.62 }, 'JARDIM ATLÂNTICO': { lon: -48.593, lat: -27.583 },
  'BALNEÁRIO': { lon: -48.585, lat: -27.585 }, 'CANTO': { lon: -48.565, lat: -27.59 }, 'MONTE CRISTO': { lon: -48.598, lat: -27.592 },
};

export function localizarBairro(nome?: string): LonLat | undefined {
  if (!nome) return undefined;
  const n = nome.toUpperCase().trim();
  if (CENTROIDES_BAIRROS[n]) return CENTROIDES_BAIRROS[n];
  const k = Object.keys(CENTROIDES_BAIRROS).find((b) => n.includes(b) || b.includes(n));
  return k ? CENTROIDES_BAIRROS[k] : undefined;
}

export function mediana(v: number[]): number | undefined {
  const s = v.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (!s.length) return undefined;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Normaliza, calcula R$/m², distância e filtra pelo raio. Remove outliers extremos (fora de 0,4×–2,5× a mediana do tipo). */
export function consolidarPesquisa(origem: LonLat, anuncios: AnuncioMercado[], raioKm = 10): PesquisaMercado {
  const vistos = new Set<string>();
  const lista: AnuncioMercado[] = [];
  for (const a of anuncios) {
    const chave = `${a.url}|${a.preco}|${a.areaPrivativa}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const precoM2 = a.precoM2 ?? (a.preco && a.areaPrivativa ? a.preco / a.areaPrivativa : undefined);
    const pos = a.lat && a.lon ? { lat: a.lat, lon: a.lon } : localizarBairro(a.bairro);
    const distanciaKm = a.distanciaKm ?? (pos ? haversineKm(origem, pos) : undefined);
    if (distanciaKm !== undefined && distanciaKm > raioKm) continue;
    if (!precoM2 || precoM2 < 500) continue;
    lista.push({ ...a, precoM2: Math.round(precoM2), distanciaKm: distanciaKm !== undefined ? Math.round(distanciaKm * 10) / 10 : undefined });
  }
  const porTipo = (t: string) => lista.filter((a) => a.tipo.toLowerCase().includes(t));
  const obs: string[] = [];
  const limpar = (t: string) => {
    const g = porTipo(t);
    const m = mediana(g.map((a) => a.precoM2!));
    if (!m) return undefined;
    const fora = g.filter((a) => a.precoM2! < m * 0.4 || a.precoM2! > m * 2.5);
    if (fora.length) obs.push(`${fora.length} anúncio(s) de ${t} descartado(s) como fora da curva.`);
    return mediana(g.filter((a) => !fora.includes(a)).map((a) => a.precoM2!));
  };
  return {
    dataPesquisa: new Date().toISOString().slice(0, 10),
    raioKm,
    anuncios: lista.sort((a, b) => (a.distanciaKm ?? 99) - (b.distanciaKm ?? 99)),
    medianaM2Apartamento: limpar('apartamento'),
    medianaM2Casa: limpar('casa'),
    medianaM2Comercial: limpar('sala') ?? limpar('loja'),
    medianaM2Terreno: limpar('terreno'),
    medianaM2Galpao: limpar('galp'),
    observacoes: obs,
  };
}
