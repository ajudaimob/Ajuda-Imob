import type { VercelRequest, VercelResponse } from '@vercel/node';

// Leitura automática da placa para o sistema do estacionamento (/estacionamento).
// Recebe a foto (JPEG em base64), confere se quem pede está logado com uma conta liberada
// na tabela estac_acesso do Supabase e pede ao Claude (API da Anthropic) para ler a placa.
// Variável obrigatória na Vercel: ANTHROPIC_API_KEY.

const SB_URL = process.env.ESTAC_SUPABASE_URL || 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_KEY = process.env.ESTAC_SUPABASE_ANON_KEY || 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const MODELO = process.env.ESTAC_MODELO || 'claude-haiku-5-5';

const PROMPT =
  'Você lê placas de veículos brasileiras (padrão antigo ABC1234 ou Mercosul ABC1D23) em fotos. ' +
  'Responda somente JSON no formato {"placa":"ABC1D23","modelo":"","cor":""}. ' +
  'placa: somente letras e números, maiúsculas, sem hífen; string vazia se não for possível ler com segurança. ' +
  'modelo: marca e modelo do veículo se reconhecível, senão vazio. cor: cor do veículo em português se visível, senão vazio.';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ erro: 'Faça login novamente.' });

  // Só contas liberadas no estacionamento podem usar a leitura (evita uso por terceiros).
  try {
    const r = await fetch(`${SB_URL}/rest/v1/estac_acesso?select=email&limit=1`, {
      headers: { apikey: SB_KEY, authorization: `Bearer ${token}` },
    });
    const rows = r.ok ? await r.json() : [];
    if (!Array.isArray(rows) || !rows.length) return res.status(403).json({ erro: 'Conta sem acesso ao estacionamento.' });
  } catch {
    return res.status(502).json({ erro: 'Não foi possível verificar o acesso.' });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ erro: 'Leitura automática não configurada (falta ANTHROPIC_API_KEY na Vercel).' });

  const imagem = String((req.body && req.body.imagem) || '');
  if (!imagem || imagem.length > 4_000_000 || !/^[A-Za-z0-9+/=]+$/.test(imagem)) {
    return res.status(400).json({ erro: 'Imagem inválida.' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imagem } },
            { type: 'text', text: PROMPT },
          ],
        }],
      }),
    });
    if (r.status === 429) return res.status(429).json({ erro: 'Muitas leituras seguidas.' });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ erro: j?.error?.message || 'Falha na leitura.' });
    const texto = (j.content || []).map((c: any) => c.text || '').join('');
    const m = texto.match(/\{[\s\S]*\}/);
    let out: any = {};
    try { out = m ? JSON.parse(m[0]) : {}; } catch { out = {}; }
    const placa = String(out.placa || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
    return res.status(200).json({
      placa,
      modelo: String(out.modelo || '').slice(0, 40),
      cor: String(out.cor || '').slice(0, 20),
    });
  } catch {
    return res.status(502).json({ erro: 'Falha na leitura.' });
  }
}
