-- =====================================================================
-- Ajuda Imob – Cadastro aberto com aprovação interna + estrutura de cobrança via PIX
-- Rode no SQL Editor do Supabase DEPOIS do VIABILIDADE_SUPABASE.sql.
-- Pode rodar mais de uma vez (idempotente).
--
-- Como funciona:
--   • Qualquer pessoa se cadastra (acesso comum ou arquiteto/engenheiro com CAU/CREA).
--   • A conta nasce "pendente" e só entra no sistema depois que um administrador aprova.
--   • O administrador decide o tipo de acesso (comum ou profissional) na tela Usuários.
--   • Quem já tinha conta antes deste script continua aprovado (nada muda para eles).
--   • A cobrança via PIX fica pronta, mas DESLIGADA (configuracoes.cobranca_pix_ativa = false).
-- =====================================================================

-- 1) Perfil: status do acesso, pedido feito no cadastro e dados de cobrança
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists nome text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists telefone text;
alter table public.profiles add column if not exists tipo_acesso text not null default 'comum';
alter table public.profiles add column if not exists registro_profissional text;
alter table public.profiles add column if not exists status_acesso text not null default 'pendente';
alter table public.profiles add column if not exists tipo_solicitado text not null default 'comum';
alter table public.profiles add column if not exists profissao text;              -- arquiteto | engenheiro
alter table public.profiles add column if not exists motivo_recusa text;
alter table public.profiles add column if not exists aprovado_em timestamptz;
alter table public.profiles add column if not exists aprovado_por uuid;
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists plano_id text;               -- plano vigente (cobrança)
alter table public.profiles add column if not exists acesso_ate timestamptz;      -- fim do período pago
alter table public.profiles add column if not exists creditos_estudos int not null default 0;

do $$ begin
  alter table public.profiles add constraint profiles_status_acesso_chk check (status_acesso in ('pendente', 'aprovado', 'recusado', 'suspenso'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_tipo_solicitado_chk check (tipo_solicitado in ('comum', 'profissional'));
exception when duplicate_object then null; end $$;

-- Quem já usa o sistema continua com acesso (só na primeira execução: marca a migração em configuracoes)
create table if not exists public.configuracoes (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz default now()
);
do $$
begin
  if not exists (select 1 from public.configuracoes where chave = 'migracao_acesso_v1') then
    begin
      insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;
    exception when others then
      raise notice 'Não foi possível criar perfis para contas antigas (%). Elas serão aprovadas ao primeiro login.', sqlerrm;
    end;
    update public.profiles set status_acesso = 'aprovado', aprovado_em = coalesce(aprovado_em, now());
    insert into public.configuracoes (chave, valor) values ('migracao_acesso_v1', jsonb_build_object('em', now(), 'contas_antigas_ate', now()));
  end if;
end $$;

insert into public.configuracoes (chave, valor) values ('cobranca_pix_ativa', 'false') on conflict (chave) do nothing;

-- 2) Ninguém muda o próprio status, tipo, admin ou cobrança pelo app: só admin (pelas funções abaixo) ou o servidor
create or replace function public.bloquear_auto_promocao() returns trigger language plpgsql as $$
begin
  -- liberado: servidor (service role), SQL Editor do Supabase (sem usuário logado) e funções de admin abaixo
  if auth.uid() is null or auth.role() = 'service_role' or coalesce(current_setting('app.admin_alterando', true), '') = 'sim' then
    return new;
  end if;
  new.tipo_acesso := old.tipo_acesso;
  new.status_acesso := old.status_acesso;
  new.is_admin := old.is_admin;
  new.aprovado_em := old.aprovado_em;
  new.aprovado_por := old.aprovado_por;
  new.plano_id := old.plano_id;
  new.acesso_ate := old.acesso_ate;
  new.creditos_estudos := old.creditos_estudos;
  return new;
end $$;
drop trigger if exists trg_bloquear_auto_promocao on public.profiles;
create trigger trg_bloquear_auto_promocao before update on public.profiles
  for each row execute function public.bloquear_auto_promocao();

create or replace function public.eh_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

alter table public.profiles enable row level security;
drop policy if exists "perfil_ler_proprio" on public.profiles;
create policy "perfil_ler_proprio" on public.profiles for select to authenticated using (id = auth.uid() or public.eh_admin());
drop policy if exists "perfil_editar_proprio" on public.profiles;
create policy "perfil_editar_proprio" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 3) Situação de quem está logado (cria o perfil "pendente" no primeiro login, com os dados do cadastro)
create or replace function public.meu_acesso() returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u auth.users%rowtype;
  p public.profiles%rowtype;
  md jsonb;
  corte timestamptz;
  pix boolean;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null then return jsonb_build_object('logado', false); end if;
  md := coalesce(u.raw_user_meta_data, '{}'::jsonb);
  select * into p from public.profiles where id = u.id;
  if p.id is null then
    select (valor->>'contas_antigas_ate')::timestamptz into corte from public.configuracoes where chave = 'migracao_acesso_v1';
    perform set_config('app.admin_alterando', 'sim', true);
    insert into public.profiles (id, nome, email, telefone, tipo_solicitado, profissao, registro_profissional, status_acesso, aprovado_em)
    values (u.id, md->>'nome', u.email, md->>'telefone',
            case when md->>'tipo_solicitado' = 'profissional' then 'profissional' else 'comum' end,
            md->>'profissao', md->>'registro_profissional',
            case when corte is not null and u.created_at <= corte then 'aprovado' else 'pendente' end,
            case when corte is not null and u.created_at <= corte then now() end)
    on conflict (id) do nothing;
    select * into p from public.profiles where id = u.id;
  end if;
  select coalesce((valor)::text::boolean, false) into pix from public.configuracoes where chave = 'cobranca_pix_ativa';
  return jsonb_build_object(
    'logado', true, 'status', p.status_acesso, 'tipo_acesso', p.tipo_acesso, 'tipo_solicitado', p.tipo_solicitado,
    'is_admin', p.is_admin, 'nome', coalesce(p.nome, md->>'nome'), 'motivo_recusa', p.motivo_recusa,
    'cobranca_pix_ativa', coalesce(pix, false), 'plano_id', p.plano_id, 'acesso_ate', p.acesso_ate, 'creditos_estudos', p.creditos_estudos,
    'pagamento_em_dia', (not coalesce(pix, false)) or p.is_admin or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_estudos > 0
  );
end $$;
grant execute on function public.meu_acesso() to authenticated;

-- 4) Administração de usuários (só para is_admin)
create or replace function public.admin_listar_usuarios() returns table (
  id uuid, email text, nome text, telefone text, criado_em timestamptz, status_acesso text, tipo_acesso text,
  tipo_solicitado text, profissao text, registro_profissional text, is_admin boolean, aprovado_em timestamptz,
  motivo_recusa text, acesso_ate timestamptz, creditos_estudos int, ultimo_login timestamptz
) language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  return query
    select u.id, u.email::text, coalesce(p.nome, u.raw_user_meta_data->>'nome'), coalesce(p.telefone, u.raw_user_meta_data->>'telefone'), u.created_at,
           coalesce(p.status_acesso, 'pendente'), coalesce(p.tipo_acesso, 'comum'),
           coalesce(p.tipo_solicitado, case when u.raw_user_meta_data->>'tipo_solicitado' = 'profissional' then 'profissional' else 'comum' end),
           coalesce(p.profissao, u.raw_user_meta_data->>'profissao'), coalesce(p.registro_profissional, u.raw_user_meta_data->>'registro_profissional'),
           coalesce(p.is_admin, false), p.aprovado_em, p.motivo_recusa, p.acesso_ate, coalesce(p.creditos_estudos, 0), u.last_sign_in_at
    from auth.users u left join public.profiles p on p.id = u.id
    order by (coalesce(p.status_acesso, 'pendente') = 'pendente') desc, u.created_at desc;
end $$;
grant execute on function public.admin_listar_usuarios() to authenticated;

create or replace function public.admin_definir_acesso(alvo uuid, novo_status text, novo_tipo text, registro text default null, motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare u auth.users%rowtype;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  if novo_status not in ('pendente', 'aprovado', 'recusado', 'suspenso') then raise exception 'Status inválido.'; end if;
  if novo_tipo not in ('comum', 'profissional') then raise exception 'Tipo inválido.'; end if;
  select * into u from auth.users where id = alvo;
  if u.id is null then raise exception 'Usuário não encontrado.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  insert into public.profiles (id, nome, email, telefone, tipo_solicitado, profissao, registro_profissional)
  values (u.id, u.raw_user_meta_data->>'nome', u.email, u.raw_user_meta_data->>'telefone',
          case when u.raw_user_meta_data->>'tipo_solicitado' = 'profissional' then 'profissional' else 'comum' end,
          u.raw_user_meta_data->>'profissao', u.raw_user_meta_data->>'registro_profissional')
  on conflict (id) do nothing;
  update public.profiles set
    status_acesso = novo_status, tipo_acesso = novo_tipo,
    registro_profissional = coalesce(nullif(registro, ''), registro_profissional),
    motivo_recusa = case when novo_status in ('recusado', 'suspenso') then motivo else null end,
    aprovado_em = case when novo_status = 'aprovado' then now() else aprovado_em end,
    aprovado_por = case when novo_status = 'aprovado' then auth.uid() else aprovado_por end
  where id = alvo;
end $$;
grant execute on function public.admin_definir_acesso(uuid, text, text, text, text) to authenticated;

-- 5) Cobrança via PIX (estrutura pronta; ligar com: update configuracoes set valor='true' where chave='cobranca_pix_ativa')
create table if not exists public.planos (
  id text primary key,                         -- ex.: 'estudo-avulso', 'mensal-comum', 'mensal-profissional'
  nome text not null,
  descricao text,
  publico text not null default 'todos' check (publico in ('todos', 'comum', 'profissional')),
  valor_centavos int not null check (valor_centavos > 0),
  dias_acesso int not null default 0,          -- assinatura: quantos dias de acesso o pagamento libera
  creditos_estudos int not null default 0,     -- avulso: quantos estudos o pagamento libera
  ativo boolean not null default true,
  ordem int not null default 0
);
insert into public.planos (id, nome, descricao, publico, valor_centavos, dias_acesso, creditos_estudos, ordem) values
  ('estudo-avulso', 'Estudo avulso', '1 estudo de viabilidade completo', 'todos', 9900, 0, 1, 1),
  ('mensal-comum', 'Mensal', 'Estudos ilimitados por 30 dias', 'comum', 29900, 30, 0, 2),
  ('mensal-profissional', 'Mensal profissional', 'Estudos ilimitados por 30 dias, com ajustes e parecer do profissional', 'profissional', 49900, 30, 0, 3)
on conflict (id) do nothing;   -- valores de exemplo: ajuste antes de ligar a cobrança

create table if not exists public.cobrancas (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references auth.users on delete cascade,
  plano_id text not null references public.planos,
  valor_centavos int not null,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'expirado', 'cancelado', 'estornado')),
  metodo text not null default 'pix',
  provedor text not null default 'mercadopago',
  provedor_id text unique,                     -- id do pagamento no Mercado Pago
  pix_copia_cola text,
  pix_qr_base64 text,
  expira_em timestamptz,
  pago_em timestamptz,
  bruto jsonb,                                 -- última resposta do provedor (auditoria)
  created_at timestamptz default now()
);
create index if not exists cobrancas_user_idx on public.cobrancas (user_id, created_at desc);

alter table public.planos enable row level security;
drop policy if exists "planos_ler" on public.planos;
create policy "planos_ler" on public.planos for select to authenticated using (ativo or public.eh_admin());
drop policy if exists "planos_admin" on public.planos;
create policy "planos_admin" on public.planos for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

alter table public.cobrancas enable row level security;
drop policy if exists "cobrancas_ler" on public.cobrancas;
create policy "cobrancas_ler" on public.cobrancas for select to authenticated using (user_id = auth.uid() or public.eh_admin());
-- inserir/atualizar cobranças: só o servidor (service role), nas funções api/pix/*

alter table public.configuracoes enable row level security;
drop policy if exists "config_ler" on public.configuracoes;
create policy "config_ler" on public.configuracoes for select to authenticated using (true);
drop policy if exists "config_admin" on public.configuracoes;
create policy "config_admin" on public.configuracoes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- Pagamento confirmado: libera os dias ou créditos do plano (chamada pelo webhook com service role)
create or replace function public.confirmar_cobranca(cobranca uuid) returns void language plpgsql security definer set search_path = public as $$
declare c public.cobrancas%rowtype; pl public.planos%rowtype;
begin
  select * into c from public.cobrancas where id = cobranca for update;
  if c.id is null or c.status = 'pago' then return; end if;
  select * into pl from public.planos where id = c.plano_id;
  update public.cobrancas set status = 'pago', pago_em = now() where id = c.id;
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set
    plano_id = pl.id,
    acesso_ate = case when pl.dias_acesso > 0 then greatest(coalesce(acesso_ate, now()), now()) + make_interval(days => pl.dias_acesso) else acesso_ate end,
    creditos_estudos = creditos_estudos + pl.creditos_estudos
  where id = c.user_id;
end $$;
revoke execute on function public.confirmar_cobranca(uuid) from public, anon, authenticated;
grant execute on function public.confirmar_cobranca(uuid) to service_role;

-- Um crédito avulso é consumido uma vez por estudo (o servidor chama com service role)
create table if not exists public.consumos_estudo (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references auth.users on delete cascade,
  ref text not null,
  created_at timestamptz default now(),
  unique (user_id, ref)
);
alter table public.consumos_estudo enable row level security;
drop policy if exists "consumos_ler" on public.consumos_estudo;
create policy "consumos_ler" on public.consumos_estudo for select to authenticated using (user_id = auth.uid() or public.eh_admin());

create or replace function public.consumir_credito_estudo(usuario uuid, referencia text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.consumos_estudo (user_id, ref) values (usuario, referencia) on conflict do nothing;
  if not found then return; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_estudos = creditos_estudos - 1 where id = usuario and creditos_estudos > 0;
  if not found then raise exception 'Sem créditos disponíveis.'; end if;
end $$;
revoke execute on function public.consumir_credito_estudo(uuid, text) from public, anon, authenticated;
grant execute on function public.consumir_credito_estudo(uuid, text) to service_role;

-- Permissões das tabelas (o RLS acima decide quais linhas cada um vê)
grant select, update on public.profiles to authenticated;
grant select on public.planos, public.cobrancas, public.consumos_estudo to authenticated;
grant select, update on public.configuracoes to authenticated;
grant all on public.profiles, public.planos, public.cobrancas, public.configuracoes, public.consumos_estudo to service_role;

-- 6) Defina você como administrador (troque o e-mail):
-- update public.profiles set is_admin = true, status_acesso = 'aprovado' where id = (select id from auth.users where email = 'SEU-EMAIL@exemplo.com');
