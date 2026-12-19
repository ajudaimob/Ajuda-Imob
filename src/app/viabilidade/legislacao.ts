// Regras do Plano Diretor de Florianópolis usadas pelo motor de viabilidade.
// Base: LC 482/2014 com a revisão da LC 739/2023, LC 755/2023 (outorga),
// Decreto 25.643/2023 (Anexo Único – pavimentos adicionais) e Decreto 25.644/2023 (ADI).
// Os valores abaixo são parâmetros de cálculo; a consulta de viabilidade e o projeto aprovado prevalecem.

import type { Adequacao, PremissasEstudo } from './tipos.js';

export const REFERENCIAS_LEGAIS = [
  'LC 482/2014 (Plano Diretor), revisada pela LC 739/2023',
  'LC 755/2023 e LC 782/2025 (Outorga Onerosa do Direito de Construir)',
  'Decreto 25.643/2023 – Anexo Único: pavimentos adicionais por incentivos',
  'Decreto 25.644/2023 – incentivos em Áreas de Desenvolvimento Incentivado (Arts. 295-O a 295-Q)',
  'Decreto 25.888/2023 – Planta Genérica Urbanística de Valores (PGUrb)',
  'Decreto 27.238/2024 – contrapartida não pecuniária da outorga (desconto de 20%)',
  'LC 786/2026 – Código de Obras e Edificações de Florianópolis',
  'Lei Federal 12.651/2012 (Código Florestal) e Lei 11.428/2006 (Mata Atlântica)',
];

/** Família do zoneamento a partir do nome (ex.: "ARM-3.5" → "ARM"). */
export function familiaZona(nome: string): string {
  return (nome || '').toUpperCase().split(/[-\s]/)[0];
}

/** Anexo Único do Decreto 25.643/2023: pavimentos adicionais [fora de ADI, ADI-I, ADI-II]. */
export function pavimentosAdicionaisMaximos(zona: string, pavBase: number): [number, number, number] {
  const f = familiaZona(zona);
  const faixa = pavBase <= 4 ? 0 : pavBase <= 6 ? 1 : pavBase <= 8 ? 2 : pavBase <= 10 ? 3 : pavBase <= 12 ? 4 : 5;
  const geral: [number, number, number][] = [[1, 3, 3], [1, 3, 3], [2, 4, 4], [2, 4, 5], [3, 5, 6], [3, 5, 7]];
  const arp: [number, number, number][] = [[1, 2, 3], [1, 3, 3], [2, 4, 4], [2, 4, 5], [3, 5, 6], [3, 5, 7]];
  if (['AMC', 'AMS', 'ARM', 'ATR', 'ATL'].includes(f)) return geral[faixa];
  if (f === 'ARP') return arp[faixa];
  if (f === 'ZEIS') return pavBase <= 4 ? [1, 3, 3] : [0, 0, 0];
  return [0, 0, 0]; // UC, APP, APL, AUE, ARR, ARC e áreas não urbanas
}

/** Zonas em que o incentivo de Uso Misto é aplicável (Portaria Conjunta SMDU/SMPU/IPUF 01/2021 e Art. 295-D). */
export const ZONAS_USO_MISTO = ['ARM', 'ATR', 'AMC', 'AMS', 'ATL', 'ARP', 'ZEIS'];

/** Subsolo depende de estudo aprovado pela Floram (IN-FLORAM 04/2022) nestas localidades. */
export const LOCAIS_SUBSOLO_CONDICIONADO = ['SANTA MÔNICA', 'SANTA MONICA', 'CAMPECHE', 'INGLESES', 'SÃO JOÃO DO RIO VERMELHO', 'SAO JOAO DO RIO VERMELHO', 'RIO VERMELHO', 'ARMAÇÃO', 'ARMACAO', 'PÂNTANO DO SUL', 'PANTANO DO SUL'];

/** Afastamento lateral e de fundos (Arts. 74 e 75, redação da LC 739/2023), para a altura de fachada h. */
export function afastamentoLateral(h: number): number {
  if (h <= 9.5) return 1.5;
  return Math.max(3, h / 7);
}

/** Taxa de ocupação base por pavimento conforme observação (B) do Anexo F01. */
export function taxaOcupacaoPavimento(toZona: number, numeroPavimentos: number, pavimento: number): number {
  if (numeroPavimentos < 6 || pavimento <= 2) return toZona;
  return Math.max(0, (40 - numeroPavimentos) / 100);
}

/** Embasamento com TO diferenciada de 80% (Art. 71), com dispensa de afastamentos laterais e de fundos. */
export function permiteEmbasamento80(zona: string, numeroPavimentos: number): boolean {
  const f = familiaZona(zona);
  if (['AMC', 'AMS'].includes(f)) return numeroPavimentos >= 3;
  if (['ARM', 'ATR'].includes(f)) return numeroPavimentos >= 6;
  if (f === 'ARP') return numeroPavimentos >= 8;
  return false;
}

/** Adequação simplificada de usos por família de zona (referência ao Anexo F02 – sempre confirmar). */
export function adequacaoUso(zona: string, uso: 'unifamiliar' | 'multifamiliar' | 'comercial' | 'galpao' | 'parcelamento'): Adequacao {
  const f = familiaZona(zona);
  const t: Record<string, Partial<Record<typeof uso, Adequacao>>> = {
    ARP: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'condicionado', galpao: 'inadequado', parcelamento: 'adequado' },
    ARM: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'adequado', galpao: 'condicionado', parcelamento: 'adequado' },
    ATR: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'adequado', galpao: 'condicionado', parcelamento: 'adequado' },
    AMC: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'adequado', galpao: 'condicionado', parcelamento: 'adequado' },
    AMS: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'adequado', galpao: 'adequado', parcelamento: 'adequado' },
    ACI: { unifamiliar: 'inadequado', multifamiliar: 'inadequado', comercial: 'adequado', galpao: 'adequado', parcelamento: 'condicionado' },
    ATL: { unifamiliar: 'condicionado', multifamiliar: 'condicionado', comercial: 'adequado', galpao: 'inadequado', parcelamento: 'verificar' },
    ZEIS: { unifamiliar: 'adequado', multifamiliar: 'adequado', comercial: 'condicionado', galpao: 'inadequado', parcelamento: 'condicionado' },
    APL: { unifamiliar: 'condicionado', multifamiliar: 'inadequado', comercial: 'inadequado', galpao: 'inadequado', parcelamento: 'inadequado' },
    APP: { unifamiliar: 'inadequado', multifamiliar: 'inadequado', comercial: 'inadequado', galpao: 'inadequado', parcelamento: 'inadequado' },
    AVL: { unifamiliar: 'inadequado', multifamiliar: 'inadequado', comercial: 'inadequado', galpao: 'inadequado', parcelamento: 'inadequado' },
    UC: { unifamiliar: 'inadequado', multifamiliar: 'inadequado', comercial: 'inadequado', galpao: 'inadequado', parcelamento: 'inadequado' },
  };
  return t[f]?.[uso] ?? 'verificar';
}

/** Premissas padrão (editáveis no módulo profissional). */
export const PREMISSAS_PADRAO: PremissasEstudo = {
  peDireito: 3.0,
  peDireitoTerreo: 4.0,
  eficienciaPrivativa: 0.8,
  areaUnidade: 65,
  vagasPorUnidade: 1,
  areaPorVaga: 25,
  cub: 3121.62,                // CUB/SC médio – julho/2026 (Sinduscon-SC). Atualizar mensalmente.
  fatorPadrao: 1.0,
  custosIndiretos: 0.12,
  impostosComercializacao: 0.10,
  precoM2Venda: 10000,
  precoM2Comercial: 11000,
  precoM2Galpao: 4500,
  precoM2Lote: 1200,
  permutaPercentual: 0.2,
  ieOutorga: 1.0,
  descontoOutorgaNaoPecuniaria: false,
  usarSustentabilidade: 0,
  usarArtePublica: false,
  permitirSubsolo: false,
  margemAlvo: 0.15,
};

/** Outorga Onerosa – LC 755/2023, Art. 4º: CP = PGUrb × FM × IE. */
export function calcularOutorga(areaComputavel: number, areaTerreno: number, caBasico: number, pgUrb: number, ie: number, naoPecuniaria: boolean) {
  const areaExcedente = Math.max(0, areaComputavel - areaTerreno * caBasico);
  let valor = pgUrb * areaExcedente * ie;
  if (naoPecuniaria) valor *= 0.8;
  return {
    areaExcedente,
    pgUrb,
    ie,
    valor,
    formula: `CP = PGUrb (R$ ${pgUrb.toFixed(2)}/m²) × FM (${areaExcedente.toFixed(2)} m² acima do CA básico ${caBasico}) × IE (${ie.toFixed(2)})${naoPecuniaria ? ' × 0,80 (contrapartida não pecuniária)' : ''}`,
  };
}
