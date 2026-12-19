// Entende a ideia de quem pede o estudo ("quero studios de 25 m²") e devolve parâmetros para o motor.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claude, cors, extrairJSON, MODELO, textoDaResposta, usuarioAutenticado } from '../_lib/comum.js';
import { interpretarIdeiaRegras, resumoIdeia, type IdeiaProjeto } from '../../src/app/viabilidade/ideia.js';

const TIPOS = ['casa', 'casas', 'multi_basico', 'multi_oodc', 'misto_incentivos', 'comercial', 'galpao', 'parcelamento'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (!(await usuarioAutenticado(req))) return res.status(401).json({ error: 'Faça login.' });
  const texto = String(req.body?.texto || '').slice(0, 1500).trim();
  if (!texto) return res.status(400).json({ error: 'Descreva a sua ideia.' });
  const regras = interpretarIdeiaRegras(texto);
  try {
    const msg = await claude().messages.create({
      model: MODELO, max_tokens: 800,
      messages: [{ role: 'user', content: `Uma pessoa quer um estudo de viabilidade de terreno em Florianópolis e descreveu a ideia dela. Transforme em parâmetros. Responda APENAS com JSON:
{"tipos": [ids entre ${TIPOS.join(', ')}; casa=residência unifamiliar, casas=casas/sobrados em condomínio, multi_basico/multi_oodc=prédio residencial, misto_incentivos=prédio com lojas no térreo e apartamentos, comercial=salas/lojas, galpao, parcelamento=lotes; vazio se não der para saber],
 "areaUnidade": m² privativos por unidade ou null (studio ~28, 1 dorm ~45, 2 dorm ~65, 3 dorm ~90 se não disser),
 "dormitorios": número (0 = studio) ou null, "unidades": número desejado ou null, "pavimentos": número ou null,
 "comercioTerreo": true/false, "vagasPorUnidade": número ou null (0 se pedir sem vaga ou poucas vagas), "padrao": "baixo"|"medio"|"medio_alto"|"alto"|"altissimo"|null,
 "observacoes": [pedidos que um estudo de massa não calcula, ex.: piscina, rooftop, coworking, em poucas palavras]}
Não invente o que não foi dito.

IDEIA: """${texto}"""` }],
    });
    const j = extrairJSON<Record<string, any>>(textoDaResposta(msg));
    const n = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
    const ideia: IdeiaProjeto = {
      texto, origem: 'ia',
      tipos: Array.isArray(j.tipos) ? j.tipos.filter((t: string) => TIPOS.includes(t)) : regras.tipos,
      areaUnidade: n(j.areaUnidade) ?? regras.areaUnidade, dormitorios: n(j.dormitorios) ?? regras.dormitorios,
      unidades: n(j.unidades), pavimentos: n(j.pavimentos), comercioTerreo: !!j.comercioTerreo || regras.comercioTerreo,
      vagasPorUnidade: n(j.vagasPorUnidade), padrao: typeof j.padrao === 'string' ? j.padrao : undefined,
      observacoes: Array.isArray(j.observacoes) ? j.observacoes.filter((x: any) => typeof x === 'string').slice(0, 6) : undefined,
    };
    if (!ideia.tipos?.length) delete ideia.tipos;
    ideia.resumo = resumoIdeia(ideia);
    res.status(200).json(ideia);
  } catch {
    res.status(200).json(regras);
  }
}
