// Função serverless do mapa de lotes: lotes na área visível, busca por inscrição/endereço e zoneamento do ponto.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cors, usuarioAutenticado } from '../_lib/comum.js';
import { buscarLotes, loteNoPonto, zonaNoPonto } from '../../src/app/viabilidade/mapaLotes.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (!(await usuarioAutenticado(req))) return res.status(401).json({ error: 'Faça login para usar o mapa.' });
  try {
    const b = req.body || {};
    if (b.acao === 'ponto') return res.status(200).json({ lote: await loteNoPonto(Number(b.lon), Number(b.lat)) });
    if (b.acao === 'busca') return res.status(200).json({ lotes: await buscarLotes(String(b.texto || '')) });
    if (b.acao === 'zona') return res.status(200).json({ zona: await zonaNoPonto(Number(b.lon), Number(b.lat)) });
    res.status(400).json({ error: 'Ação inválida.' });
  } catch (e: any) {
    res.status(e?.message === 'Ponto inválido.' ? 400 : 502).json({ error: e?.message || String(e) });
  }
}
