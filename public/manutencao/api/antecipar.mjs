// Pagamento antecipado: Master + ou Master antecipa a data de pagamento de um serviço finalizado
// e o sistema envia na hora o PDF do chamado por e-mail (padrão: liliane@scimoveis.com.br).
// Usa o login de quem clicou: o banco confere o perfil e registra no histórico.
import { enviarEmail } from './_smtp.mjs';

const SB_URL = 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const SITE = process.env.SITE_URL || 'https://manutencao.ajudaimob.com.br';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
const moeda = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBR = d => String(d || '').slice(0, 10).split('-').reverse().join('/');
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSemana = d => DIAS[new Date(String(d).slice(0, 10) + 'T12:00:00Z').getUTCDay()];

async function rpc(nome, args, token) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${nome}`, { method: 'POST',
    headers: { apikey: SB_ANON, 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) throw Object.assign(new Error((j && j.message) || ('erro ' + r.status)), { status: r.status });
  return j;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch (e) { body = {}; } }
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ ok: false, motivo: 'Entre no sistema novamente.' });
  const id = Number(body.id), data = String(body.data || '').slice(0, 10), motivo = String(body.motivo || '').slice(0, 500);
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return res.status(400).json({ ok: false, motivo: 'Dados incompletos.' });

  let c;
  try { c = await rpc('manut_antecipar', { p_id: id, p_data: data, p_motivo: motivo }, token); }
  catch (e) { return res.status(200).json({ ok: false, etapa: 'banco', motivo: e.message }); }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  const dest = (c.destinatarios || []).filter(emailOk).slice(0, 10);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return res.status(200).json({ ok: true, email: false, motivo: 'envio de e-mail não configurado', pagamento: c.pagamento });
  if (!dest.length) return res.status(200).json({ ok: true, email: false, motivo: 'nenhum e-mail cadastrado para pagamento antecipado', pagamento: c.pagamento });

  const linha = (r, v) => `<tr><td style="padding:7px 0;color:#6A6F7C;width:170px;vertical-align:top">${r}</td><td style="padding:7px 0">${v}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;background:#F6F2EA;font-family:Arial,Helvetica,sans-serif;color:#1D2433">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F6F2EA;padding:28px 12px"><tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="padding:22px 28px;border-bottom:4px solid #FFD300"><img src="${SITE}/logo.png" alt="SC Imóveis" width="180"></td></tr>
<tr><td style="padding:24px 28px;font-size:15px;line-height:1.55">
<h2 style="margin:0 0 6px;color:#22386F;font-size:19px">Pagamento antecipado · ${diaSemana(c.pagamento)} ${dataBR(c.pagamento)}</h2>
<p style="margin:0 0 16px">${esc(c.por)} antecipou o pagamento deste serviço de manutenção. Ele <b>não</b> entra no lote de quarta. O PDF completo do chamado está em anexo.</p>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #E6DFD2">
${linha('Pagar em', `<b>${diaSemana(c.pagamento)}, ${dataBR(c.pagamento)}</b>`)}
${linha('Valor ao prestador', `<b style="font-size:17px">${moeda(c.valor_servico)}</b>`)}
${linha('Prestador', esc(c.fornecedor || '—'))}
${linha('Protocolo', esc(c.protocolo))}
${linha('Imóvel', `${esc(c.codigo)}<br><span style="color:#6A6F7C;font-size:13px">${esc(c.endereco)}</span>`)}
${linha('Proprietário', esc(c.proprietario || '—'))}
${linha('Motivo da antecipação', esc(c.motivo))}
</table>
<p style="margin-top:20px"><a href="${SITE}/#pagamentos" style="display:inline-block;background:#22386F;color:#fff;padding:11px 20px;border-radius:6px;text-decoration:none">Abrir Pagamentos</a></p>
</td></tr><tr><td style="padding:14px 28px;background:#22386F;color:#fff;font-size:12px;letter-spacing:.08em">SC IMÓVEIS MANUTENÇÕES · PAGAMENTO ANTECIPADO</td></tr></table></td></tr></table></body></html>`;
  try {
    await enviarEmail({ host: SMTP_HOST, port: SMTP_PORT, user: SMTP_USER, pass: SMTP_PASS,
      from: process.env.SMTP_FROM || `SC Imóveis Manutenções <${SMTP_USER}>`, to: dest,
      subject: `Pagamento antecipado · ${dataBR(c.pagamento)} · ${c.protocolo} · ${moeda(c.valor_servico)}`,
      html, anexos: c.pdf ? [{ nome: c.pdf_nome || (c.protocolo + '.pdf'), base64: c.pdf }] : [] });
    await rpc('manut_antecipado_enviado', { p_id: id }, token).catch(() => {});
    return res.status(200).json({ ok: true, email: true, para: dest, pagamento: c.pagamento });
  } catch (e) {
    console.error('[manutencao] antecipar:', e && e.message);
    return res.status(200).json({ ok: true, email: false, motivo: 'o e-mail não saiu: ' + (e && e.message), pagamento: c.pagamento });
  }
}
