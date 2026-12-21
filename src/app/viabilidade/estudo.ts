// Orquestra o estudo: aplica a pesquisa de mercado às premissas e roda o motor.
import { calcularEstudo } from './motor.js';
import { aplicarIdeiaResultado } from './ideia.js';
import type { DocumentosLote, EstudoViabilidade, OpcoesEstudo } from './tipos.js';

export const OPCOES_PADRAO: OpcoesEstudo = { incluirAnuncios: true, incluirValores: true };
export const opcoesDe = (e: EstudoViabilidade): OpcoesEstudo => ({ ...OPCOES_PADRAO, ...(e.opcoes || {}) });

/** Preço de m² digitado em milhares ("15" ou "15.000" lido como 15) vira R$ 15.000/m². */
export const precoM2Informado = (v?: number) => (v && v > 0 && v < 1000 ? Math.round(v * 1000) : v);

/** Define os preços de venda: mediana dos anúncios (se incluída) e, por cima, os valores informados manualmente. */
export function aplicarMercado(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  const p = { ...e.premissas };
  if (e.mercado && !manterManuais && opcoesDe(e).incluirAnuncios) {
    if (e.mercado.medianaM2Apartamento) p.precoM2Venda = Math.round(e.mercado.medianaM2Apartamento);
    if (e.mercado.medianaM2Comercial) p.precoM2Comercial = Math.round(e.mercado.medianaM2Comercial);
    if (e.mercado.medianaM2Galpao) p.precoM2Galpao = Math.round(e.mercado.medianaM2Galpao);
    if (e.mercado.medianaM2Terreno) p.precoM2Lote = Math.round(e.mercado.medianaM2Terreno);
  }
  p.precoM2VendaManual = precoM2Informado(p.precoM2VendaManual);
  p.precoM2ComercialManual = precoM2Informado(p.precoM2ComercialManual);
  p.precoM2CasaManual = precoM2Informado(p.precoM2CasaManual);
  if (p.precoM2VendaManual) p.precoM2Venda = p.precoM2VendaManual;
  if (p.precoM2ComercialManual) p.precoM2Comercial = p.precoM2ComercialManual;
  return { ...e, premissas: p };
}

export function processarEstudo(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  const comMercado = aplicarMercado(e, manterManuais);
  const resultado = calcularEstudo(comMercado);
  if (e.lotes && e.lotes.length > 1) resultado.alertasDocumentos = [...conferirLotes(e.lotes), ...resultado.alertasDocumentos];
  return aplicarIdeiaResultado({ ...comMercado, resultado });
}

const soDigitos = (s?: string) => (s || '').replace(/\D/g, '').slice(0, 11);
const soma = (v: (number | undefined)[]) => { const x = v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)); return x.length === v.length ? x.reduce((a, b) => a + b, 0) : undefined; };

/** Confere, lote a lote, se matrícula, consulta e consulta ambiental são do lote escolhido no mapa. */
export function conferirLotes(lotes: DocumentosLote[]): string[] {
  const al: string[] = [];
  for (const l of lotes) {
    const alvo = soDigitos(l.inscricao);
    const ruins = ([['consulta de viabilidade', l.consulta?.inscricaoImobiliaria], ['consulta ambiental', l.ambiental?.inscricaoImobiliaria], [l.matricula?.origem === 'contrato' ? 'contrato de compra e venda' : 'matrícula', l.matricula?.inscricaoImobiliaria]] as const)
      .filter(([, i]) => i && soDigitos(i) !== alvo).map(([n, i]) => `${n} (inscrição ${i})`);
    if (ruins.length) al.push(`Lote ${l.inscricao}: ${ruins.join(', ')} não confere com o lote escolhido no mapa. Confira os documentos desse lote.`);
  }
  return al;
}

/**
 * Junta os documentos de vários lotes vizinhos num terreno só (remembramento): áreas somadas,
 * restrições e ônus reunidos. A consulta do maior lote dá a base (zona, via, limites); o Geoportal
 * recalcula o zoneamento sobre o polígono unido.
 */
export function combinarLotes(lotes: DocumentosLote[]): Pick<EstudoViabilidade, 'consulta' | 'ambiental' | 'matricula'> {
  if (lotes.length === 1) return { consulta: lotes[0].consulta, ambiental: lotes[0].ambiental, matricula: lotes[0].matricula };
  const insc = lotes[0].inscricao;
  const base = [...lotes].sort((a, b) => (b.consulta?.areaCadastro ?? 0) - (a.consulta?.areaCadastro ?? 0))[0];
  const juntar = <T,>(f: (l: DocumentosLote) => T[] | undefined, rot?: (l: DocumentosLote, x: T) => T) => {
    const r: T[] = [];
    for (const l of lotes) for (const x of f(l) || []) { const y = rot ? rot(l, x) : x; if (!r.some((z) => JSON.stringify(z) === JSON.stringify(y))) r.push(y); }
    return r;
  };
  const consulta = base.consulta && {
    ...base.consulta, inscricaoImobiliaria: insc,
    numero: lotes.map((l) => l.consulta?.numero).filter(Boolean).join(' / '),
    areaCadastro: soma(lotes.map((l) => l.consulta?.areaCadastro)),
    observacoes: juntar((l) => l.consulta?.observacoes),
    restricoesOutras: juntar((l) => l.consulta?.restricoesOutras),
    subsoloCondicionado: lotes.some((l) => l.consulta?.subsoloCondicionado),
  };
  const amb = lotes.map((l) => l.ambiental);
  const ambiental = amb.every(Boolean) ? {
    numero: amb.map((a) => a!.numero).filter(Boolean).join(' / '), dataEmissao: amb[0]!.dataEmissao, inscricaoImobiliaria: insc,
    areaImovel: soma(amb.map((a) => a!.areaImovel)), areaComRestricao: soma(amb.map((a) => a!.areaComRestricao ?? 0)), areaSemRestricao: soma(amb.map((a) => a!.areaSemRestricao)),
    restricoesProibitivas: juntar((l) => l.ambiental?.restricoesProibitivas, (l, x) => `${x} (lote ${l.inscricao})`),
    condicionantes: juntar((l) => l.ambiental?.condicionantes),
    unidadeConservacao: amb.some((a) => a!.unidadeConservacao), topografia: amb.map((a) => a!.topografia).filter(Boolean).join('; ') || undefined,
  } : undefined;
  const mats = lotes.map((l) => l.matricula);
  const matricula = mats.every(Boolean) ? {
    origem: mats.every((m) => m!.origem === 'contrato') ? 'contrato' as const : 'matricula' as const,
    numero: mats.map((m) => m!.numero).filter(Boolean).join(' / '), cartorio: mats[0]!.cartorio, inscricaoImobiliaria: insc,
    area: soma(mats.map((m) => m!.area)),
    descricaoImovel: `Remembramento de ${lotes.length} lotes: ` + lotes.map((l) => `${l.inscricao} (matr. ${l.matricula?.numero ?? '?'}, ${l.matricula?.area ?? '?'} m²)`).join('; '),
    proprietarios: juntar((l) => l.matricula?.proprietarios),
    onusAtivos: juntar((l) => l.matricula?.onusAtivos, (l, x) => `${x} (matr. ${l.matricula?.numero ?? l.inscricao})`),
    construcoesAverbadas: juntar((l) => l.matricula?.construcoesAverbadas),
    observacoes: [...juntar((l) => l.matricula?.observacoes), 'Necessária a unificação (remembramento) das matrículas no Registro de Imóveis.'],
  } : undefined;
  return { consulta, ambiental, matricula };
}

export function codigoEstudo(numero: number, data = new Date()) {
  return `VIA-${data.getFullYear()}-${String(numero).padStart(6, '0')}`;
}
