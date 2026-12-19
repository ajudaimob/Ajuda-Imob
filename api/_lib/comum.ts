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
  const { data: perfil } = await sb.from('profiles').select('tipo_acesso, nome, registro_profissional').eq('id', data.user.id).maybeSingle();
  return { user: data.user, perfil, sb };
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
