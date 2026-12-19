// Orquestra o estudo: aplica a pesquisa de mercado às premissas e roda o motor.
import { calcularEstudo } from './motor';
import type { EstudoViabilidade } from './tipos';

export function aplicarMercado(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  if (!e.mercado || manterManuais) return e;
  const p = { ...e.premissas };
  if (e.mercado.medianaM2Apartamento) p.precoM2Venda = Math.round(e.mercado.medianaM2Apartamento);
  if (e.mercado.medianaM2Comercial) p.precoM2Comercial = Math.round(e.mercado.medianaM2Comercial);
  if (e.mercado.medianaM2Galpao) p.precoM2Galpao = Math.round(e.mercado.medianaM2Galpao);
  if (e.mercado.medianaM2Terreno) p.precoM2Lote = Math.round(e.mercado.medianaM2Terreno);
  return { ...e, premissas: p };
}

export function processarEstudo(e: EstudoViabilidade, manterManuais = false): EstudoViabilidade {
  const comMercado = aplicarMercado(e, manterManuais);
  return { ...comMercado, resultado: calcularEstudo(comMercado) };
}

export function codigoEstudo(numero: number, data = new Date()) {
  return `VIA-${data.getFullYear()}-${String(numero).padStart(6, '0')}`;
}
