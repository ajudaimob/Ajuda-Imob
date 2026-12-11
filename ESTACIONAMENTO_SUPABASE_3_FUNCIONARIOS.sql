-- =====================================================================
-- Estacionamento — parte 3: cadastro de funcionários por função no banco
-- (sem chave secreta na Vercel). Logins: usuário@estacionamento.ajudaimob.com.br
-- Só mexe em logins desse domínio; nunca nos logins de outros sistemas.
-- Rode depois das partes 1 e 2. Pode rodar mais de uma vez.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

create or replace function public.estac_criar_funcionario(p_nome text, p_usuario text, p_senha text) returns uuid
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_email text; v_id uuid; v_doc jsonb;
begin
  if not public.estac_eh_master() then raise exception 'Somente o master pode cadastrar funcionários.'; end if;
  p_nome := trim(coalesce(p_nome, ''));
  if p_nome = '' then raise exception 'Informe o nome.'; end if;
  p_usuario := lower(trim(coalesce(p_usuario, '')));
  if p_usuario !~ '^[a-z0-9._-]{2,40}$' then raise exception 'Usuário inválido: use só letras sem acento, números, ponto ou traço (ex.: gustavo).'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  v_email := p_usuario || '@estacionamento.ajudaimob.com.br';
  select id into v_id from auth.users where email = v_email;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      crypt(p_senha, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('sistema', 'estacionamento', 'nome', p_nome), now(), now(),
      '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  else
    select data into v_doc from public.estac_docs where path = 'usuarios/' || v_id::text;
    if v_doc is not null and coalesce(v_doc ->> 'ativo', 'true') <> 'false' then
      raise exception 'Esse usuário já está cadastrado. Use "Nova senha" se ele esqueceu a senha.';
    end if;
    update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = v_id;
  end if;
  insert into public.estac_acesso (email) values (v_email) on conflict do nothing;
  insert into public.estac_docs (path, col, id, data)
  values ('usuarios/' || v_id::text, 'usuarios', v_id::text,
    jsonb_build_object('nome', left(p_nome, 60), 'papel', 'func', 'ativo', true, 'login', p_usuario, 'email', v_email,
      'criado', (extract(epoch from now()) * 1000)::bigint))
  on conflict (path) do update set data = excluded.data;
  return v_id;
end $$;

create or replace function public.estac_senha_funcionario(p_id uuid, p_senha text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_email text;
begin
  if not public.estac_eh_master() then raise exception 'Somente o master pode trocar a senha de funcionários.'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  select email into v_email from auth.users where id = p_id;
  if v_email is null or v_email not like '%@estacionamento.ajudaimob.com.br' then
    raise exception 'Esse usuário usa conta própria; ele troca a senha no botão "Senha".';
  end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = p_id;
end $$;

create or replace function public.estac_ativar_funcionario(p_id uuid, p_ativo boolean) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_doc jsonb; v_email text;
begin
  if not public.estac_eh_master() then raise exception 'Somente o master pode ativar ou desativar funcionários.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode desativar o seu próprio usuário.'; end if;
  select data into v_doc from public.estac_docs where path = 'usuarios/' || p_id::text;
  if v_doc is null then raise exception 'Usuário não encontrado.'; end if;
  v_email := lower(coalesce(v_doc ->> 'email', (select email from auth.users where id = p_id)));
  if p_ativo then insert into public.estac_acesso (email) values (v_email) on conflict do nothing;
  else delete from public.estac_acesso where email = v_email; end if;
  update public.estac_docs set data = data || jsonb_build_object('ativo', p_ativo) where path = 'usuarios/' || p_id::text;
end $$;

revoke all on function public.estac_criar_funcionario(text, text, text) from public, anon;
revoke all on function public.estac_senha_funcionario(uuid, text) from public, anon;
revoke all on function public.estac_ativar_funcionario(uuid, boolean) from public, anon;
grant execute on function public.estac_criar_funcionario(text, text, text) to authenticated;
grant execute on function public.estac_senha_funcionario(uuid, text) to authenticated;
grant execute on function public.estac_ativar_funcionario(uuid, boolean) to authenticated;
