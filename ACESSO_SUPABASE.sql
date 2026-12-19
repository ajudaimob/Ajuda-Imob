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
--   • Empresas e equipes: cada usuário vê só os próprios estudos; o gestor da equipe vê os da equipe,
--     o gestor da empresa vê os da empresa e o administrador master vê todos.
--   • Cada empresa tem um código de convite: quem se cadastra com ele já fica ligado à empresa.
-- =====================================================================

-- 0) Empresas (clientes do sistema) e equipes dentro de cada empresa
create table if not exists public.empresas (
  id uuid default gen_random_uuid() primary key,
  nome text not null,
  codigo_convite text unique not null default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  ativa boolean not null default true,
  created_at timestamptz default now()
);
create table if not exists public.equipes (
  id uuid default gen_random_uuid() primary key,
  empresa_id uuid not null references public.empresas on delete cascade,
  nome text not null,
  created_at timestamptz default now(),
  unique (empresa_id, nome)
);

-- 1) Perfil: status do acesso, pedido feito no cadastro e dados de cobrança
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists nome text;
-- bancos antigos do Ajuda Imob criaram nome como obrigatório: perfis novos podem nascer sem nome (vem do cadastro)
alter table public.profiles alter column nome drop not null;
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
alter table public.profiles add column if not exists empresa_id uuid references public.empresas on delete set null;
alter table public.profiles add column if not exists equipe_id uuid references public.equipes on delete set null;
alter table public.profiles add column if not exists papel text not null default 'membro';
alter table public.profiles add column if not exists isento_cobranca boolean not null default false;  -- não paga (decidido pelo master)
alter table public.profiles add column if not exists teste_usado boolean not null default false;      -- já fez o estudo teste grátis
alter table public.profiles add column if not exists teste_ref text;                                    -- identificação do estudo teste

do $$ begin
  alter table public.profiles add constraint profiles_status_acesso_chk check (status_acesso in ('pendente', 'aprovado', 'recusado', 'suspenso'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_papel_chk check (papel in ('membro', 'gestor_equipe', 'gestor_empresa'));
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
-- e-mails destes domínios não pagam (equipes próprias)
insert into public.configuracoes (chave, valor) values ('dominios_isentos', '["scimoveis.com.br", "construtorasc.com.br"]') on conflict (chave) do nothing;
-- cadastro comum liberado na hora (para fazer o estudo teste); acesso profissional continua esperando o master
insert into public.configuracoes (chave, valor) values ('aprovacao_automatica', 'true') on conflict (chave) do nothing;

-- quando a cobrança é ligada pela primeira vez, grava a data: quem se cadastrou antes continua sem pagar
create or replace function public.marcar_inicio_cobranca() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.chave = 'cobranca_pix_ativa' and new.valor::text = 'true' then
    insert into public.configuracoes (chave, valor) values ('cobranca_inicio', to_jsonb(now())) on conflict (chave) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trg_inicio_cobranca on public.configuracoes;
create trigger trg_inicio_cobranca after insert or update on public.configuracoes for each row execute function public.marcar_inicio_cobranca();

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
  new.empresa_id := old.empresa_id;
  new.equipe_id := old.equipe_id;
  new.papel := old.papel;
  new.isento_cobranca := old.isento_cobranca;
  new.teste_usado := old.teste_usado;
  new.teste_ref := old.teste_ref;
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

-- Quem não paga: master, isento marcado pelo master, e-mail de domínio isento e contas criadas antes de ligar a cobrança
create or replace function public.eh_isento(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.is_admin or p.isento_cobranca
      or lower(split_part(u.email, '@', 2)) in (select lower(jsonb_array_elements_text(valor)) from public.configuracoes where chave = 'dominios_isentos')
      or u.created_at < coalesce((select (valor #>> '{}')::timestamptz from public.configuracoes where chave = 'cobranca_inicio'), 'infinity'::timestamptz)
    from auth.users u left join public.profiles p on p.id = u.id where u.id = uid), false);
$$;

-- 3) Situação de quem está logado (cria o perfil "pendente" no primeiro login, com os dados do cadastro)
create or replace function public.meu_acesso() returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u auth.users%rowtype;
  p public.profiles%rowtype;
  md jsonb;
  corte timestamptz;
  pix boolean;
  auto boolean;
  isento boolean;
  emp uuid;
  emp_nome text;
  eq_nome text;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null then return jsonb_build_object('logado', false); end if;
  md := coalesce(u.raw_user_meta_data, '{}'::jsonb);
  select * into p from public.profiles where id = u.id;
  if p.id is null then
    select (valor->>'contas_antigas_ate')::timestamptz into corte from public.configuracoes where chave = 'migracao_acesso_v1';
    select id into emp from public.empresas where ativa and codigo_convite = upper(trim(coalesce(md->>'codigo_empresa', '')));
    select coalesce((valor)::text::boolean, false) into auto from public.configuracoes where chave = 'aprovacao_automatica';
    perform set_config('app.admin_alterando', 'sim', true);
    insert into public.profiles (id, empresa_id, nome, email, telefone, tipo_solicitado, profissao, registro_profissional, status_acesso, aprovado_em)
    values (u.id, emp, md->>'nome', u.email, md->>'telefone',
            case when md->>'tipo_solicitado' = 'profissional' then 'profissional' else 'comum' end,
            md->>'profissao', md->>'registro_profissional',
            case when (corte is not null and u.created_at <= corte) or coalesce(auto, false) then 'aprovado' else 'pendente' end,
            case when (corte is not null and u.created_at <= corte) or coalesce(auto, false) then now() end)
    on conflict (id) do nothing;
    select * into p from public.profiles where id = u.id;
  end if;
  select coalesce((valor)::text::boolean, false) into pix from public.configuracoes where chave = 'cobranca_pix_ativa';
  isento := public.eh_isento(u.id);
  select e.nome into emp_nome from public.empresas e where e.id = p.empresa_id;
  select q.nome into eq_nome from public.equipes q where q.id = p.equipe_id;
  return jsonb_build_object(
    'empresa_id', p.empresa_id, 'empresa_nome', emp_nome, 'equipe_id', p.equipe_id, 'equipe_nome', eq_nome, 'papel', p.papel,
    'logado', true, 'status', p.status_acesso, 'tipo_acesso', p.tipo_acesso, 'tipo_solicitado', p.tipo_solicitado,
    'is_admin', p.is_admin, 'nome', coalesce(p.nome, md->>'nome'), 'motivo_recusa', p.motivo_recusa,
    'cobranca_pix_ativa', coalesce(pix, false), 'plano_id', p.plano_id, 'acesso_ate', p.acesso_ate, 'creditos_estudos', p.creditos_estudos,
    'isento', isento, 'teste_disponivel', coalesce(pix, false) and not isento and not p.teste_usado, 'teste_ref', p.teste_ref,
    'pagamento_em_dia', (not coalesce(pix, false)) or isento or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_estudos > 0
  );
end $$;
grant execute on function public.meu_acesso() to authenticated;

-- 4) Administração de usuários (só para is_admin)
drop function if exists public.admin_listar_usuarios();
create or replace function public.admin_listar_usuarios() returns table (
  id uuid, email text, nome text, telefone text, criado_em timestamptz, status_acesso text, tipo_acesso text,
  tipo_solicitado text, profissao text, registro_profissional text, is_admin boolean, aprovado_em timestamptz,
  motivo_recusa text, acesso_ate timestamptz, creditos_estudos int, ultimo_login timestamptz,
  empresa_id uuid, empresa_nome text, equipe_id uuid, equipe_nome text, papel text, codigo_empresa_cadastro text,
  isento_cobranca boolean, isento_efetivo boolean, teste_usado boolean
) language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  return query
    select u.id, u.email::text, coalesce(p.nome, u.raw_user_meta_data->>'nome'), coalesce(p.telefone, u.raw_user_meta_data->>'telefone'), u.created_at,
           coalesce(p.status_acesso, 'pendente'), coalesce(p.tipo_acesso, 'comum'),
           coalesce(p.tipo_solicitado, case when u.raw_user_meta_data->>'tipo_solicitado' = 'profissional' then 'profissional' else 'comum' end),
           coalesce(p.profissao, u.raw_user_meta_data->>'profissao'), coalesce(p.registro_profissional, u.raw_user_meta_data->>'registro_profissional'),
           coalesce(p.is_admin, false), p.aprovado_em, p.motivo_recusa, p.acesso_ate, coalesce(p.creditos_estudos, 0), u.last_sign_in_at,
           p.empresa_id, e.nome, p.equipe_id, q.nome, coalesce(p.papel, 'membro'), u.raw_user_meta_data->>'codigo_empresa',
           coalesce(p.isento_cobranca, false), public.eh_isento(u.id), coalesce(p.teste_usado, false)
    from auth.users u left join public.profiles p on p.id = u.id
    left join public.empresas e on e.id = p.empresa_id left join public.equipes q on q.id = p.equipe_id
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
  insert into public.profiles (id, empresa_id, nome, email, telefone, tipo_solicitado, profissao, registro_profissional)
  values (u.id, (select e.id from public.empresas e where e.ativa and e.codigo_convite = upper(trim(coalesce(u.raw_user_meta_data->>'codigo_empresa', ''))) limit 1),
          u.raw_user_meta_data->>'nome', u.email, u.raw_user_meta_data->>'telefone',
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

create or replace function public.admin_definir_isencao(alvo uuid, isento boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  insert into public.profiles (id) values (alvo) on conflict (id) do nothing;
  update public.profiles set isento_cobranca = isento where id = alvo;
end $$;
grant execute on function public.admin_definir_isencao(uuid, boolean) to authenticated;

-- cortesia: o master soma (ou tira) créditos de estudo de uma pessoa
create or replace function public.admin_ajustar_creditos(alvo uuid, quantidade int) returns int
language plpgsql security definer set search_path = public as $$
declare r int;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  insert into public.profiles (id) values (alvo) on conflict (id) do nothing;
  update public.profiles set creditos_estudos = greatest(0, creditos_estudos + quantidade) where id = alvo returning creditos_estudos into r;
  return r;
end $$;
grant execute on function public.admin_ajustar_creditos(uuid, int) to authenticated;

-- 4b) Empresas, equipes e vínculos (só o administrador master)
alter table public.empresas enable row level security;
alter table public.equipes enable row level security;
drop policy if exists "empresas_ler" on public.empresas;
create policy "empresas_ler" on public.empresas for select to authenticated
  using (public.eh_admin() or id = (select empresa_id from public.profiles where id = auth.uid()));
drop policy if exists "equipes_ler" on public.equipes;
create policy "equipes_ler" on public.equipes for select to authenticated
  using (public.eh_admin() or empresa_id = (select empresa_id from public.profiles where id = auth.uid()));
grant select on public.empresas, public.equipes to authenticated;
grant all on public.empresas, public.equipes to service_role;

create or replace function public.admin_salvar_empresa(empresa uuid, nome_empresa text, ativa_empresa boolean default true) returns uuid
language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  if coalesce(trim(nome_empresa), '') = '' then raise exception 'Informe o nome da empresa.'; end if;
  if empresa is null then
    insert into public.empresas (nome, ativa) values (trim(nome_empresa), coalesce(ativa_empresa, true)) returning id into novo;
    return novo;
  end if;
  update public.empresas set nome = trim(nome_empresa), ativa = coalesce(ativa_empresa, true) where id = empresa;
  return empresa;
end $$;
grant execute on function public.admin_salvar_empresa(uuid, text, boolean) to authenticated;

create or replace function public.admin_novo_codigo_empresa(empresa uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  update public.empresas set codigo_convite = c where id = empresa;
  return c;
end $$;
grant execute on function public.admin_novo_codigo_empresa(uuid) to authenticated;

create or replace function public.admin_salvar_equipe(equipe uuid, empresa uuid, nome_equipe text) returns uuid
language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  if coalesce(trim(nome_equipe), '') = '' then raise exception 'Informe o nome da equipe.'; end if;
  if equipe is null then
    insert into public.equipes (empresa_id, nome) values (empresa, trim(nome_equipe)) returning id into novo;
    return novo;
  end if;
  update public.equipes set nome = trim(nome_equipe) where id = equipe;
  return equipe;
end $$;
grant execute on function public.admin_salvar_equipe(uuid, uuid, text) to authenticated;

create or replace function public.admin_excluir_equipe(equipe uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set equipe_id = null, papel = case when papel = 'gestor_equipe' then 'membro' else papel end where equipe_id = equipe;
  delete from public.equipes where id = equipe;
end $$;
grant execute on function public.admin_excluir_equipe(uuid) to authenticated;

-- liga a pessoa a uma empresa/equipe e define o papel (membro, gestor da equipe, gestor da empresa)
create or replace function public.admin_definir_vinculo(alvo uuid, empresa uuid, equipe uuid, novo_papel text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  if novo_papel not in ('membro', 'gestor_equipe', 'gestor_empresa') then raise exception 'Papel inválido.'; end if;
  if equipe is not null and not exists (select 1 from public.equipes where id = equipe and empresa_id = empresa) then raise exception 'A equipe não é desta empresa.'; end if;
  if novo_papel = 'gestor_equipe' and equipe is null then raise exception 'Gestor de equipe precisa estar numa equipe.'; end if;
  if novo_papel = 'gestor_empresa' and empresa is null then raise exception 'Gestor de empresa precisa estar numa empresa.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  insert into public.profiles (id) values (alvo) on conflict (id) do nothing;
  update public.profiles set empresa_id = empresa, equipe_id = equipe, papel = case when empresa is null then 'membro' else novo_papel end where id = alvo;
  -- estudos já feitos acompanham a pessoa
  update public.viabilidades set empresa_id = empresa, equipe_id = equipe where user_id = alvo;
end $$;
grant execute on function public.admin_definir_vinculo(uuid, uuid, uuid, text) to authenticated;

-- Estudos: carimbados com a empresa/equipe de quem fez; visíveis ao autor, aos gestores e ao master
alter table public.viabilidades add column if not exists empresa_id uuid references public.empresas on delete set null;
alter table public.viabilidades add column if not exists equipe_id uuid references public.equipes on delete set null;
create index if not exists viabilidades_empresa_idx on public.viabilidades (empresa_id, equipe_id);
create or replace function public.carimbar_estudo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    select empresa_id, equipe_id into new.empresa_id, new.equipe_id from public.profiles where id = new.user_id;
  elsif auth.uid() is not null and coalesce(current_setting('app.admin_alterando', true), '') <> 'sim' then
    new.empresa_id := old.empresa_id; new.equipe_id := old.equipe_id; new.user_id := old.user_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_carimbar_estudo on public.viabilidades;
create trigger trg_carimbar_estudo before insert or update on public.viabilidades for each row execute function public.carimbar_estudo();

create or replace function public.pode_ver_estudo(dono uuid, empresa uuid, equipe uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() = dono or public.eh_admin() or exists (
    select 1 from public.profiles me where me.id = auth.uid() and me.status_acesso = 'aprovado' and (
      (me.papel = 'gestor_empresa' and empresa is not null and me.empresa_id = empresa) or
      (me.papel = 'gestor_equipe' and equipe is not null and me.equipe_id = equipe)));
$$;
drop policy if exists "gestores veem estudos" on public.viabilidades;
create policy "gestores veem estudos" on public.viabilidades for select to authenticated using (public.pode_ver_estudo(user_id, empresa_id, equipe_id));

-- Lista para as telas: escopo 'meus', 'equipe' (o que o gestor enxerga, sem os meus) ou 'todos' (tudo que posso ver)
create or replace function public.estudos_visiveis(escopo text default 'todos', limite int default 100) returns table (
  id uuid, numero bigint, codigo text, nome_estudo text, solicitante text, endereco text, perfil text, created_at timestamptz, resumo jsonb,
  user_id uuid, autor_nome text, autor_email text, empresa_nome text, equipe_nome text, meu boolean
) language plpgsql stable security definer set search_path = public as $$
begin
  return query
    select v.id, v.numero, v.codigo, v.nome_estudo, v.solicitante, v.endereco, v.perfil, v.created_at, v.resumo,
           v.user_id, coalesce(p.nome, u.raw_user_meta_data->>'nome'), u.email::text, e.nome, q.nome, v.user_id = auth.uid()
    from public.viabilidades v
    join auth.users u on u.id = v.user_id
    left join public.profiles p on p.id = v.user_id
    left join public.empresas e on e.id = v.empresa_id
    left join public.equipes q on q.id = v.equipe_id
    where public.pode_ver_estudo(v.user_id, v.empresa_id, v.equipe_id)
      and (escopo = 'todos' or (escopo = 'meus' and v.user_id = auth.uid()) or (escopo = 'equipe' and v.user_id <> auth.uid()))
    order by v.numero desc
    limit least(greatest(limite, 1), 500);
end $$;
grant execute on function public.estudos_visiveis(text, int) to authenticated;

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
  ('estudo-avulso', 'Estudo avulso', '1 estudo de viabilidade completo, com PDF e orçamento', 'todos', 8000, 0, 1, 1),
  ('pacote-5', 'Pacote 5 estudos', '5 estudos completos (R$ 50 por estudo)', 'todos', 25000, 0, 5, 2),
  ('pacote-10', 'Pacote 10 estudos', '10 estudos completos (R$ 39,99 por estudo)', 'todos', 39990, 0, 10, 3)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, publico = excluded.publico,
  valor_centavos = excluded.valor_centavos, dias_acesso = excluded.dias_acesso, creditos_estudos = excluded.creditos_estudos, ordem = excluded.ordem, ativo = true;
update public.planos set ativo = false where id in ('mensal-comum', 'mensal-profissional');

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
grant select, insert, update on public.configuracoes to authenticated;
grant all on public.profiles, public.planos, public.cobrancas, public.configuracoes, public.consumos_estudo to service_role;

-- O próprio usuário usa 1 crédito para liberar o estudo teste (ou outro estudo); devolve a referência para salvar
create or replace function public.usar_credito_estudo() returns text language plpgsql security definer set search_path = public as $$
declare ref text := 'liberar-' || gen_random_uuid()::text; p public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into p from public.profiles where id = auth.uid();
  if public.eh_isento(auth.uid()) or (p.acesso_ate is not null and p.acesso_ate > now())
     or not coalesce((select (valor)::text::boolean from public.configuracoes where chave = 'cobranca_pix_ativa'), false) then
    return ref; -- não precisa de crédito
  end if;
  insert into public.consumos_estudo (user_id, ref) values (auth.uid(), ref);
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_estudos = creditos_estudos - 1 where id = auth.uid() and creditos_estudos > 0;
  if not found then raise exception 'Sem créditos. Compre um estudo avulso ou um pacote.'; end if;
  return ref;
end $$;
grant execute on function public.usar_credito_estudo() to authenticated;

-- Com a cobrança ligada, só salva estudo quem é isento, tem assinatura ou usou um crédito para aquele estudo
alter table public.viabilidades add column if not exists consumo_ref text;
create unique index if not exists viabilidades_consumo_unico on public.viabilidades (user_id, consumo_ref) where consumo_ref is not null;
create or replace function public.pode_salvar_estudo(referencia text) returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce((select (valor)::text::boolean from public.configuracoes where chave = 'cobranca_pix_ativa'), false)
    or public.eh_isento(auth.uid())
    or exists (select 1 from public.profiles where id = auth.uid() and acesso_ate > now())
    or (referencia is not null and exists (select 1 from public.consumos_estudo where user_id = auth.uid() and ref = referencia));
$$;
drop policy if exists "criar estudos" on public.viabilidades;
create policy "criar estudos" on public.viabilidades for insert with check (auth.uid() = user_id and public.pode_salvar_estudo(consumo_ref));

-- 6) Painéis: resumo leve de cada estudo e visão geral do administrador
alter table public.viabilidades add column if not exists resumo jsonb;
drop policy if exists "admin ve todos os estudos" on public.viabilidades;
create policy "admin ve todos os estudos" on public.viabilidades for select to authenticated using (public.eh_admin());
-- Excluir estudo: só o master (os usuários não apagam, nem os próprios)
drop policy if exists "apagar proprios estudos" on public.viabilidades;
drop policy if exists "so master apaga estudos" on public.viabilidades;
create policy "so master apaga estudos" on public.viabilidades for delete to authenticated using (public.eh_admin());
grant delete on public.viabilidades to authenticated;

create or replace function public.admin_painel() returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  select jsonb_build_object(
    'pendentes', (select count(*) from auth.users u left join public.profiles p on p.id = u.id where coalesce(p.status_acesso, 'pendente') = 'pendente'),
    'aprovados_comum', (select count(*) from public.profiles where status_acesso = 'aprovado' and tipo_acesso = 'comum'),
    'aprovados_profissional', (select count(*) from public.profiles where status_acesso = 'aprovado' and tipo_acesso = 'profissional'),
    'usuarios_total', (select count(*) from auth.users),
    'novos_7_dias', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'estudos_total', (select count(*) from public.viabilidades),
    'estudos_30_dias', (select count(*) from public.viabilidades where created_at > now() - interval '30 days'),
    'receita_mes_centavos', (select coalesce(sum(valor_centavos), 0) from public.cobrancas where status = 'pago' and pago_em >= date_trunc('month', now())),
    'cobrancas_pendentes', (select count(*) from public.cobrancas where status = 'pendente' and expira_em > now())
  ) into r;
  return r;
end $$;
grant execute on function public.admin_painel() to authenticated;

create or replace function public.admin_ultimos_estudos(limite int default 10) returns table (
  id uuid, codigo text, nome_estudo text, endereco text, created_at timestamptz, resumo jsonb, usuario_nome text, usuario_email text, perfil text
) language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  return query
    select v.id, v.codigo, v.nome_estudo, v.endereco, v.created_at, v.resumo,
           coalesce(p.nome, u.raw_user_meta_data->>'nome'), u.email::text, v.perfil
    from public.viabilidades v join auth.users u on u.id = v.user_id left join public.profiles p on p.id = v.user_id
    order by v.created_at desc limit least(greatest(limite, 1), 50);
end $$;
grant execute on function public.admin_ultimos_estudos(int) to authenticated;

-- 6b) Marca e assinatura de cada usuário (logomarca e assinatura que saem nos PDFs dos estudos e orçamentos)
create table if not exists public.marcas_usuario (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,   -- nome, registro (CRECI/CAU/CREA), empresa, telefone, email, logo (data URL), assinatura (data URL)
  atualizado_em timestamptz not null default now()
);
alter table public.marcas_usuario enable row level security;
drop policy if exists "marca_ler" on public.marcas_usuario;
create policy "marca_ler" on public.marcas_usuario for select to authenticated using (user_id = auth.uid() or public.eh_admin());
drop policy if exists "marca_inserir" on public.marcas_usuario;
create policy "marca_inserir" on public.marcas_usuario for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "marca_editar" on public.marcas_usuario;
create policy "marca_editar" on public.marcas_usuario for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.marcas_usuario to authenticated;

-- 7) Defina você como administrador (troque o e-mail):
-- update public.profiles set is_admin = true, status_acesso = 'aprovado' where id = (select id from auth.users where email = 'SEU-EMAIL@exemplo.com');
