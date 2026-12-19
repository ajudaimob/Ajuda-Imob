// Comunicação do app com Supabase (banco e storage) e com as funções /api/viabilidade/*.
import { supabase } from '../../lib/supabase';
import { codigoEstudo } from './estudo';
import { minhaMarca, temMarca } from './marca';
import { interpretarIdeiaRegras, type IdeiaProjeto } from './ideia';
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
  api<{ consulta?: DadosConsultaViabilidade; ambiental?: DadosConsultaAmbiental; matricula?: DadosMatricula; erros: string[]; teste?: boolean }>('extrair', { arquivos, ref });

/** Entende a ideia do solicitante (IA no servidor; sem conexão, regras locais). */
export const interpretarIdeia = (texto: string) => api<IdeiaProjeto>('ideia', { texto }).catch(() => interpretarIdeiaRegras(texto));

export const consultarGeoportal = (inscricao: string | string[], poligonos?: Record<string, [number, number][][]>) =>
  api<DadosGeoportal>('geoportal', { ...(Array.isArray(inscricao) ? { inscricoes: inscricao } : { inscricao }), poligonos });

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

/** Resumo leve gravado junto do estudo (para o painel não precisar carregar o estudo inteiro). */
export interface ResumoEstudo {
  bairro?: string; zona?: string; area?: number; lotes?: number;
  cenario?: string; pavimentos?: number; areaConstruida?: number; outorga?: number; vgv?: number; margem?: number;
  comParecerProfissional?: boolean; responsavel?: string;
  orcamentos?: { codigo: string; criadoEm: string; cenario: string; padrao: string; total: number; lucro?: number; margem?: number }[];
}
export function resumoEstudo(e: EstudoViabilidade): ResumoEstudo {
  const r = e.resultado;
  const rec = r?.cenarios.find((c) => c.id === r.recomendado);
  const valores = e.opcoes?.incluirValores !== false;
  return {
    bairro: e.geoportal?.bairro || e.consulta?.distrito, zona: r?.zonaPrincipal?.nome, area: r?.areaReferencia, lotes: e.lotes?.length || 1,
    cenario: rec?.nome, pavimentos: rec?.pavimentos, areaConstruida: rec?.areaConstruidaTotal, outorga: rec?.outorga.valor,
    vgv: valores ? rec?.financeiro.vgv : undefined, margem: valores ? rec?.financeiro.margem : undefined,
    comParecerProfissional: !!(e.notasProfissional && e.notasProfissional.trim()), responsavel: e.responsavelTecnico?.nome,
    orcamentos: (e.orcamentos || []).map((o) => ({ codigo: o.codigo, criadoEm: o.criadoEm, cenario: o.resumo.cenario, padrao: o.resumo.padrao, total: o.resumo.total, lucro: o.resumo.lucro, margem: o.resumo.margem })),
  };
}

/** Cria o registro e recebe o número sequencial do sistema (coluna identity no Postgres). */
export async function salvarNovo(estudoOriginal: EstudoViabilidade, consumoRef?: string): Promise<EstudoViabilidade> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Faça login.');
  // a marca e a assinatura de quem fez ficam copiadas no estudo (o PDF sai igual mesmo se a marca mudar depois)
  const marca = estudoOriginal.marca || await minhaMarca().catch(() => null);
  const estudo: EstudoViabilidade = temMarca(marca) ? { ...estudoOriginal, marca } : estudoOriginal;
  const { data, error } = await supabase.from('viabilidades').insert({
    user_id: u.user.id, nome_estudo: estudo.nomeEstudo, solicitante: estudo.solicitante, perfil: estudo.perfil,
    inscricao: estudo.consulta?.inscricaoImobiliaria || estudo.geoportal?.inscricao || null,
    endereco: estudo.consulta?.endereco || estudo.geoportal?.endereco || null, status: 'concluido', dados: estudo, resumo: resumoEstudo(estudo), ...(consumoRef ? { consumo_ref: consumoRef } : {}),
  }).select('id, numero, codigo').single();
  if (error) throw new Error(/row-level security|policy/i.test(error.message) ? 'Para salvar este estudo é preciso ter crédito. Compre um estudo avulso ou um pacote em "Meu plano".' : error.message);
  const final = { ...estudo, id: data.id, numero: data.numero, codigo: data.codigo || codigoEstudo(data.numero) };
  await supabase.from('viabilidades').update({ dados: final }).eq('id', data.id);
  return final;
}

export async function atualizar(estudoComFlag: EstudoViabilidade) {
  const { somenteLeitura: _sl, ...estudo } = estudoComFlag as EstudoViabilidade & { somenteLeitura?: boolean };
  if (!estudo.id) return salvarNovo(estudo);
  const { error } = await supabase.from('viabilidades').update({ dados: estudo, resumo: resumoEstudo(estudo), nome_estudo: estudo.nomeEstudo, solicitante: estudo.solicitante, updated_at: new Date().toISOString() }).eq('id', estudo.id);
  if (error) throw new Error(error.message);
  return estudo;
}

/** Exclui um estudo (só o master consegue: regra no banco). */
export async function excluir(id: string) {
  const { data, error } = await supabase.from('viabilidades').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Só o master pode excluir estudos.');
}

export async function listar(): Promise<LinhaViabilidade[]> {
  const { data, error } = await supabase.from('viabilidades').select('id, numero, codigo, nome_estudo, solicitante, perfil, inscricao, endereco, status, created_at, dados').order('numero', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data || []) as LinhaViabilidade[];
}

export interface LinhaResumo {
  id: string; numero: number; codigo: string; nome_estudo: string; solicitante: string; perfil: string;
  endereco: string | null; created_at: string; resumo: ResumoEstudo | null;
}
/** Estudos do usuário logado, só com o resumo (rápido para o painel). */
export async function listarResumo(limite = 50): Promise<LinhaResumo[]> {
  const { data: u } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('viabilidades').select('id, numero, codigo, nome_estudo, solicitante, perfil, endereco, created_at, resumo')
    .eq('user_id', u.user?.id || '').order('numero', { ascending: false }).limit(limite);
  if (error) throw new Error(error.message);
  return (data || []) as LinhaResumo[];
}

// ---- estudo teste (antes de pagar): fica só neste navegador até ser liberado com um crédito
const CHAVE_TESTE = 'viabilidade-teste';
export function guardarEstudoTeste(e: EstudoViabilidade) { try { localStorage.setItem(CHAVE_TESTE, JSON.stringify(e)); } catch { /* sem armazenamento */ } }
export function lerEstudoTeste(): EstudoViabilidade | null { try { return JSON.parse(localStorage.getItem(CHAVE_TESTE) || 'null'); } catch { return null; } }
export function apagarEstudoTeste() { try { localStorage.removeItem(CHAVE_TESTE); } catch { /* nada */ } }
/** Usa 1 crédito e salva o estudo teste de verdade (com número). */
export async function liberarEstudoTeste(e: EstudoViabilidade): Promise<EstudoViabilidade> {
  const { data: ref, error } = await supabase.rpc('usar_credito_estudo');
  if (error) throw new Error(error.message);
  const { modoTeste: _m, ...limpo } = e as EstudoViabilidade & { modoTeste?: boolean };
  const salvo = await salvarNovo(limpo as EstudoViabilidade, String(ref));
  apagarEstudoTeste();
  return salvo;
}

export async function obter(id: string): Promise<(EstudoViabilidade & { somenteLeitura?: boolean }) | null> {
  const { data, error } = await supabase.from('viabilidades').select('id, numero, codigo, dados, user_id').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { data: u } = await supabase.auth.getUser();
  // gestores e o administrador abrem estudos de outras pessoas só para consulta
  return { ...(data.dados as EstudoViabilidade), id: data.id, numero: data.numero, codigo: data.codigo, somenteLeitura: !!u.user && data.user_id !== u.user.id };
}

export interface LinhaVisivel extends LinhaResumo { user_id: string; autor_nome: string | null; autor_email: string; empresa_nome: string | null; equipe_nome: string | null; meu: boolean }
/** Estudos que posso ver: 'meus', 'equipe' (das pessoas que eu gerencio) ou 'todos'. */
export async function estudosVisiveis(escopo: 'meus' | 'equipe' | 'todos', limite = 100): Promise<LinhaVisivel[]> {
  const { data, error } = await supabase.rpc('estudos_visiveis', { escopo, limite });
  if (error) {
    // banco ainda sem o script de equipes: cai na lista antiga (só os meus)
    if (/estudos_visiveis|function/i.test(error.message)) return escopo === 'equipe' ? [] : (await listarResumo(limite)).map((l) => ({ ...l, user_id: '', autor_nome: null, autor_email: '', empresa_nome: null, equipe_nome: null, meu: true }));
    throw new Error(error.message);
  }
  return (data || []) as LinhaVisivel[];
}
