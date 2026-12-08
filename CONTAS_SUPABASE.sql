-- =====================================================================
-- Ajuste de contas André e Maristela — tabelas no Supabase (mesmo projeto do Frota)
-- Tabelas separadas (prefixo contas_). Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists public.contas_usuarios (
  email   text primary key,
  nome    text not null default '',
  papel   text not null check (papel in ('master', 'leitor')),
  contas  bigint[] not null default '{}',
  ativo   boolean not null default true,
  criado  timestamptz not null default now()
);

create table if not exists public.contas_contas (
  id      bigint generated always as identity primary key,
  nome    text not null,
  taxa    numeric(7,4) not null check (taxa >= 0 and taxa <= 100),
  criado  timestamptz not null default now()
);

create table if not exists public.contas_lancamentos (
  id        bigint generated always as identity primary key,
  conta_id  bigint not null references public.contas_contas(id) on delete cascade,
  tipo      text not null check (tipo in ('entrada', 'abatimento')),
  data      date not null,
  centavos  bigint not null check (centavos > 0),
  descricao text not null default '',
  forma     text not null default '',
  criado    timestamptz not null default now()
);
create index if not exists contas_lancamentos_conta on public.contas_lancamentos(conta_id, data);

-- Quem está logado (e-mail do login do Supabase Auth)
create or replace function public.contas_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.contas_eh_master() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contas_usuarios
                 where email = public.contas_email() and papel = 'master' and ativo);
$$;

create or replace function public.contas_pode_ver(cid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contas_usuarios
                 where email = public.contas_email() and ativo
                   and (papel = 'master' or cid = any(contas)));
$$;

revoke all on function public.contas_eh_master() from public, anon;
revoke all on function public.contas_pode_ver(bigint) from public, anon;
grant execute on function public.contas_eh_master() to authenticated;
grant execute on function public.contas_pode_ver(bigint) to authenticated;

alter table public.contas_usuarios    enable row level security;
alter table public.contas_contas      enable row level security;
alter table public.contas_lancamentos enable row level security;

-- Usuários: cada um lê o próprio cadastro; o master lê e altera todos
drop policy if exists "contas_usuarios_ler" on public.contas_usuarios;
drop policy if exists "contas_usuarios_master" on public.contas_usuarios;
create policy "contas_usuarios_ler" on public.contas_usuarios for select to authenticated
  using (email = public.contas_email() or public.contas_eh_master());
create policy "contas_usuarios_master" on public.contas_usuarios for all to authenticated
  using (public.contas_eh_master()) with check (public.contas_eh_master());

-- Contas: o leitor vê só as contas liberadas para ele; só o master altera
drop policy if exists "contas_contas_ler" on public.contas_contas;
drop policy if exists "contas_contas_master" on public.contas_contas;
create policy "contas_contas_ler" on public.contas_contas for select to authenticated
  using (public.contas_pode_ver(id));
create policy "contas_contas_master" on public.contas_contas for all to authenticated
  using (public.contas_eh_master()) with check (public.contas_eh_master());

-- Lançamentos: idem
drop policy if exists "contas_lanc_ler" on public.contas_lancamentos;
drop policy if exists "contas_lanc_master" on public.contas_lancamentos;
create policy "contas_lanc_ler" on public.contas_lancamentos for select to authenticated
  using (public.contas_pode_ver(conta_id));
create policy "contas_lanc_master" on public.contas_lancamentos for all to authenticated
  using (public.contas_eh_master()) with check (public.contas_eh_master());

revoke all on public.contas_usuarios, public.contas_contas, public.contas_lancamentos from anon;
grant select, insert, update, delete on public.contas_usuarios, public.contas_contas, public.contas_lancamentos to authenticated;

-- Master: André (mesmo login do Frota / Estacionamento)
insert into public.contas_usuarios (email, nome, papel)
values ('andre@scimoveis.com.br', 'André', 'master')
on conflict (email) do update set papel = 'master', ativo = true;

-- Dados atuais (só entram se ainda não houver nenhuma conta)
do $$
declare a1 bigint; a2 bigint; a3 bigint;
begin
  if exists (select 1 from public.contas_contas) then return; end if;
  insert into public.contas_contas (nome, taxa) values ('Aporte 01', 1.5) returning id into a1;
  insert into public.contas_contas (nome, taxa) values ('Aporte 02', 1.5) returning id into a2;
  insert into public.contas_contas (nome, taxa) values ('Aporte 03', 1.5) returning id into a3;
  insert into public.contas_lancamentos (conta_id, tipo, data, centavos, descricao, forma) values
    (a1, 'entrada',    '2025-09-30', 14000000, 'Entrada inicial', ''),
    (a1, 'abatimento', '2026-06-30',  3000000, 'PRIME Studios', 'Compra'),
    (a1, 'abatimento', '2026-12-08',  3213200, 'Altis – unidade 313', 'Compra'),
    (a2, 'entrada',    '2026-04-20', 45000000, 'Entrada inicial', ''),
    (a3, 'entrada',    '2026-11-18',  1500000, 'Valor recebido', ''),
    (a3, 'entrada',    '2026-11-18',   600000, 'Valor recebido', ''),
    (a3, 'entrada',    '2026-11-19',  1500000, 'Valor recebido', ''),
    (a3, 'entrada',    '2026-11-19',   790500, 'Valor recebido', '');
end $$;
