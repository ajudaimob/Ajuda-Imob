// Ajuste de contas — cadastro de logins (somente o master).
// Cria o login no Supabase Auth (usuário@contas.ajudaimob.com.br, sem e-mail de verdade)
// e grava a pessoa em contas_usuarios (papel e contas que pode ver).
// Variável obrigatória no projeto da Vercel: SUPABASE_SECRET_KEY (chave secreta do Supabase).

const SB_URL = process.env.CONTAS_SUPABASE_URL || 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = process.env.CONTAS_SUPABASE_ANON_KEY || 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const DOMINIO = 'contas.ajudaimob.com.br';

const chaveSecreta = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Chamada ao Supabase com a chave secreta (ignora as regras de acesso, por isso só roda aqui no servidor).
async function adm(path, opt = {}) {
  const k = chaveSecreta();
  const headers = { apikey: k, 'content-type': 'application/json', ...(opt.headers || {}) };
  if (!k.startsWith('sb_secret_')) headers.authorization = 'Bearer ' + k; // chave antiga (JWT)
  const r = await fetch(SB_URL + path, { ...opt, headers });
  const t = await r.text();
  let j = null;
  try { j = t ? JSON.parse(t) : null; } catch (e) { j = { texto: t }; }
  return { ok: r.ok, status: r.status, j };
}

const pessoa = async email => {
  const r = await adm(`/rest/v1/contas_usuarios?email=eq.${encodeURIComponent(email)}&select=*`);
  return r.ok && Array.isArray(r.j) && r.j[0] ? r.j[0] : null;
};

async function acharPorEmail(email) {
  for (let page = 1; page <= 20; page++) {
    const r = await adm(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const lista = (r.j && r.j.users) || [];
    const u = lista.find(x => String(x.email || '').toLowerCase() === email);
    if (u) return u;
    if (lista.length < 200) break;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido' });
  if (!chaveSecreta()) return res.status(500).json({ erro: 'Cadastro não configurado: falta SUPABASE_SECRET_KEY na Vercel.' });

  // Quem está pedindo?
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ erro: 'Faça login novamente.' });
  const quem = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, authorization: 'Bearer ' + token } });
  if (!quem.ok) return res.status(401).json({ erro: 'Faça login novamente.' });
  const eu = await quem.json();
  const meuEmail = String(eu.email || '').toLowerCase();
  const meu = await pessoa(meuEmail);
  if (!meu || meu.papel !== 'master' || meu.ativo === false) return res.status(403).json({ erro: 'Somente o master pode cadastrar e alterar usuários.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const acao = body.acao;

  try {
    if (acao === 'criar') {
      const nome = String(body.nome || '').trim().slice(0, 80);
      const usuario = String(body.usuario || '').trim().toLowerCase();
      const senha = String(body.senha || '');
      const papel = body.papel === 'master' ? 'master' : 'leitor';
      const contas = (Array.isArray(body.contas) ? body.contas : []).map(Number).filter(n => Number.isInteger(n) && n > 0);
      if (!nome) return res.status(400).json({ erro: 'Informe o nome.' });
      if (!usuario.includes('@') && !/^[a-z0-9._-]{2,40}$/.test(usuario)) {
        return res.status(400).json({ erro: 'Usuário inválido: use só letras sem acento, números, ponto ou traço (ex.: maristela).' });
      }
      if (senha.length < 8) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' });
      const email = usuario.includes('@') ? usuario : `${usuario}@${DOMINIO}`;
      if (await pessoa(email)) return res.status(409).json({ erro: 'Esse usuário já está cadastrado no ajuste de contas.' });

      let aviso = '';
      const c = await adm('/auth/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { nome, sistema: 'contas' } }),
      });
      if (!c.ok) {
        if (c.status === 422 || /already|registered|exists/i.test(JSON.stringify(c.j))) {
          const u = await acharPorEmail(email);
          if (!u) return res.status(409).json({ erro: 'Esse usuário já existe. Escolha outro.' });
          if (email.endsWith('@' + DOMINIO)) await adm(`/auth/v1/admin/users/${u.id}`, { method: 'PUT', body: JSON.stringify({ password: senha }) });
          else aviso = 'Essa pessoa já tinha login em outro sistema e continua com a senha que já usa.';
        } else {
          return res.status(502).json({ erro: (c.j && (c.j.msg || c.j.message || c.j.error_description)) || 'Não foi possível criar o login.' });
        }
      }
      const s = await adm('/rest/v1/contas_usuarios', {
        method: 'POST', headers: { prefer: 'return=minimal' },
        body: JSON.stringify({ email, nome, papel, contas, ativo: true }),
      });
      if (!s.ok) return res.status(502).json({ erro: 'Login criado, mas não foi possível liberar o acesso.' });
      return res.status(200).json({ ok: true, aviso });
    }

    const email = String(body.email || '').trim().toLowerCase();
    const alvo = await pessoa(email);
    if (!alvo) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    if (acao === 'senha') {
      const senha = String(body.senha || '');
      if (senha.length < 8) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' });
      if (!email.endsWith('@' + DOMINIO)) return res.status(400).json({ erro: 'Esse login é usado em outros sistemas; a própria pessoa troca a senha em "Minha senha".' });
      const u = await acharPorEmail(email);
      if (!u) return res.status(404).json({ erro: 'Login não encontrado.' });
      const r = await adm(`/auth/v1/admin/users/${u.id}`, { method: 'PUT', body: JSON.stringify({ password: senha }) });
      if (!r.ok) return res.status(502).json({ erro: 'Não foi possível trocar a senha.' });
      return res.status(200).json({ ok: true });
    }

    if (acao === 'excluir') {
      if (email === meuEmail) return res.status(400).json({ erro: 'Você não pode excluir o seu próprio usuário.' });
      const d = await adm(`/rest/v1/contas_usuarios?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
      if (!d.ok) return res.status(502).json({ erro: 'Não foi possível excluir.' });
      if (email.endsWith('@' + DOMINIO)) { const u = await acharPorEmail(email); if (u) await adm(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' }); }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ erro: 'Ação inválida.' });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao falar com o banco de dados.' });
  }
}
