-- =====================================================================
-- Estacionamento (ajudaimob.com.br/estacionamento) — tabelas no Supabase
-- Rode este arquivo inteiro no SQL Editor do Supabase (projeto do Frota).
-- Pode rodar mais de uma vez sem problema. Não mexe nas tabelas do Frota.
-- =====================================================================

-- 1) Contas (e-mails) liberadas para usar o sistema do estacionamento
create table if not exists public.estac_acesso (
  email text primary key,
  criado_em timestamptz not null default now()
);
alter table public.estac_acesso enable row level security;
drop policy if exists "estac_acesso_ler_proprio" on public.estac_acesso;
create policy "estac_acesso_ler_proprio" on public.estac_acesso
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create or replace function public.estac_tem_acesso()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.estac_acesso
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.estac_tem_acesso() from public, anon;
grant execute on function public.estac_tem_acesso() to authenticated;

-- 2) Dados do sistema (carros, lavações, usuários do balcão, despesas, ajustes)
create table if not exists public.estac_docs (
  path text primary key,
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists estac_docs_col_idx on public.estac_docs (col);
alter table public.estac_docs enable row level security;
drop policy if exists "estac_docs_liberados" on public.estac_docs;
create policy "estac_docs_liberados" on public.estac_docs
  for all to authenticated
  using (public.estac_tem_acesso())
  with check (public.estac_tem_acesso());

create or replace function public.estac_touch()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists estac_docs_touch on public.estac_docs;
create trigger estac_docs_touch before update on public.estac_docs
  for each row execute function public.estac_touch();

-- Atualiza só alguns campos de um registro (usado na saída do carro, por exemplo)
create or replace function public.estac_merge(p text, patch jsonb)
returns boolean language plpgsql security invoker set search_path = public as $$
begin
  update public.estac_docs set data = data || patch where path = p;
  return found;
end $$;
revoke all on function public.estac_merge(text, jsonb) from public, anon;
grant execute on function public.estac_merge(text, jsonb) to authenticated;

-- 3) Atualização ao vivo entre os celulares
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'estac_docs'
  ) then
    alter publication supabase_realtime add table public.estac_docs;
  end if;
end $$;

-- 4) Libere a conta do estacionamento
-- Troque o e-mail abaixo pelo e-mail da conta que você criou em Authentication > Users.
insert into public.estac_acesso (email) values ('TROQUE-PELO-EMAIL@exemplo.com')
on conflict do nothing;
