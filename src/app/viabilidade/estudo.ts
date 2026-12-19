// Orquestra o estudo: aplica a pesquisa de mercado às premissas e roda o motor.
import { calcularEstudo } from './motor';
import type { EstudoViabilidade, OpcoesEstudo } from './tipos';

export const OPCOES_PADRAO: OpcoesEstudo = { incluirAnuncios: true, incluirValores: true };
export const opcoesDe = (e: EstudoViabilidade): OpcoesEstudo => ({ ...OPCOES_PADRAO, ...(e.opcoes || {}) });

/** Define os preços de venda: mediana dos anúncios (se incluída) e, por cima, os valores informados manualmente. */
export function aplicarMercado(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  const p = { ...e.premissas };
  if (e.mercado && !manterManuais && opcoesDe(e).incluirAnuncios) {
    if (e.mercado.medianaM2Apartamento) p.precoM2Venda = Math.round(e.mercado.medianaM2Apartamento);
    if (e.mercado.medianaM2Comercial) p.precoM2Comercial = Math.round(e.mercado.medianaM2Comercial);
    if (e.mercado.medianaM2Galpao) p.precoM2Galpao = Math.round(e.mercado.medianaM2Galpao);
    if (e.mercado.medianaM2Terreno) p.precoM2Lote = Math.round(e.mercado.medianaM2Terreno);
  }
  if (p.precoM2VendaManual) p.precoM2Venda = p.precoM2VendaManual;
  if (p.precoM2ComercialManual) p.precoM2Comercial = p.precoM2ComercialManual;
  return { ...e, premissas: p };
}

export function processarEstudo(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  const comMercado = aplicarMercado(e, manterManuais);
  return { ...comMercado, resultado: calcularEstudo(comMercado) };
}

export function codigoEstudo(numero: number, data = new Date()) {
  return `VIA-${data.getFullYear()}-${String(numero).padStart(6, '0')}`;
}
