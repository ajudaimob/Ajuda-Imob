// Utilidades compartilhadas pelas funções serverless do módulo de viabilidade.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';

export const MODELO = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export function cors(req: VercelRequest, res: VercelResponse): boolean {
  res.setHeader('Access-Control-Allow-Origin', process.env.VITE_APP_URL || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.status(200).end(); return true; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Método não permitido' }); return true; }
  return false;
}

/** Valida o token do Supabase enviado pelo app e devolve o usuário e o perfil. */
export async function usuarioAutenticado(req: VercelRequest) {
  const url = process.env.VITE_SUPABASE_URL, anon = process.env.VITE_SUPABASE_ANON_KEY;
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!url || !anon || !token) return null;
  const sb = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data } = await sb.auth.getUser(token);
  if (!data.user) return null;
  // cadastro aberto com aprovação interna: só contas aprovadas usam as funções do sistema
  const { data: acesso, error: erroAcesso } = await sb.rpc('meu_acesso');
  if (!erroAcesso && acesso && acesso.status !== 'aprovado') return null;
  const { data: perfil } = await sb.from('profiles').select('tipo_acesso, nome, registro_profissional').eq('id', data.user.id).maybeSingle();
  return { user: data.user, perfil, sb, acesso };
}

/** Cliente com service role (só no servidor): grava cobranças e consome créditos. */
export function supabaseServidor() {
  const url = process.env.VITE_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada na Vercel.');
  return createClient(url, chave, { auth: { persistSession: false } });
}

/**
 * Cobrança: quando ligada, cada estudo novo usa 1 crédito (isentos, assinantes e o master não pagam).
 * O crédito é usado uma vez por estudo (identificado por `ref`). Sem crédito, a primeira vez vira o
 * estudo teste grátis: roda inteiro, mas só para ver (não salva nem gera PDF até pagar).
 */
export async function verificarPagamento(u: NonNullable<Awaited<ReturnType<typeof usuarioAutenticado>>>, ref: string, tipo: 'estudo' | 'avaliacao' = 'estudo'): Promise<{ erro?: string; teste?: boolean }> {
  const a: any = u.acesso;
  // Controle de créditos vale com ou sem PIX: só isentos (master, "Não paga", domínio isento) passam direto.
  if (!a || a.is_admin || a.isento) return {};
  if (a.acesso_ate && new Date(a.acesso_ate) > new Date()) return {};
  const sb = supabaseServidor();
  const { data: ja } = await sb.from('consumos_estudo').select('id').eq('user_id', u.user.id).eq('ref', ref).maybeSingle();
  if (ja) return {};
  const ava = tipo === 'avaliacao';
  const creditos = ava ? a.creditos_avaliacoes : a.creditos_estudos;
  if (creditos > 0) {
    const { error } = await sb.rpc(ava ? 'consumir_credito_avaliacao' : 'consumir_credito_estudo', { usuario: u.user.id, referencia: ref });
    return error ? { erro: `Não foi possível usar o crédito: ${error.message}` } : {};
  }
  const pix = !!a.cobranca_pix_ativa;
  const testeRef = ava ? a.teste_avaliacao_ref : a.teste_ref;
  const testeLivre = ava ? a.teste_avaliacao_disponivel : a.teste_disponivel;
  if (testeRef && testeRef === ref) return { teste: true };   // outra etapa do mesmo teste
  if (testeLivre) {
    const { error } = await sb.from('profiles').update(ava ? { teste_avaliacao_usado: true, teste_avaliacao_ref: ref } : { teste_usado: true, teste_ref: ref }).eq('id', u.user.id);
    return error ? { erro: `Não foi possível iniciar o teste grátis: ${error.message}` } : { teste: true };
  }
  if (!pix) return { erro: ava
    ? 'Seus créditos de avaliação acabaram. Fale com o administrador do sistema para continuar.'
    : 'Seus créditos de viabilidade acabaram. Fale com o administrador do sistema para continuar.' };
  return { erro: ava
    ? 'Você não tem créditos de avaliação. Compre uma avaliação avulsa (R$ 100) ou um pacote em "Meu plano" e pague com PIX.'
    : 'Você não tem créditos de estudo. Compre uma viabilidade avulsa (R$ 150) ou um pacote em "Meu plano" e pague com PIX.' };
}

export function claude() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY não configurada na Vercel.');
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

/** Extrai o primeiro objeto/array JSON de uma resposta de texto do modelo. */
export function extrairJSON<T = any>(texto: string): T {
  const limpo = texto.replace(/```json|```/g, '');
  const i = Math.min(...['{', '['].map((c) => limpo.indexOf(c)).filter((x) => x >= 0));
  const fecha = limpo[i] === '[' ? ']' : '}';
  const j = limpo.lastIndexOf(fecha);
  return JSON.parse(limpo.slice(i, j + 1));
}

export function textoDaResposta(msg: Anthropic.Message): string {
  return msg.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n');
}
