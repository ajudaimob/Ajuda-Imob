// Função serverless: consulta o Geoportal de Florianópolis pela inscrição imobiliária.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cors, usuarioAutenticado } from '../_lib/comum';
import { consultarGeoportal } from '../../src/app/viabilidade/geoportal';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (!(await usuarioAutenticado(req))) return res.status(401).json({ error: 'Faça login para consultar o Geoportal.' });
  try {
    const { inscricao } = req.body || {};
    if (!inscricao) return res.status(400).json({ error: 'Informe a inscrição imobiliária.' });
    res.status(200).json(await consultarGeoportal(String(inscricao)));
  } catch (e: any) {
    res.status(502).json({ error: `Falha ao consultar o Geoportal: ${e?.message || e}` });
  }
}
