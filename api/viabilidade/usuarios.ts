// Master: cadastra um usuário já aprovado (ligado a empresa/equipe) e gera o link para ele criar a senha.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cors, usuarioAutenticado, supabaseServidor } from '../_lib/comum.js';

const PAPEIS = ['membro', 'gestor_equipe', 'gestor_empresa'];

async function linkDeSenha(sb: ReturnType<typeof supabaseServidor>, email: string, origem: string) {
  const { data, error } = await sb.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: `${origem}/redefinir-senha` } });
  if (error) throw new Error(`Não foi possível gerar o link: ${error.message}`);
  return data.properties?.action_link as string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  try {
    const u = await usuarioAutenticado(req);
    if (!u || !(u.acesso as any)?.is_admin) return res.status(403).json({ error: 'Apenas o administrador master pode cadastrar usuários.' });
    const b = req.body || {};
    const origem = String(b.origem || process.env.VITE_APP_URL || 'https://viabilidades.ajudaimob.com.br').replace(/\/$/, '');
    const sb = supabaseServidor();
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Informe um e-mail válido.' });

    // só gera um novo link de acesso para quem já tem conta
    if (b.acao === 'link') return res.json({ link: await linkDeSenha(sb, email, origem) });

    const nome = String(b.nome || '').trim();
    if (!nome) return res.status(400).json({ error: 'Informe o nome.' });
    const tipo = b.tipo === 'profissional' ? 'profissional' : 'comum';
    const empresa = b.empresa_id || null, equipe = empresa ? b.equipe_id || null : null;
    let papel = PAPEIS.includes(b.papel) ? b.papel : 'membro';
    if (!empresa) papel = 'membro';
    if (papel === 'gestor_equipe' && !equipe) return res.status(400).json({ error: 'Gestor de equipe precisa estar numa equipe.' });
    if (equipe) {
      const { data: q } = await sb.from('equipes').select('id').eq('id', equipe).eq('empresa_id', empresa).maybeSingle();
      if (!q) return res.status(400).json({ error: 'A equipe escolhida não é desta empresa.' });
    }
    const meta = { nome, telefone: b.telefone || null, tipo_solicitado: tipo, profissao: b.profissao || null, registro_profissional: b.registro || null };
    const { data: criado, error } = await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) return res.status(409).json({ error: 'Já existe uma conta com este e-mail. Procure a pessoa na lista e use "Link de acesso".' });
      throw error;
    }
    const id = criado.user!.id;
    const { error: e2 } = await sb.from('profiles').upsert({
      id, nome, email, telefone: meta.telefone, tipo_solicitado: tipo, tipo_acesso: tipo, profissao: meta.profissao, registro_profissional: meta.registro_profissional,
      status_acesso: 'aprovado', aprovado_em: new Date().toISOString(), aprovado_por: u.user.id,
      empresa_id: empresa, equipe_id: equipe, papel, isento_cobranca: !!b.isento,
      creditos_estudos: b.isento ? 0 : Math.max(0, Math.trunc(Number(b.creditos_estudos) || 0)),
      creditos_avaliacoes: b.isento ? 0 : Math.max(0, Math.trunc(Number(b.creditos_avaliacoes) || 0)),
    });
    if (e2) throw new Error(`Conta criada, mas o perfil não foi salvo: ${e2.message}`);
    return res.json({ id, link: await linkDeSenha(sb, email, origem) });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || 'Erro ao cadastrar.' });
  }
}
