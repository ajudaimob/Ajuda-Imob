// Notificação do Mercado Pago para pagamentos PIX. Não confia no corpo recebido: consulta o pagamento na API
// do Mercado Pago e só libera o acesso se ele estiver aprovado e bater com a cobrança registrada.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabaseServidor } from '../_lib/comum.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).end();
  try {
    const id = String(req.body?.data?.id || req.query['data.id'] || req.query.id || '');
    const tipo = String(req.body?.type || req.query.type || req.query.topic || '');
    if (!id || (tipo && tipo !== 'payment')) return res.status(200).json({ ok: true, ignorado: true });
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) return res.status(500).json({ error: 'MERCADOPAGO_ACCESS_TOKEN não configurado.' });
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return res.status(200).json({ ok: true, naoEncontrado: true });
    const pg: any = await r.json();
    const sb = supabaseServidor();
    const { data: cob } = await sb.from('cobrancas').select('*').eq('id', String(pg.external_reference || '')).maybeSingle();
    if (!cob || cob.provedor_id !== String(pg.id)) return res.status(200).json({ ok: true, semCobranca: true });
    if (pg.status === 'approved' && Math.round(Number(pg.transaction_amount) * 100) >= cob.valor_centavos) {
      const { error } = await sb.rpc('confirmar_cobranca', { cobranca: cob.id });
      if (error) throw error;
    } else if (['cancelled', 'rejected', 'expired'].includes(pg.status)) {
      await sb.from('cobrancas').update({ status: pg.status === 'expired' ? 'expirado' : 'cancelado' }).eq('id', cob.id).eq('status', 'pendente');
    } else if (['refunded', 'charged_back'].includes(pg.status)) {
      await sb.from('cobrancas').update({ status: 'estornado' }).eq('id', cob.id);
    }
    res.status(200).json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
}
