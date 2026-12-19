// Avaliações: banco (tabela avaliacoes_imoveis), envio da matrícula, leitura e pesquisa de anúncios.
import { supabase } from '../../lib/supabase';
import { minhaMarca, temMarca } from '../viabilidade/marca';
import { enviarDocumento } from '../viabilidade/servico';
import type { PesquisaMercado } from '../viabilidade/tipos';
import type { Amostra, Avaliacao, ResumoAvaliacao } from './tipos';

async function api<T>(rota: string, corpo: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(`/api/viabilidade/${rota}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Erro ${r.status} em ${rota}`);
  return j as T;
}

/** Envia a matrícula e lê os dados (área privativa, proprietários, ônus…). */
export async function lerMatricula(arquivo: File, pasta: string) {
  const env = await enviarDocumento(arquivo, 'matricula', pasta);
  const r = await api<{ matricula?: Avaliacao['matricula']; teste?: boolean }>('extrair', { arquivos: [{ tipo: 'matricula', url: env.url }], ref: pasta, modo: 'avaliacao' });
  return { matricula: r.matricula, teste: !!r.teste, caminho: env.caminho };
}

export async function pesquisarComparaveis(a: Avaliacao, ref: string): Promise<{ amostras: Amostra[]; dataPesquisa: string; teste: boolean }> {
  const im = a.imovel;
  const r = await api<PesquisaMercado & { teste?: boolean }>('avaliacao', {
    ref, tipo: im.tipo, endereco: [im.endereco, im.complemento].filter(Boolean).join(' '), bairro: im.bairro, cidade: im.cidade,
    area: im.area, dormitorios: im.dormitorios, vagas: im.vagas, padrao: im.padrao, centroide: a.localizacao, raioKm: a.raioKm,
  });
  return { amostras: r.anuncios.map((x, i) => ({ ...x, id: `p${i + 1}` })), dataPesquisa: r.dataPesquisa, teste: !!r.teste };
}

export const tituloAvaliacao = (a: Avaliacao) =>
  `${a.imovel.tipo.charAt(0).toUpperCase()}${a.imovel.tipo.slice(1)} ${[a.imovel.endereco, a.imovel.complemento].filter(Boolean).join(', ')}${a.imovel.bairro ? ` – ${a.imovel.bairro}` : ''}`;

export function resumoAvaliacao(a: Avaliacao): ResumoAvaliacao {
  return { tipo: a.imovel.tipo, bairro: a.imovel.bairro, area: a.imovel.area, valor: a.valorAvaliador || a.resultado?.valorMercado, grau: a.resultado?.grauFundamentacao, amostras: a.resultado?.amostrasUsadas };
}

export async function salvarNova(original: Avaliacao, consumoRef?: string): Promise<Avaliacao> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Faça login.');
  const marca = original.marca || await minhaMarca().catch(() => null);
  const { modoTeste: _t, ...semTeste } = original;
  const a: Avaliacao = temMarca(marca) ? { ...semTeste, marca } : semTeste;
  const { data, error } = await supabase.from('avaliacoes_imoveis').insert({
    user_id: u.user.id, titulo: tituloAvaliacao(a), solicitante: a.solicitante.nome, endereco: a.imovel.endereco, modelo: a.modelo,
    dados: a, resumo: resumoAvaliacao(a), ...(consumoRef ? { consumo_ref: consumoRef } : {}),
  }).select('id, numero, codigo').single();
  if (error) {
    if (/avaliacoes_imoveis/i.test(error.message) && /exist/i.test(error.message)) throw new Error('O banco ainda não tem a tabela de avaliações. Rode o AVALIACAO_SUPABASE.sql no Supabase.');
    throw new Error(/row-level security|policy/i.test(error.message) ? 'Para salvar esta avaliação é preciso ter crédito. Compre um avulso ou um pacote em "Meu plano".' : error.message);
  }
  const final: Avaliacao = { ...a, id: data.id, numero: data.numero, codigo: data.codigo };
  await supabase.from('avaliacoes_imoveis').update({ dados: final }).eq('id', data.id);
  return final;
}

export async function atualizarAvaliacao(a: Avaliacao & { somenteLeitura?: boolean }) {
  const { somenteLeitura: _s, ...limpo } = a;
  if (!limpo.id) return salvarNova(limpo);
  const { error } = await supabase.from('avaliacoes_imoveis').update({ dados: limpo, resumo: resumoAvaliacao(limpo), titulo: tituloAvaliacao(limpo), solicitante: limpo.solicitante.nome, modelo: limpo.modelo, updated_at: new Date().toISOString() }).eq('id', limpo.id);
  if (error) throw new Error(error.message);
  return limpo;
}

export async function obterAvaliacao(id: string): Promise<(Avaliacao & { somenteLeitura?: boolean }) | null> {
  const { data, error } = await supabase.from('avaliacoes_imoveis').select('id, numero, codigo, dados, user_id').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { data: u } = await supabase.auth.getUser();
  return { ...(data.dados as Avaliacao), id: data.id, numero: data.numero, codigo: data.codigo, somenteLeitura: !!u.user && data.user_id !== u.user.id };
}

export async function excluirAvaliacao(id: string) {
  const { data, error } = await supabase.from('avaliacoes_imoveis').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Só o master pode excluir avaliações.');
}

export interface LinhaAvaliacao {
  id: string; numero: number; codigo: string; titulo: string; solicitante: string; endereco: string | null; modelo: string;
  created_at: string; resumo: ResumoAvaliacao | null; user_id: string; autor_nome: string | null; autor_email: string; meu: boolean;
}
export async function avaliacoesVisiveis(escopo: 'meus' | 'equipe' | 'todos', limite = 100): Promise<LinhaAvaliacao[]> {
  const { data, error } = await supabase.rpc('avaliacoes_visiveis', { escopo, limite });
  if (error) throw new Error(/avaliacoes_visiveis|function/i.test(error.message) ? 'O banco ainda não tem o módulo de avaliações (AVALIACAO_SUPABASE.sql).' : error.message);
  return (data || []) as LinhaAvaliacao[];
}

// avaliação teste grátis: fica só neste navegador até usar um crédito
const CHAVE_TESTE = 'avaliacao-teste';
export function guardarTeste(a: Avaliacao) { try { localStorage.setItem(CHAVE_TESTE, JSON.stringify(a)); } catch { /* sem espaço: segue só em memória */ } }
export function lerTeste(): Avaliacao | null { try { return JSON.parse(localStorage.getItem(CHAVE_TESTE) || 'null'); } catch { return null; } }
export async function liberarTeste(a: Avaliacao): Promise<Avaliacao> {
  const { data: ref, error } = await supabase.rpc('usar_credito_avaliacao');
  if (error) throw new Error(error.message);
  const salva = await salvarNova(a, String(ref));
  try { localStorage.removeItem(CHAVE_TESTE); } catch { /* nada */ }
  return salva;
}

/** Foto enviada: reduz para no máximo 1400 px e JPEG (cabe no banco e no PDF). */
export async function prepararFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Foto inválida.')); i.src = url; });
    const f = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}
