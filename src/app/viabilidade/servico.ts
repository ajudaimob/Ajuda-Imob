// Comunicação do app com Supabase (banco e storage) e com as funções /api/viabilidade/*.
import { supabase } from '../../lib/supabase';
import { codigoEstudo } from './estudo';
import type { LoteMapa } from './mapaLotes';
import type { DadosConsultaAmbiental, DadosConsultaViabilidade, DadosGeoportal, DadosMatricula, EstudoViabilidade, PesquisaMercado } from './tipos';

export type TipoDocumento = 'consulta' | 'ambiental' | 'matricula';
const BUCKET = 'viabilidade-docs';

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}

async function api<T>(rota: string, corpo: unknown): Promise<T> {
  const r = await fetch(`/api/viabilidade/${rota}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Erro ${r.status} em ${rota}`);
  return j as T;
}

export async function perfilUsuario() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data } = await supabase.from('profiles').select('nome, tipo_acesso, registro_profissional').eq('id', u.user.id).maybeSingle();
  return { id: u.user.id, nome: data?.nome || u.user.email || '', tipoAcesso: (data?.tipo_acesso || 'comum') as 'comum' | 'profissional', registro: data?.registro_profissional || '' };
}

/** Envia o PDF para o Storage e devolve uma URL assinada temporária para a IA ler. */
export async function enviarDocumento(arquivo: File, tipo: TipoDocumento, pasta: string) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Faça login para enviar documentos.');
  const caminho = `${u.user.id}/${pasta}/${tipo}.pdf`;
  const up = await supabase.storage.from(BUCKET).upload(caminho, arquivo, { upsert: true, contentType: 'application/pdf' });
  if (up.error) throw new Error(`Falha ao enviar ${tipo}: ${up.error.message}`);
  const s = await supabase.storage.from(BUCKET).createSignedUrl(caminho, 60 * 15);
  if (s.error || !s.data) throw new Error(`Falha ao gerar link do ${tipo}`);
  return { caminho, url: s.data.signedUrl };
}

export const extrairDocumentos = (arquivos: { tipo: TipoDocumento; url: string }[], ref?: string) =>
  api<{ consulta?: DadosConsultaViabilidade; ambiental?: DadosConsultaAmbiental; matricula?: DadosMatricula; erros: string[] }>('extrair', { arquivos, ref });

export const consultarGeoportal = (inscricao: string | string[]) =>
  api<DadosGeoportal>('geoportal', Array.isArray(inscricao) ? { inscricoes: inscricao } : { inscricao });

// mapa de lotes
export const loteNoPonto = (lon: number, lat: number) => api<{ lote: LoteMapa | null }>('mapa', { acao: 'ponto', lon, lat }).then((r) => r.lote);
export const buscarLotes = (texto: string) => api<{ lotes: LoteMapa[] }>('mapa', { acao: 'busca', texto }).then((r) => r.lotes);
export const zonaNoPonto = (lon: number, lat: number) => api<{ zona: { nome: string; descricao?: string; pavimentos?: number; taxaOcupacao?: string; caBasico?: number; caMaximo?: number } | null }>('mapa', { acao: 'zona', lon, lat }).then((r) => r.zona);

export const pesquisarMercado = (p: { endereco?: string; bairro?: string; centroide: { lon: number; lat: number }; tipos?: string[] }) =>
  api<PesquisaMercado>('mercado', { ...p, raioKm: 10 });

export const gerarParecer = (estudo: EstudoViabilidade) => api<{ parecer: Record<string, string>; origem: string; aviso?: string }>('parecer', { estudo });

// ---------------- banco ----------------
export interface LinhaViabilidade {
  id: string; numero: number; codigo: string; nome_estudo: string; solicitante: string; perfil: string;
  inscricao: string | null; endereco: string | null; status: string; dados: EstudoViabilidade; created_at: string;
}

/** Cria o registro e recebe o número sequencial do sistema (coluna identity no Postgres). */
export async function salvarNovo(estudo: EstudoViabilidade): Promise<EstudoViabilidade> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Faça login.');
  const { data, error } = await supabase.from('viabilidades').insert({
    user_id: u.user.id, nome_estudo: estudo.nomeEstudo, solicitante: estudo.solicitante, perfil: estudo.perfil,
    inscricao: estudo.consulta?.inscricaoImobiliaria || estudo.geoportal?.inscricao || null,
    endereco: estudo.consulta?.endereco || estudo.geoportal?.endereco || null, status: 'concluido', dados: estudo,
  }).select('id, numero, codigo').single();
  if (error) throw new Error(error.message);
  const final = { ...estudo, id: data.id, numero: data.numero, codigo: data.codigo || codigoEstudo(data.numero) };
  await supabase.from('viabilidades').update({ dados: final }).eq('id', data.id);
  return final;
}

export async function atualizar(estudo: EstudoViabilidade) {
  if (!estudo.id) return salvarNovo(estudo);
  const { error } = await supabase.from('viabilidades').update({ dados: estudo, nome_estudo: estudo.nomeEstudo, solicitante: estudo.solicitante, updated_at: new Date().toISOString() }).eq('id', estudo.id);
  if (error) throw new Error(error.message);
  return estudo;
}

export async function listar(): Promise<LinhaViabilidade[]> {
  const { data, error } = await supabase.from('viabilidades').select('id, numero, codigo, nome_estudo, solicitante, perfil, inscricao, endereco, status, created_at, dados').order('numero', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data || []) as LinhaViabilidade[];
}

export async function obter(id: string): Promise<EstudoViabilidade | null> {
  const { data, error } = await supabase.from('viabilidades').select('id, numero, codigo, dados').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...(data.dados as EstudoViabilidade), id: data.id, numero: data.numero, codigo: data.codigo } : null;
}
