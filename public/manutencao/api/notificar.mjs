// Envia o e-mail de aviso de novo chamado (e o e-mail de teste da tela Configurações).
// Variáveis no projeto da Vercel:
//   SMTP_HOST, SMTP_PORT (465 ou 587), SMTP_USER, SMTP_PASS  → conta que envia os e-mails
//   SMTP_FROM (opcional) → remetente exibido, ex.: "SC Imóveis Manutenções <reservas@scimoveis.com.br>"
// Não usa a chave secreta do Supabase: os dados vêm de funções do banco que só respondem
// uma vez, logo após a abertura do chamado, e exigem protocolo + CPF.
import { enviarEmail } from './_smtp.mjs';

const SB_URL = 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const SITE = process.env.SITE_URL || 'https://manutencao.ajudaimob.com.br';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));

async function sb(path, { token, body, method } = {}) {
  const headers = { apikey: SB_ANON, 'content-type': 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  const r = await fetch(SB_URL + path, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
  return { ok: r.ok, j };
}

function layout(titulo, conteudo) {
  return `<!doctype html><html><body style="margin:0;background:#F6F2EA;font-family:Arial,Helvetica,sans-serif;color:#1D2433">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F6F2EA;padding:28px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:10px;overflow:hidden">
<tr><td style="padding:22px 28px;border-bottom:4px solid #FFD300"><img src="${SITE}/logo.png" alt="SC Imóveis" width="180"></td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.55"><h2 style="margin:0 0 14px;color:#22386F;font-size:19px">${esc(titulo)}</h2>${conteudo}</td></tr>
<tr><td style="padding:14px 28px;background:#22386F;color:#fff;font-size:12px;letter-spacing:.08em">SC IMÓVEIS MANUTENÇÕES · (48) 3239-1900</td></tr>
</table></td></tr></table></body></html>`;
}

function transporte() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return { sendMail: ({ from, to, subject, html }) => enviarEmail({ host: SMTP_HOST, port: SMTP_PORT, user: SMTP_USER, pass: SMTP_PASS, from, to, subject, html }) };
}
const remetente = () => process.env.SMTP_FROM || `SC Imóveis Manutenções <${process.env.SMTP_USER}>`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch (e) { body = {}; } }
  const tp = transporte();
  if (!tp) return res.status(200).json({ ok: false, motivo: 'o envio de e-mail ainda não foi configurado na Vercel (SMTP).' });

  try {
    // E-mail de teste: só para administrador logado
    if (body.teste) {
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const eu = await sb('/auth/v1/user', { token });
      const email = eu.ok && eu.j && eu.j.email ? eu.j.email.toLowerCase() : '';
      const u = await sb(`/rest/v1/manut_usuarios?email=eq.${encodeURIComponent(email)}&select=perfil,ativo`, { token });
      if (!email || !u.ok || !u.j || !u.j[0] || !['admin','master_plus'].includes(u.j[0].perfil) || !u.j[0].ativo) return res.status(403).json({ ok: false, motivo: 'somente o administrador.' });
      // Vai para o e-mail de quem clicou (se for uma caixa real); senão, para a lista de avisos
      let dest = emailOk(email) && !email.endsWith('@manutencao.ajudaimob.com.br') ? [email] : [];
      if (!dest.length) {
        const cf = await sb('/rest/v1/manut_config?chave=eq.notificar_emails&select=valor', { token });
        dest = ((cf.j && cf.j[0] && cf.j[0].valor) || []).filter(emailOk).slice(0, 10);
      }
      if (!dest.length) return res.status(200).json({ ok: false, motivo: 'nenhum e-mail cadastrado.' });
      await tp.sendMail({ from: remetente(), to: dest, subject: 'Teste de aviso · SC Imóveis Manutenções',
        html: layout('E-mail de teste', '<p>Este é um e-mail de teste enviado pela tela <strong>Configurações</strong>.</p><p>Se você recebeu, o envio automático de e-mails do sistema está funcionando.</p>') });
      return res.status(200).json({ ok: true, para: dest });
    }

    // Aviso de novo chamado
    const d = await sb('/rest/v1/rpc/manut_dados_aviso', { body: { p_protocolo: String(body.protocolo || ''), p_cpf: String(body.cpf || '') } });
    const c = d.ok ? d.j : null;
    if (!c) return res.status(200).json({ ok: false });
    const dest = (c.destinatarios || []).filter(emailOk).slice(0, 15);
    const tipos = (c.tipos || []).join(', ') + (c.outro ? ' — ' + c.outro : '');
    if (dest.length) {
      await tp.sendMail({ from: remetente(), to: dest, subject: `Novo chamado ${c.protocolo} · Imóvel ${c.codigo}`,
        html: layout(c.interno ? 'Novo chamado interno' : 'Novo chamado de manutenção', `${c.interno
  ? `<p><strong>${esc(c.aberto_por)}</strong> abriu um chamado interno ${esc(({ inquilino: 'a pedido do inquilino', proprietario: 'a pedido do proprietário', imobiliaria: 'pela imobiliária', outro: 'a pedido de terceiros' })[c.origem] || '')}.</p><p style="background:#FFF6C7;padding:12px;border-radius:6px;white-space:pre-wrap"><strong>Motivo:</strong> ${esc(c.motivo_interno)}</p>`
  : '<p>Um inquilino abriu um novo chamado.</p>'}
<p><strong>Protocolo:</strong> ${esc(c.protocolo)}<br><strong>Imóvel:</strong> ${esc(c.codigo)}${c.endereco ? ' · ' + esc(c.endereco) : ''}<br><strong>${c.interno ? 'Solicitante' : 'Inquilino'}:</strong> ${esc(c.nome)}${c.telefone ? ' · ' + esc(c.telefone) : ''}<br><strong>Tipo:</strong> ${esc(tipos)}<br><strong>Fotos:</strong> ${esc(c.fotos)}</p>
<p style="background:#F6F2EA;padding:12px;border-radius:6px;white-space:pre-wrap">${esc(c.descricao)}</p>
<p><a href="${SITE}/#chamado-${esc(c.id)}" style="display:inline-block;background:#22386F;color:#fff;padding:11px 20px;border-radius:6px;text-decoration:none">Avaliar chamado</a></p>`) });
    }
    if (emailOk(c.email)) {
      await tp.sendMail({ from: remetente(), to: c.email, subject: `Recebemos seu chamado ${c.protocolo}`,
        html: layout('Recebemos sua solicitação', `<p>Olá, ${esc(String(c.nome).split(' ')[0])}!</p><p>Recebemos sua solicitação de manutenção para o imóvel <strong>${esc(c.codigo)}</strong>. Nossa equipe vai avaliar e entrar em contato.</p>
<p>Seu protocolo: <strong>${esc(c.protocolo)}</strong></p>${String(body.cpf || '').replace(/\D/g, '').length === 11 ? `<p>Acompanhe em: <a href="${SITE}/#acompanhar">${SITE.replace('https://', '')}</a></p>` : '<p>Você vai receber por e-mail cada atualização do chamado.</p>'}`) });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[manutencao] falha ao enviar e-mail:', e && e.message);
    return res.status(200).json({ ok: false, motivo: 'falha no servidor de e-mail.' });
  }
}
