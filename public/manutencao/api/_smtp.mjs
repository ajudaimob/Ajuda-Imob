// Envio de e-mail por SMTP sem dependências (porta 465 com SSL ou 587 com STARTTLS, AUTH LOGIN).
import net from 'node:net';
import tls from 'node:tls';

function leitor(sock) {
  let buf = '';
  const fila = [];
  sock.on('data', d => {
    buf += d.toString('utf8');
    let m;
    // resposta completa: última linha no formato "250 texto"
    while ((m = buf.match(/^(?:\d{3}-[^\r\n]*\r\n)*(\d{3}) [^\r\n]*\r\n/))) {
      const bloco = m[0]; buf = buf.slice(bloco.length);
      const f = fila.shift(); if (f) f({ code: +m[1], text: bloco });
    }
  });
  return () => new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('SMTP sem resposta')), 15000);
    fila.push(r => { clearTimeout(t); ok(r); });
  });
}

const b64 = s => Buffer.from(String(s), 'utf8').toString('base64');
const cab = s => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?=';

export async function enviarEmail({ host, port = 465, user, pass, from, to, subject, html, anexos = [] }) {
  port = +port || 465;
  const destinos = (Array.isArray(to) ? to : [to]).filter(Boolean);
  const endereco = e => (String(e).match(/<([^>]+)>/) || [null, e])[1].trim();
  let sock = port === 465
    ? tls.connect({ host, port, servername: host })
    : net.connect({ host, port });
  await new Promise((ok, falha) => { sock.once(port === 465 ? 'secureConnect' : 'connect', ok); sock.once('error', falha); });
  let ler = leitor(sock);
  const cmd = async (linha, esperado) => {
    if (linha != null) sock.write(linha + '\r\n');
    const r = await ler();
    if (esperado && !esperado.includes(r.code)) throw new Error('SMTP ' + r.code + ': ' + r.text.trim().slice(0, 200));
    return r;
  };
  try {
    await cmd(null, [220]);
    await cmd('EHLO manutencao.ajudaimob.com.br', [250]);
    if (port !== 465) {
      await cmd('STARTTLS', [220]);
      sock = tls.connect({ socket: sock, servername: host });
      await new Promise((ok, falha) => { sock.once('secureConnect', ok); sock.once('error', falha); });
      ler = leitor(sock);
      await cmd('EHLO manutencao.ajudaimob.com.br', [250]);
    }
    await cmd('AUTH LOGIN', [334]);
    await cmd(b64(user), [334]);
    await cmd(b64(pass), [235]);
    await cmd(`MAIL FROM:<${endereco(from)}>`, [250]);
    for (const d of destinos) await cmd(`RCPT TO:<${endereco(d)}>`, [250, 251]);
    await cmd('DATA', [354]);
    const nomeFrom = String(from).match(/^(.*?)\s*</);
    const fromCab = nomeFrom ? `${cab(nomeFrom[1].replace(/"/g, ''))} <${endereco(from)}>` : endereco(from);
    const b76 = buf => buf.toString('base64').replace(/.{76}/g, '$&\r\n');
    const corpo = b76(Buffer.from(html, 'utf8'));
    const cabecalho = [
      `From: ${fromCab}`, `To: ${destinos.map(endereco).join(', ')}`, `Subject: ${cab(subject)}`,
      `Date: ${new Date().toUTCString()}`, `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@manutencao.ajudaimob.com.br>`,
      'MIME-Version: 1.0'];
    let msg;
    if (!anexos.length) {
      msg = [...cabecalho, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', corpo, '.'].join('\r\n');
    } else {
      const fr = 'scm_' + Math.random().toString(36).slice(2);
      const partes = [`--${fr}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', corpo];
      for (const a of anexos) {
        const nome = String(a.nome || 'arquivo.pdf').replace(/[\r\n"]/g, '');
        partes.push(`--${fr}`, `Content-Type: ${a.tipo || 'application/pdf'}; name="${cab(nome)}"`, 'Content-Transfer-Encoding: base64',
          `Content-Disposition: attachment; filename="${cab(nome)}"`, '', b76(Buffer.isBuffer(a.conteudo) ? a.conteudo : Buffer.from(a.base64 || '', 'base64')));
      }
      partes.push(`--${fr}--`);
      msg = [...cabecalho, `Content-Type: multipart/mixed; boundary="${fr}"`, '', ...partes, '.'].join('\r\n');
    }
    await cmd(msg, [250]);
    await cmd('QUIT', [221]).catch(() => {});
  } finally { sock.end(); }
}
