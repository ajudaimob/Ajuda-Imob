// Gera a cobrança PIX (Mercado Pago) de um plano. Só funciona com a cobrança ligada em configuracoes.cobranca_pix_ativa.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cors, supabaseServidor, usuarioAutenticado } from '../_lib/comum.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  const u = await usuarioAutenticado(req);
  if (!u) return res.status(401).json({ error: 'Faça login.' });
  try {
    const a: any = u.acesso;
    if (!a?.cobranca_pix_ativa) return res.status(403).json({ error: 'A cobrança via PIX ainda não está ativa. Seu acesso está liberado.' });
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) return res.status(500).json({ error: 'MERCADOPAGO_ACCESS_TOKEN não configurado na Vercel.' });
    const sb = supabaseServidor();
    const { data: plano } = await sb.from('planos').select('*').eq('id', String(req.body?.planoId || '')).eq('ativo', true).maybeSingle();
    if (!plano) return res.status(400).json({ error: 'Plano não encontrado.' });
    if (plano.publico !== 'todos' && plano.publico !== a.tipo_acesso) return res.status(400).json({ error: 'Este plano não é do seu tipo de acesso.' });

    // reaproveita uma cobrança pendente ainda válida do mesmo plano
    const { data: aberta } = await sb.from('cobrancas').select('*').eq('user_id', u.user.id).eq('plano_id', plano.id).eq('status', 'pendente')
      .gt('expira_em', new Date(Date.now() + 5 * 60e3).toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (aberta?.pix_copia_cola) return res.status(200).json({ cobranca: limpar(aberta) });

    const expira = new Date(Date.now() + 30 * 60e3);
    const { data: cob, error: e1 } = await sb.from('cobrancas').insert({ user_id: u.user.id, plano_id: plano.id, valor_centavos: plano.valor_centavos, expira_em: expira.toISOString() }).select().single();
    if (e1) throw e1;
    const base = process.env.VITE_APP_URL || `https://${req.headers.host}`;
    const r = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': cob.id },
      body: JSON.stringify({
        transaction_amount: plano.valor_centavos / 100,
        description: `Ajuda Imob Viabilidades – ${plano.nome}`,
        payment_method_id: 'pix',
        payer: { email: u.user.email, first_name: (u.perfil?.nome || '').split(' ')[0] || undefined },
        external_reference: cob.id,
        notification_url: `${base}/api/pix/webhook`,
        date_of_expiration: new Date(expira.getTime() - 3 * 3600e3).toISOString().replace('Z', '-03:00'), // horário de Brasília
      }),
    });
    const pg: any = await r.json();
    if (!r.ok) {
      await sb.from('cobrancas').update({ status: 'cancelado', bruto: pg }).eq('id', cob.id);
      return res.status(502).json({ error: `Mercado Pago recusou a cobrança: ${pg?.message || r.status}` });
    }
    const td = pg.point_of_interaction?.transaction_data || {};
    const { data: final } = await sb.from('cobrancas').update({ provedor_id: String(pg.id), pix_copia_cola: td.qr_code, pix_qr_base64: td.qr_code_base64, bruto: { id: pg.id, status: pg.status, ticket_url: td.ticket_url } })
      .eq('id', cob.id).select().single();
    res.status(200).json({ cobranca: limpar(final) });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
}

function limpar(c: any) {
  return { id: c.id, plano_id: c.plano_id, valor_centavos: c.valor_centavos, status: c.status, pix_copia_cola: c.pix_copia_cola, pix_qr_base64: c.pix_qr_base64, expira_em: c.expira_em };
}
