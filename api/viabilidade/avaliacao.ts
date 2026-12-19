// Avaliação de imóvel: busca anúncios reais de venda parecidos com o imóvel avaliado, num raio de 10 km,
// com a ferramenta de busca na web da API da Claude. O cálculo (NBR 14653-2) é feito no app.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claude, cors, extrairJSON, MODELO, textoDaResposta, usuarioAutenticado, verificarPagamento } from '../_lib/comum.js';
import { consolidarPesquisa } from '../../src/app/viabilidade/mercado.js';
import type { AnuncioMercado, LonLat } from '../../src/app/viabilidade/tipos.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  const u = await usuarioAutenticado(req);
  if (!u) return res.status(401).json({ error: 'Faça login (ou aguarde a aprovação do seu cadastro).' });
  const b = req.body || {};
  const { ref, tipo, endereco, bairro, cidade = 'Florianópolis', area, dormitorios, vagas, padrao, raioKm = 10 } = b as {
    ref: string; tipo: string; endereco?: string; bairro?: string; cidade?: string; area: number; dormitorios?: number; vagas?: number; padrao?: string; raioKm?: number;
  };
  const centroide = b.centroide as LonLat;
  if (!centroide || !tipo || !area) return res.status(400).json({ error: 'Informe o tipo, a área e a localização do imóvel.' });
  const pagamento = await verificarPagamento(u, String(ref || 'sem-ref'), 'avaliacao');
  if (pagamento.erro) return res.status(402).json({ error: pagamento.erro });

  const terreno = /terreno/i.test(tipo);
  const prompt = `Você está fazendo a pesquisa de mercado de uma avaliação imobiliária (método comparativo direto, NBR 14653-2) em ${cidade}/SC.
Imóvel avaliado: ${tipo}${terreno ? ` com ${area} m² de terreno` : ` com ${area} m² de área ${/casa|galp/.test(tipo) ? 'construída' : 'privativa'}`}${dormitorios ? `, ${dormitorios} dormitório(s)` : ''}${vagas !== undefined ? `, ${vagas} vaga(s)` : ''}${padrao ? `, padrão ${padrao}` : ''}.
Endereço: ${endereco || ''}, bairro ${bairro || ''} (lat ${centroide.lat}, lon ${centroide.lon}).
Busque ANÚNCIOS REAIS e ATUAIS de VENDA (não aluguel, não temporada) de ${tipo}s parecidos, no mesmo bairro e em bairros vizinhos, até ${raioKm} km do imóvel.
Prefira área entre ${Math.round(area * 0.6)} e ${Math.round(area * 1.6)} m²${dormitorios ? ` e ${dormitorios} dormitório(s) (±1)` : ''}.
Use portais (ZAP, Viva Real, OLX, Imovelweb, Chaves na Mão, Wimóveis) e sites de imobiliárias de ${cidade}.
Traga de 15 a 30 anúncios diferentes, cada um com área e preço de venda informados. Não repita o mesmo imóvel anunciado em portais diferentes.
Não invente anúncios nem números: use só o que estiver na página. Se não souber um campo, use null.
Responda APENAS com um array JSON:
[{"titulo": "", "url": "link do anúncio", "portal": "", "tipo": "${terreno ? 'terreno' : 'apartamento|casa|cobertura|sala comercial|loja|galpão'}", "bairro": "", "endereco": "rua ou condomínio, se houver", "areaPrivativa": 0, "preco": 0, "dormitorios": null, "suites": null, "vagas": null, "lat": null, "lon": null}]`;
  try {
    const msg = await claude().messages.create({
      model: MODELO,
      max_tokens: 14000,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 14, user_location: { type: 'approximate', city: cidade, region: 'Santa Catarina', country: 'BR' } }],
      messages: [{ role: 'user', content: prompt }],
    });
    const anuncios = extrairJSON<(AnuncioMercado & { vagas?: number; suites?: number; endereco?: string })[]>(textoDaResposta(msg)) || [];
    const pesquisa = consolidarPesquisa(centroide, anuncios, raioKm);
    res.status(200).json({ ...pesquisa, teste: pagamento.teste || undefined });
  } catch (e: any) {
    res.status(502).json({ error: `Falha na pesquisa de anúncios: ${e?.message || e}` });
  }
}
