// Pesquisa de mercado automática: busca anúncios reais de venda num raio de 10 km com a ferramenta de busca na web
// da API da Claude e consolida o preço por m² (medianas por tipo).
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claude, cors, extrairJSON, MODELO, textoDaResposta, usuarioAutenticado } from '../_lib/comum.js';
import { consolidarPesquisa } from '../../src/app/viabilidade/mercado.js';
import type { AnuncioMercado, LonLat } from '../../src/app/viabilidade/tipos.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (!(await usuarioAutenticado(req))) return res.status(401).json({ error: 'Faça login.' });
  const { endereco, bairro, centroide, tipos = ['apartamento', 'casa', 'sala comercial', 'loja'], raioKm = 10 } = req.body || {} as { endereco: string; bairro: string; centroide: LonLat; tipos: string[]; raioKm: number };
  if (!centroide) return res.status(400).json({ error: 'Centroide do terreno ausente.' });
  const prompt = `Faça uma pesquisa de mercado imobiliário para um estudo de viabilidade em Florianópolis/SC.
Terreno: ${endereco || ''}, bairro ${bairro || ''} (lat ${centroide.lat}, lon ${centroide.lon}).
Busque ANÚNCIOS REAIS e ATUAIS de VENDA (não aluguel) de: ${tipos.join(', ')}, num raio de até ${raioKm} km do terreno (o próprio bairro e bairros vizinhos).
Use portais (ZAP, Viva Real, OLX, Imovelweb, Chaves na Mão, Wimóveis) e sites de imobiliárias. Priorize imóveis novos ou seminovos, com área privativa e preço informados.
Traga no mínimo 25 anúncios no total, cada um com área e preço. Não invente anúncios nem números; use só o que estiver na página.
Responda APENAS com um array JSON:
[{"titulo": "", "url": "link do anúncio ou da listagem onde ele aparece", "portal": "", "tipo": "apartamento|casa|sala comercial|loja|terreno|galpão", "bairro": "", "areaPrivativa": 0, "preco": 0, "dormitorios": 0, "lat": null, "lon": null}]`;
  try {
    const msg = await claude().messages.create({
      model: MODELO,
      max_tokens: 12000,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 12, user_location: { type: 'approximate', city: 'Florianópolis', region: 'Santa Catarina', country: 'BR' } }],
      messages: [{ role: 'user', content: prompt }],
    });
    const anuncios = extrairJSON<AnuncioMercado[]>(textoDaResposta(msg));
    res.status(200).json(consolidarPesquisa(centroide, anuncios, raioKm));
  } catch (e: any) {
    res.status(502).json({ error: `Falha na pesquisa de mercado: ${e?.message || e}` });
  }
}
