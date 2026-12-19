// Situação de acesso da conta logada (cadastro aberto com aprovação interna e, no futuro, cobrança via PIX).
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export interface Acesso {
  status: 'pendente' | 'aprovado' | 'recusado' | 'suspenso';
  tipo_acesso: 'comum' | 'profissional';
  tipo_solicitado: 'comum' | 'profissional';
  is_admin: boolean;
  nome?: string;
  motivo_recusa?: string;
  cobranca_pix_ativa: boolean;
  plano_id?: string;
  acesso_ate?: string;
  creditos_estudos: number;
  pagamento_em_dia: boolean;
  empresa_id?: string | null;
  empresa_nome?: string | null;
  equipe_id?: string | null;
  equipe_nome?: string | null;
  papel?: 'membro' | 'gestor_equipe' | 'gestor_empresa';
  isento?: boolean;
  teste_disponivel?: boolean;
  teste_ref?: string | null;
  creditos_avaliacoes?: number;
  teste_avaliacao_disponivel?: boolean;
  avaliacao_em_dia?: boolean;
  /** true quando o banco ainda não tem o script ACESSO_SUPABASE.sql (o sistema funciona como antes) */
  legado?: boolean;
}

const LEGADO: Acesso = { status: 'aprovado', tipo_acesso: 'comum', tipo_solicitado: 'comum', is_admin: false, cobranca_pix_ativa: false, creditos_estudos: 0, pagamento_em_dia: true, legado: true };

export async function carregarAcesso(): Promise<Acesso> {
  const { data, error } = await supabase.rpc('meu_acesso');
  if (error) {
    // função ainda não criada no banco: mantém o comportamento antigo em vez de travar todo mundo
    if (/meu_acesso|function|does not exist|schema cache/i.test(error.message)) return LEGADO;
    throw error;
  }
  return data as Acesso;
}

const ouvintes = new Set<() => void>();
export function recarregarAcesso() { ouvintes.forEach((f) => f()); }

export function useAcesso() {
  const { user } = useAuth();
  const [acesso, setAcesso] = useState<Acesso | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);
  useEffect(() => { const f = () => setVersao((v) => v + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  useEffect(() => {
    if (!user) { setAcesso(null); setCarregando(false); return; }
    let vivo = true;
    setCarregando(true);
    carregarAcesso().then((a) => vivo && setAcesso(a)).catch(() => vivo && setAcesso(LEGADO)).finally(() => vivo && setCarregando(false));
    return () => { vivo = false; };
  }, [user?.id, versao]);
  return { acesso, carregando };
}

export const formatarReais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
