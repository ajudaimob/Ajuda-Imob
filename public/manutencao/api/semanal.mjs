// Lote semanal de pagamento: chamado pelo agendamento do Supabase toda quarta às 14:10 (Brasília).
// Envia por e-mail os PDFs finais de todos os serviços finalizados até quarta 14:00, com pagamento na sexta.
// A senha interna (x-token) é gerada e guardada no próprio banco; ninguém precisa digitá-la.
import { enviarEmail } from './_smtp.mjs';

const SB_URL = 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const SITE = process.env.SITE_URL || 'https://manutencao.ajudaimob.com.br';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
const moeda = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBR = d => String(d || '').slice(0, 10).split('-').reverse().join('/');

async function rpc(nome, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: SB_ANON, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) throw new Error((j && j.message) || ('erro ' + r.status));
  return j;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const token = String(req.headers['x-token'] || '');
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  try {
    const lote = await rpc('manut_lote_semanal', { p_token: token });
    if (!lote || lote.status !== 'ok') return res.status(200).json({ ok: true, status: lote && lote.status });
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return res.status(200).json({ ok: false, motivo: 'SMTP não configurado' });
    const dest = (lote.destinatarios || []).filter(emailOk).slice(0, 15);
    if (!dest.length) return res.status(200).json({ ok: false, motivo: 'sem destinatários' });
    const itens = lote.itens || [];
    const total = itens.reduce((s, i) => s + Number(i.valor_servico || 0), 0);
    const linhas = itens.map(i => `<tr><td style="padding:6px 8px;border-bottom:1px solid #E6DFD2">${esc(i.protocolo)}</td><td style="padding:6px 8px;border-bottom:1px solid #E6DFD2">${esc(i.codigo)}<br><span style="color:#6A6F7C;font-size:12px">${esc(i.endereco)}</span></td><td style="padding:6px 8px;border-bottom:1px solid #E6DFD2">${esc(i.fornecedor || '—')}</td><td style="padding:6px 8px;border-bottom:1px solid #E6DFD2;text-align:right;white-space:nowrap">${moeda(i.valor_servico)}</td></tr>`).join('');
    const html = `<!doctype html><html><body style="margin:0;background:#F6F2EA;font-family:Arial,Helvetica,sans-serif;color:#1D2433">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F6F2EA;padding:28px 12px"><tr><td align="center">
<table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="padding:22px 28px;border-bottom:4px solid #FFD300"><img src="${SITE}/logo.png" alt="SC Imóveis" width="180"></td></tr>
<tr><td style="padding:24px 28px;font-size:15px;line-height:1.55">
<h2 style="margin:0 0 10px;color:#22386F;font-size:19px">Lote de pagamento · sexta ${dataBR(lote.pagamento)}</h2>
${itens.length ? `<p>Serviços de manutenção finalizados até <b>quarta ${dataBR(lote.quarta)} às 14:00</b>, liberados para pagamento aos prestadores na <b>sexta ${dataBR(lote.pagamento)}</b>. Os PDFs completos de cada chamado estão em anexo.</p>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse"><tr style="background:#22386F;color:#fff"><th align="left" style="padding:7px 8px">Protocolo</th><th align="left" style="padding:7px 8px">Imóvel</th><th align="left" style="padding:7px 8px">Prestador</th><th align="right" style="padding:7px 8px">A pagar</th></tr>${linhas}
<tr><td colspan="3" style="padding:9px 8px;font-weight:bold">Total a pagar aos prestadores (${itens.length})</td><td style="padding:9px 8px;text-align:right;font-weight:bold">${moeda(total)}</td></tr></table>`
      : `<p>Nenhum serviço foi finalizado até <b>quarta ${dataBR(lote.quarta)} às 14:00</b> para pagamento na sexta ${dataBR(lote.pagamento)}.</p>`}
<p style="margin-top:18px"><a href="${SITE}/#pagamentos" style="display:inline-block;background:#22386F;color:#fff;padding:11px 20px;border-radius:6px;text-decoration:none">Abrir Pagamentos</a></p>
</td></tr><tr><td style="padding:14px 28px;background:#22386F;color:#fff;font-size:12px;letter-spacing:.08em">SC IMÓVEIS MANUTENÇÕES · LOTE SEMANAL AUTOMÁTICO</td></tr></table></td></tr></table></body></html>`;
    await enviarEmail({ host: SMTP_HOST, port: SMTP_PORT, user: SMTP_USER, pass: SMTP_PASS,
      from: process.env.SMTP_FROM || `SC Imóveis Manutenções <${SMTP_USER}>`, to: dest,
      subject: `Lote de pagamento · sexta ${dataBR(lote.pagamento)} · ${itens.length} serviço(s) · ${moeda(total)}`,
      html, anexos: itens.filter(i => i.pdf).map(i => ({ nome: i.pdf_nome || (i.protocolo + '.pdf'), base64: i.pdf })) });
    await rpc('manut_lote_confirmar', { p_token: token, p_quarta: lote.quarta, p_qtd: itens.length, p_dest: dest });
    return res.status(200).json({ ok: true, enviados: itens.length });
  } catch (e) {
    console.error('[manutencao] lote semanal:', e && e.message);
    return res.status(200).json({ ok: false, motivo: e && e.message });
  }
}
