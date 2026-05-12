import { createClient } from '@supabase/supabase-js';

// Valores placeholder para evitar erro quando as credenciais não estão configuradas
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDUxOTIwMDAsImV4cCI6MTk2MDc2ODAwMH0.placeholder';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// Tipos do banco de dados
export interface User {
  id: string;
  email: string;
  nome: string;
  telefone?: string;
  creci?: string;
  plano?: string;
  created_at: string;
}

export interface Avaliacao {
  id: string;
  user_id: string;
  endereco: string;
  cidade: string;
  valor: string;
  status: string;
  data: string;
  matricula: string;
  solicitante: string;
  created_at: string;
}

export interface Contrato {
  id: string;
  user_id: string;
  tipo: string;
  comprador?: string;
  vendedor?: string;
  locatario?: string;
  locador?: string;
  imovel: string;
  valor: string;
  comissao: string;
  status: string;
  data: string;
  created_at: string;
}
