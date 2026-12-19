// Função serverless: consulta o Geoportal de Florianópolis pela inscrição imobiliária.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cors, usuarioAutenticado } from '../_lib/comum.js';
import { consultarGeoportal } from '../../src/app/viabilidade/geoportal.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (!(await usuarioAutenticado(req))) return res.status(401).json({ error: 'Faça login para consultar o Geoportal.' });
  try {
    const { inscricao, inscricoes, poligonos } = req.body || {};
    const lista: string[] = Array.isArray(inscricoes) ? inscricoes.map(String).slice(0, 8) : inscricao ? [String(inscricao)] : [];
    if (!lista.length) return res.status(400).json({ error: 'Informe a inscrição imobiliária.' });
    res.status(200).json(await consultarGeoportal(lista.length > 1 ? lista : lista[0], poligonos && typeof poligonos === 'object' ? poligonos : {}));
  } catch (e: any) {
    res.status(502).json({ error: `Falha ao consultar o Geoportal: ${e?.message || e}` });
  }
}
