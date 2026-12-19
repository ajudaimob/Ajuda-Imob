-- =====================================================================
-- Módulo Avaliação (PTAM / laudo NBR 14653) – rodar no SQL Editor do Supabase
-- (tabela avaliacoes_imoveis: a tabela "avaliacoes" é do Ajuda Imob antigo e não é usada aqui)
-- Depende de VIABILIDADE_SUPABASE.sql e ACESSO_SUPABASE.sql (empresas, equipes, créditos).
-- =====================================================================

-- limpeza de uma tentativa anterior que apontava para a tabela antiga
drop trigger if exists trg_codigo_avaliacao on public.avaliacoes;
drop trigger if exists trg_carimbar_avaliacao on public.avaliacoes;

create table if not exists public.avaliacoes_imoveis (
  id uuid default gen_random_uuid() primary key,
  numero bigint generated always as identity unique,
  codigo text unique,
  user_id uuid references auth.users on delete cascade not null,
  empresa_id uuid references public.empresas on delete set null,
  equipe_id uuid references public.equipes on delete set null,
  titulo text not null,
  solicitante text not null,
  endereco text,
  modelo text not null default 'ptam' check (modelo in ('ptam', 'laudo')),
  consumo_ref text,
  resumo jsonb,
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.definir_codigo_avaliacao() returns trigger language plpgsql as $$
begin
  new.codigo := 'AVA-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(new.numero::text, 6, '0');
  return new;
end $$;
drop trigger if exists trg_codigo_avaliacao on public.avaliacoes_imoveis;
create trigger trg_codigo_avaliacao before insert on public.avaliacoes_imoveis for each row execute function public.definir_codigo_avaliacao();

-- empresa/equipe de quem fez (mesma regra dos estudos)
drop trigger if exists trg_carimbar_avaliacao on public.avaliacoes_imoveis;
create trigger trg_carimbar_avaliacao before insert or update on public.avaliacoes_imoveis for each row execute function public.carimbar_estudo();

create index if not exists avaliacoes_imoveis_user_idx on public.avaliacoes_imoveis (user_id, numero desc);
create index if not exists avaliacoes_imoveis_empresa_idx on public.avaliacoes_imoveis (empresa_id, equipe_id);
create unique index if not exists avaliacoes_imoveis_consumo_unico on public.avaliacoes_imoveis (user_id, consumo_ref) where consumo_ref is not null;

alter table public.avaliacoes_imoveis enable row level security;
drop policy if exists "ver avaliacoes" on public.avaliacoes_imoveis;
create policy "ver avaliacoes" on public.avaliacoes_imoveis for select to authenticated using (public.pode_ver_estudo(user_id, empresa_id, equipe_id));
drop policy if exists "criar avaliacoes" on public.avaliacoes_imoveis;
create policy "criar avaliacoes" on public.avaliacoes_imoveis for insert to authenticated with check (auth.uid() = user_id and public.pode_salvar_estudo(consumo_ref));
drop policy if exists "editar proprias avaliacoes" on public.avaliacoes_imoveis;
create policy "editar proprias avaliacoes" on public.avaliacoes_imoveis for update to authenticated using (auth.uid() = user_id);
drop policy if exists "so master apaga avaliacoes" on public.avaliacoes_imoveis;
create policy "so master apaga avaliacoes" on public.avaliacoes_imoveis for delete to authenticated using (public.eh_admin());
grant select, insert, update, delete on public.avaliacoes_imoveis to authenticated;
grant all on public.avaliacoes_imoveis to service_role;

-- Lista para as telas (mesmos escopos dos estudos)
create or replace function public.avaliacoes_visiveis(escopo text default 'todos', limite int default 100) returns table (
  id uuid, numero bigint, codigo text, titulo text, solicitante text, endereco text, modelo text, created_at timestamptz, resumo jsonb,
  user_id uuid, autor_nome text, autor_email text, meu boolean
) language plpgsql stable security definer set search_path = public as $$
begin
  return query
    select a.id, a.numero, a.codigo, a.titulo, a.solicitante, a.endereco, a.modelo, a.created_at, a.resumo,
           a.user_id, coalesce(p.nome, u.raw_user_meta_data->>'nome'), u.email::text, a.user_id = auth.uid()
    from public.avaliacoes_imoveis a
    join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    where public.pode_ver_estudo(a.user_id, a.empresa_id, a.equipe_id)
      and (escopo = 'todos' or (escopo = 'meus' and a.user_id = auth.uid()) or (escopo = 'equipe' and a.user_id <> auth.uid()))
    order by a.numero desc
    limit least(greatest(limite, 1), 500);
end $$;
grant execute on function public.avaliacoes_visiveis(text, int) to authenticated;
