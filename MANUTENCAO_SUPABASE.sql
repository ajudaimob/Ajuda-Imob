-- =====================================================================
-- SC Imóveis Manutenções — tabelas no Supabase (mesmo projeto do Frota / Contas)
-- Tabelas com prefixo manut_. Pode rodar mais de uma vez.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ── Colaboradores ────────────────────────────────────────────────────
create table if not exists public.manut_usuarios (
  email   text primary key,
  nome    text not null default '',
  perfil  text not null check (perfil in ('admin', 'manutencao', 'administrativo')),
  ativo   boolean not null default true,
  criado  timestamptz not null default now()
);

-- ── Chamados (orçamentos e histórico ficam dentro do chamado, em JSON) ──
create table if not exists public.manut_chamados (
  id             bigint generated always as identity primary key,
  protocolo      text unique,
  status         text not null default 'novo'
                 check (status in ('novo','orcamento','aguardando','aprovado','execucao','concluido','reprovado','recusado')),
  visto          boolean not null default false,
  cpf            text not null check (cpf ~ '^[0-9]{11}$'),
  nome           text not null,
  telefone       text not null,
  email          text not null default '',
  codigo         text not null,
  tipos          text[] not null default '{}',
  outro          text not null default '',
  descricao      text not null default '',
  fotos          text[] not null default '{}',
  criado         timestamptz not null default now(),
  atualizado     timestamptz not null default now(),
  endereco       text not null default '',
  parecer        text not null default '',
  motivo         text not null default '',
  avaliado_por   text not null default '',
  avaliado_em    timestamptz,
  prop_nome      text not null default '',
  prop_email     text not null default '',
  prop_tel       text not null default '',
  orcamentos     jsonb not null default '[]',
  orc_id         text,
  valor_servico  numeric(12,2),
  taxa           numeric(5,2),
  valor_taxa     numeric(12,2),
  valor_total    numeric(12,2),
  descritivo     text not null default '',
  prazo          text not null default '',
  proposta_em    timestamptz,
  aprov_meio     text not null default '',
  aprov_data     date,
  aprov_obs      text not null default '',
  comprovantes   text[] not null default '{}',
  aprovado_por   text not null default '',
  aprovado_em    timestamptz,
  recusa         text not null default '',
  execucao_em    timestamptz,
  concluido_em   timestamptz,
  notificado     boolean not null default false,
  historico      jsonb not null default '[]'
);
create index if not exists manut_chamados_status on public.manut_chamados(status);
create index if not exists manut_chamados_cpf on public.manut_chamados(cpf, criado);
create index if not exists manut_chamados_aprov on public.manut_chamados(aprov_data);

-- ── Configurações (e-mails de aviso etc.) ─────────────────────────────
create table if not exists public.manut_config (
  chave  text primary key,
  valor  jsonb not null,
  atualizado timestamptz not null default now()
);
insert into public.manut_config (chave, valor) values
  ('notificar_emails', '["reservas@scimoveis.com.br"]'),
  ('notificar_colaboradores', 'false'),
  ('contato_email', '"reservas@scimoveis.com.br"'),
  ('taxa_percentual', '20')
on conflict (chave) do nothing;

-- ── Quem está logado ─────────────────────────────────────────────────
create or replace function public.manut_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.manut_perfil() returns text
language sql stable security definer set search_path = public as $$
  select perfil from public.manut_usuarios where email = public.manut_email() and ativo;
$$;
create or replace function public.manut_pode_ver() returns boolean
language sql stable security definer set search_path = public as $$ select public.manut_perfil() is not null $$;
create or replace function public.manut_pode_operar() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() in ('admin','manutencao'), false) $$;
create or replace function public.manut_eh_admin() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() = 'admin', false) $$;

revoke all on function public.manut_perfil(), public.manut_pode_ver(), public.manut_pode_operar(), public.manut_eh_admin() from public, anon;
grant execute on function public.manut_perfil(), public.manut_pode_ver(), public.manut_pode_operar(), public.manut_eh_admin() to authenticated;

-- ── Regras de acesso (RLS) ───────────────────────────────────────────
alter table public.manut_usuarios enable row level security;
alter table public.manut_chamados enable row level security;
alter table public.manut_config   enable row level security;

drop policy if exists "manut_usuarios_ler" on public.manut_usuarios;
drop policy if exists "manut_usuarios_admin" on public.manut_usuarios;
create policy "manut_usuarios_ler" on public.manut_usuarios for select to authenticated
  using (email = public.manut_email() or public.manut_eh_admin());
create policy "manut_usuarios_admin" on public.manut_usuarios for all to authenticated
  using (public.manut_eh_admin()) with check (public.manut_eh_admin());

-- Chamados: toda a equipe vê; Admin e Manutenção alteram; só Admin exclui.
-- O inquilino nunca lê a tabela: ele abre e consulta pelas funções abaixo.
drop policy if exists "manut_chamados_ler" on public.manut_chamados;
drop policy if exists "manut_chamados_alterar" on public.manut_chamados;
drop policy if exists "manut_chamados_excluir" on public.manut_chamados;
create policy "manut_chamados_ler" on public.manut_chamados for select to authenticated using (public.manut_pode_ver());
create policy "manut_chamados_alterar" on public.manut_chamados for update to authenticated
  using (public.manut_pode_operar()) with check (public.manut_pode_operar());
create policy "manut_chamados_excluir" on public.manut_chamados for delete to authenticated using (public.manut_eh_admin());

drop policy if exists "manut_config_ler" on public.manut_config;
drop policy if exists "manut_config_admin" on public.manut_config;
create policy "manut_config_ler" on public.manut_config for select to authenticated using (public.manut_pode_ver());
create policy "manut_config_admin" on public.manut_config for all to authenticated
  using (public.manut_eh_admin()) with check (public.manut_eh_admin());

revoke all on public.manut_usuarios, public.manut_chamados, public.manut_config from anon;
grant select, insert, update, delete on public.manut_usuarios, public.manut_config to authenticated;
grant select, update, delete on public.manut_chamados to authenticated;

-- ── Funções do inquilino (sem login) ─────────────────────────────────
create or replace function public.manut_cpf_valido(p text) returns boolean
language plpgsql immutable as $$
declare c text := regexp_replace(coalesce(p,''), '\D', '', 'g'); s int; d int; t int; i int;
begin
  if length(c) <> 11 or c ~ '^(\d)\1{10}$' then return false; end if;
  for t in 9..10 loop
    s := 0;
    for i in 1..t loop s := s + substr(c, i, 1)::int * (t + 2 - i); end loop;
    d := ((10 * s) % 11) % 10;
    if d <> substr(c, t + 1, 1)::int then return false; end if;
  end loop;
  return true;
end $$;

-- Abre o chamado. As fotos já foram enviadas para o armazenamento (pasta inquilino/<id>/).
create or replace function public.manut_abrir(
  p_cpf text, p_nome text, p_telefone text, p_email text, p_codigo text,
  p_tipos text[], p_outro text, p_descricao text, p_fotos text[]
) returns text
language plpgsql security definer set search_path = public as $$
declare v_cpf text := regexp_replace(coalesce(p_cpf,''), '\D', '', 'g'); v_id bigint; v_prot text; f text;
begin
  if not public.manut_cpf_valido(v_cpf) then raise exception 'CPF inválido.'; end if;
  if length(trim(coalesce(p_codigo,''))) = 0 or length(p_codigo) > 40 then raise exception 'Informe o código do imóvel.'; end if;
  if length(trim(coalesce(p_nome,''))) < 5 or length(p_nome) > 160 then raise exception 'Informe o nome completo.'; end if;
  if length(regexp_replace(coalesce(p_telefone,''), '\D', '', 'g')) < 10 then raise exception 'Informe o telefone com DDD.'; end if;
  if coalesce(array_length(p_tipos, 1), 0) = 0 then raise exception 'Selecione o tipo de manutenção.'; end if;
  if length(trim(coalesce(p_descricao,''))) < 10 or length(p_descricao) > 4000 then raise exception 'Descreva o problema.'; end if;
  if coalesce(array_length(p_fotos, 1), 0) = 0 or array_length(p_fotos, 1) > 10 then raise exception 'Envie de 1 a 10 fotos.'; end if;
  foreach f in array p_fotos loop
    if f !~ '^inquilino/[a-f0-9-]{36}/[0-9]{1,2}\.jpg$' then raise exception 'Foto inválida.'; end if;
  end loop;
  if (select count(*) from public.manut_chamados where cpf = v_cpf and criado > now() - interval '1 day') >= 5 then
    raise exception 'Você já abriu vários chamados hoje. Fale com a imobiliária: (48) 3239-1900.';
  end if;

  insert into public.manut_chamados (cpf, nome, telefone, email, codigo, tipos, outro, descricao, fotos, historico)
  values (v_cpf, trim(p_nome), trim(p_telefone), lower(trim(coalesce(p_email,''))), upper(trim(p_codigo)),
          p_tipos[1:12], left(coalesce(p_outro,''), 200), trim(p_descricao), p_fotos,
          jsonb_build_array(jsonb_build_object('q', now(), 'a', 'Chamado aberto pelo inquilino', 'u', 'Inquilino',
                            'd', array_length(p_fotos, 1) || ' foto(s) enviada(s)')))
  returning id into v_id;
  v_prot := 'SCM-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(v_id::text, 5, '0');
  update public.manut_chamados set protocolo = v_prot where id = v_id;
  return v_prot;
end $$;

-- Consulta do inquilino: só o status.
create or replace function public.manut_consultar(p_protocolo text, p_cpf text) returns text
language sql stable security definer set search_path = public as $$
  select status from public.manut_chamados
  where protocolo = upper(trim(p_protocolo)) and cpf = regexp_replace(coalesce(p_cpf,''), '\D', '', 'g');
$$;

-- Dados para o e-mail de aviso (usada pela função da Vercel logo após a abertura; uma única vez).
create or replace function public.manut_dados_aviso(p_protocolo text, p_cpf text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.manut_chamados; v_emails jsonb; v_colab boolean;
begin
  select * into c from public.manut_chamados
  where protocolo = upper(trim(p_protocolo)) and cpf = regexp_replace(coalesce(p_cpf,''), '\D', '', 'g')
    and not notificado and criado > now() - interval '15 minutes';
  if c.id is null then return null; end if;
  update public.manut_chamados set notificado = true where id = c.id;
  select valor into v_emails from public.manut_config where chave = 'notificar_emails';
  select coalesce((valor)::text::boolean, false) into v_colab from public.manut_config where chave = 'notificar_colaboradores';
  if v_colab then
    select coalesce(v_emails, '[]'::jsonb) || coalesce(jsonb_agg(email), '[]'::jsonb) into v_emails
    from public.manut_usuarios where ativo and perfil in ('admin','manutencao') and email not like '%@manutencao.ajudaimob.com.br';
  end if;
  return jsonb_build_object('id', c.id, 'protocolo', c.protocolo, 'nome', c.nome, 'telefone', c.telefone, 'email', c.email,
    'codigo', c.codigo, 'tipos', c.tipos, 'outro', c.outro, 'descricao', c.descricao, 'fotos', coalesce(array_length(c.fotos,1),0),
    'destinatarios', coalesce(v_emails, '[]'::jsonb));
end $$;

revoke all on function public.manut_abrir(text,text,text,text,text,text[],text,text,text[]) from public;
revoke all on function public.manut_consultar(text,text) from public;
revoke all on function public.manut_dados_aviso(text,text) from public;
grant execute on function public.manut_abrir(text,text,text,text,text,text[],text,text,text[]) to anon, authenticated;
grant execute on function public.manut_consultar(text,text) to anon, authenticated;
grant execute on function public.manut_dados_aviso(text,text) to anon, authenticated;
grant execute on function public.manut_cpf_valido(text) to anon, authenticated;

-- ── v2: endereço completo do imóvel informado pelo inquilino (obrigatório) ──
create or replace function public.manut_abrir(
  p_cpf text, p_nome text, p_telefone text, p_email text, p_codigo text, p_endereco text,
  p_tipos text[], p_outro text, p_descricao text, p_fotos text[]
) returns text
language plpgsql security definer set search_path = public as $$
declare v_prot text; v_id bigint;
begin
  if length(trim(coalesce(p_endereco,''))) < 10 or length(p_endereco) > 250 then
    raise exception 'Informe o endereço completo do imóvel.';
  end if;
  v_prot := public.manut_abrir(p_cpf, p_nome, p_telefone, p_email, p_codigo, p_tipos, p_outro, p_descricao, p_fotos);
  update public.manut_chamados set endereco = trim(p_endereco) where protocolo = v_prot;
  return v_prot;
end $$;
revoke all on function public.manut_abrir(text,text,text,text,text,text,text[],text,text,text[]) from public;
grant execute on function public.manut_abrir(text,text,text,text,text,text,text[],text,text,text[]) to anon, authenticated;

-- ── Logins dos colaboradores (usuário@manutencao.ajudaimob.com.br), criados pelo Admin ──
create or replace function public.manut_salvar_login(p_usuario text, p_senha text) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_email text; v_id uuid;
begin
  if not public.manut_eh_admin() then raise exception 'Somente o administrador pode cadastrar usuários.'; end if;
  p_usuario := lower(trim(p_usuario));
  if p_usuario !~ '^[a-z0-9._-]{2,40}$' then raise exception 'Usuário inválido: use só letras sem acento, números, ponto ou traço.'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  v_email := p_usuario || '@manutencao.ajudaimob.com.br';
  select id into v_id from auth.users where email = v_email;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      crypt(p_senha, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"sistema":"manutencao"}', now(), now(),
      '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  else
    update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = v_id;
  end if;
  return v_email;
end $$;

create or replace function public.manut_excluir_login(p_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.manut_eh_admin() then raise exception 'Somente o administrador pode excluir usuários.'; end if;
  if lower(p_email) = public.manut_email() then raise exception 'Você não pode excluir o seu próprio usuário.'; end if;
  delete from public.manut_usuarios where email = lower(p_email);
  if lower(p_email) like '%@manutencao.ajudaimob.com.br' then delete from auth.users where email = lower(p_email); end if;
end $$;

revoke all on function public.manut_salvar_login(text, text) from public, anon;
revoke all on function public.manut_excluir_login(text) from public, anon;
grant execute on function public.manut_salvar_login(text, text) to authenticated;
grant execute on function public.manut_excluir_login(text) to authenticated;

-- ── Fotos e comprovantes (armazenamento privado) ──────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('manutencao', 'manutencao', false, 6291456, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 6291456,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists "manut_fotos_inquilino" on storage.objects;
drop policy if exists "manut_arquivos_equipe_enviar" on storage.objects;
drop policy if exists "manut_arquivos_equipe_ler" on storage.objects;
-- O inquilino (sem login) só consegue ENVIAR fotos JPG para inquilino/<id>/; não lê nem apaga nada.
create policy "manut_fotos_inquilino" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'manutencao' and name ~ '^inquilino/[a-f0-9-]{36}/[0-9]{1,2}\.jpg$');
create policy "manut_arquivos_equipe_enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'manutencao' and public.manut_pode_operar());
create policy "manut_arquivos_equipe_ler" on storage.objects for select to authenticated
  using (bucket_id = 'manutencao' and public.manut_pode_ver());

-- ── Administrador inicial: André (mesmo login do Frota / Contas / Estacionamento) ──
insert into public.manut_usuarios (email, nome, perfil)
values ('andre@scimoveis.com.br', 'André', 'admin')
on conflict (email) do update set perfil = 'admin', ativo = true;
