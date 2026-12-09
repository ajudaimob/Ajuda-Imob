// E-mail ao inquilino a cada mudança de etapa. Chamado pelo próprio banco (gatilho com pg_net),
// com a senha interna no cabeçalho x-token.
import { enviarEmail } from './_smtp.mjs';

const SB_URL = 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const SITE = process.env.SITE_URL || 'https://manutencao.ajudaimob.com.br';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));

const ETAPAS = ['Recebido pela imobiliária', 'Aguardando orçamento', 'Orçamento aprovado', 'Agendamento do serviço', 'Serviço concluído'];
const TEXTO = {
  'Aguardando orçamento': 'Sua solicitação foi avaliada e aprovada pela imobiliária. Agora estamos coletando orçamentos com prestadores de serviço.',
  'Orçamento aprovado': 'O orçamento do serviço foi aprovado. Em breve entraremos em contato para agendar a execução.',
  'Agendamento do serviço': 'O serviço está sendo agendado/executado pelo prestador. Fique atento ao contato da nossa equipe pelo WhatsApp informado.',
  'Serviço concluído': 'O serviço de manutenção foi concluído. Obrigado por nos avisar! Se algo não ficou bom, responda este e-mail ou fale com a imobiliária.',
  'Chamado encerrado': 'Seu chamado foi encerrado sem a execução do serviço.',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let body = req.body || {}; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/manut_dados_status`, { method: 'POST', headers: { apikey: SB_ANON, 'content-type': 'application/json' },
      body: JSON.stringify({ p_token: String(req.headers['x-token'] || ''), p_id: Number(body.id) || 0 }) });
    const c = r.ok ? await r.json() : null;
    if (!c || !emailOk(c.email) || !c.etapa) return res.status(200).json({ ok: false });
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return res.status(200).json({ ok: false, motivo: 'SMTP não configurado' });
    const pos = ETAPAS.indexOf(c.etapa);
    const trilha = pos < 0 ? '' : `<table cellpadding="0" cellspacing="0" style="margin:16px 0">${ETAPAS.map((e, i) =>
      `<tr><td style="padding:4px 10px 4px 0"><div style="width:14px;height:14px;border-radius:50%;background:${i < pos || pos === 4 ? '#22386F' : i === pos ? '#FFD300' : '#E6DFD2'}"></div></td><td style="font-size:14px;color:${i <= pos ? '#1D2433' : '#9A968F'};${i === pos ? 'font-weight:bold' : ''}">${e}</td></tr>`).join('')}</table>`;
    const html = `<!doctype html><html><body style="margin:0;background:#F6F2EA;font-family:Arial,Helvetica,sans-serif;color:#1D2433">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F6F2EA;padding:28px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="padding:22px 28px;border-bottom:4px solid #FFD300"><img src="${SITE}/logo.png" alt="SC Imóveis" width="180"></td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.55">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:.2em;color:#6A6F7C">CHAMADO ${esc(c.protocolo)} · IMÓVEL ${esc(c.codigo)}</p>
<h2 style="margin:0 0 12px;color:#22386F;font-size:21px">${esc(c.etapa)}</h2>
<p>Olá, ${esc(String(c.nome).split(' ')[0])}!</p><p>${esc(TEXTO[c.etapa] || '')}</p>
${c.motivo ? `<p style="background:#F6F2EA;padding:12px;border-radius:6px">${esc(c.motivo)}</p>` : ''}
${trilha}
<p><a href="${SITE}/#acompanhar" style="display:inline-block;background:#22386F;color:#fff;padding:11px 20px;border-radius:6px;text-decoration:none">Acompanhar meu chamado</a></p>
<p style="color:#6A6F7C;font-size:13px">Dúvidas: (48) 3239-1900 · ${esc(process.env.SMTP_USER || '')}</p>
</td></tr><tr><td style="padding:14px 28px;background:#22386F;color:#fff;font-size:12px;letter-spacing:.08em">SC IMÓVEIS MANUTENÇÕES</td></tr></table></td></tr></table></body></html>`;
    await enviarEmail({ host: SMTP_HOST, port: SMTP_PORT, user: SMTP_USER, pass: SMTP_PASS,
      from: process.env.SMTP_FROM || `SC Imóveis Manutenções <${SMTP_USER}>`, to: [c.email],
      subject: `Chamado ${c.protocolo}: ${c.etapa}`, html });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[manutencao] status:', e && e.message);
    return res.status(200).json({ ok: false, motivo: e && e.message });
  }
}
