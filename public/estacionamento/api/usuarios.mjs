// Cadastro de funcionários do estacionamento (somente o master).
// Cria o login no Supabase Auth (usuário@estacionamento.ajudaimob.com.br, sem e-mail de verdade),
// libera o acesso em estac_acesso e grava o usuário em estac_docs (usuarios/<id>).
// Variável obrigatória no projeto da Vercel: SUPABASE_SECRET_KEY (chave secreta do Supabase).

const SB_URL = process.env.ESTAC_SUPABASE_URL || 'https://uzviabnetvygqdjrlpwn.supabase.co';
const SB_ANON = process.env.ESTAC_SUPABASE_ANON_KEY || 'sb_publishable_JNgzdVfKCGozbcLaPADVDA_U_eafWUQ';
const DOMINIO = 'estacionamento.ajudaimob.com.br';

function chaveSecreta() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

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

const doc = async id => {
  const r = await adm(`/rest/v1/estac_docs?path=eq.${encodeURIComponent('usuarios/' + id)}&select=data`);
  return r.ok && Array.isArray(r.j) && r.j[0] ? r.j[0].data : null;
};
const salvarDoc = (id, data) => adm('/rest/v1/estac_docs?on_conflict=path', {
  method: 'POST',
  headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify({ path: 'usuarios/' + id, col: 'usuarios', id, data }),
});
const liberar = email => adm('/rest/v1/estac_acesso?on_conflict=email', {
  method: 'POST',
  headers: { prefer: 'resolution=ignore-duplicates,return=minimal' },
  body: JSON.stringify({ email }),
});
const bloquear = email => adm(`/rest/v1/estac_acesso?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });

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
  const meu = await doc(eu.id);
  if (!meu || meu.papel !== 'master' || meu.ativo === false) return res.status(403).json({ erro: 'Somente o master pode cadastrar e alterar usuários.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const acao = body.acao;

  try {
    if (acao === 'criar') {
      const nome = String(body.nome || '').trim().slice(0, 60);
      let usuario = String(body.usuario || '').trim().toLowerCase();
      const senha = String(body.senha || '');
      if (!nome) return res.status(400).json({ erro: 'Informe o nome.' });
      if (!usuario.includes('@') && !/^[a-z0-9._-]{2,40}$/.test(usuario)) {
        return res.status(400).json({ erro: 'Usuário inválido: use só letras sem acento, números, ponto ou traço (ex.: gustavo).' });
      }
      if (senha.length < 8) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' });
      const email = usuario.includes('@') ? usuario : `${usuario}@${DOMINIO}`;

      let id, aviso = '';
      const c = await adm('/auth/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { nome, sistema: 'estacionamento' } }),
      });
      if (c.ok) id = c.j.id;
      else if (c.status === 422 || /already|registered|exists/i.test(JSON.stringify(c.j))) {
        const u = await acharPorEmail(email);
        if (!u) return res.status(409).json({ erro: 'Esse usuário já existe. Escolha outro.' });
        const ja = await doc(u.id);
        if (ja && ja.ativo !== false) return res.status(409).json({ erro: 'Esse usuário já está cadastrado no estacionamento.' });
        id = u.id;
        if (email.endsWith('@' + DOMINIO)) await adm(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ password: senha }) });
        else aviso = 'Funcionário cadastrado. Ele já tinha conta e continua com a senha que já usa.';
      } else {
        return res.status(502).json({ erro: (c.j && (c.j.msg || c.j.message || c.j.error_description)) || 'Não foi possível criar o login.' });
      }
      const l = await liberar(email);
      if (!l.ok) return res.status(502).json({ erro: 'Login criado, mas não foi possível liberar o acesso.' });
      const s = await salvarDoc(id, { nome, papel: 'func', ativo: true, login: usuario, email, criado: Date.now() });
      if (!s.ok) return res.status(502).json({ erro: 'Login criado, mas não foi possível salvar o funcionário.' });
      return res.status(200).json({ ok: true, id, aviso });
    }

    const id = String(body.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ erro: 'Usuário inválido.' });
    const alvo = await doc(id);
    if (!alvo) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    if (acao === 'senha') {
      const senha = String(body.senha || '');
      if (senha.length < 8) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' });
      if (!String(alvo.email || '').endsWith('@' + DOMINIO)) {
        return res.status(400).json({ erro: 'Esse usuário usa a conta própria (a mesma de outros sistemas). Ele troca a senha no botão "Senha".' });
      }
      const r = await adm(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ password: senha }) });
      if (!r.ok) return res.status(502).json({ erro: 'Não foi possível trocar a senha.' });
      return res.status(200).json({ ok: true });
    }

    if (acao === 'ativo') {
      if (id === eu.id) return res.status(400).json({ erro: 'Você não pode desativar o seu próprio usuário.' });
      const ativo = body.ativo === true;
      if (alvo.email) { const r = ativo ? await liberar(alvo.email) : await bloquear(alvo.email); if (!r.ok) return res.status(502).json({ erro: 'Não foi possível alterar o acesso.' }); }
      const s = await salvarDoc(id, { ...alvo, ativo });
      if (!s.ok) return res.status(502).json({ erro: 'Não foi possível salvar.' });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ erro: 'Ação inválida.' });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao falar com o banco de dados.' });
  }
}
