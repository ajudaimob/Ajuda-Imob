-- Controle de créditos (independe da cobrança PIX)
-- Quem não é isento (master, "Não paga" ou domínio isento) só usa estudos/avaliações com créditos,
-- separados em créditos de viabilidade e de avaliação. Sem créditos: com o PIX ligado compra; desligado, fala com o administrador.

-- 1) Isenção: master, marcado como "Não paga" ou e-mail de domínio isento (sem mais a regra de "conta antiga")
create or replace function public.eh_isento(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select coalesce(p.is_admin, false) or coalesce(p.isento_cobranca, false)
      or lower(split_part(u.email, '@', 2)) in (select lower(jsonb_array_elements_text(valor)) from public.configuracoes where chave = 'dominios_isentos')
    from auth.users u left join public.profiles p on p.id = u.id where u.id = uid), false);
$$;

-- 2) Quem já tem conta continua como está hoje (sem pagar); depois o master muda para "paga" quem quiser
do $$
begin
  if not exists (select 1 from public.configuracoes where chave = 'migracao_creditos_v1') then
    perform set_config('app.admin_alterando', 'sim', true);
    update public.profiles p set isento_cobranca = true
      from auth.users u
     where u.id = p.id and not coalesce(p.is_admin, false) and not coalesce(p.isento_cobranca, false)
       and lower(split_part(u.email, '@', 2)) not in (select lower(jsonb_array_elements_text(valor)) from public.configuracoes where chave = 'dominios_isentos');
    insert into public.configuracoes (chave, valor) values ('migracao_creditos_v1', to_jsonb(now()));
  end if;
end $$;

-- 3) Situação do usuário: "em dia" = isento, assinatura vigente ou tem créditos (com ou sem PIX)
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
    'pagamento_em_dia', isento or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_estudos > 0,
    'creditos_avaliacoes', p.creditos_avaliacoes, 'controle_creditos', not isento,
    'teste_avaliacao_disponivel', coalesce(pix, false) and not isento and not p.teste_avaliacao_usado, 'teste_avaliacao_ref', p.teste_avaliacao_ref,
    'avaliacao_em_dia', isento or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_avaliacoes > 0
  );
end $$;
grant execute on function public.meu_acesso() to authenticated;

-- 4) Liberar com crédito (estudo e avaliação) e regra para salvar: não dependem mais do PIX
create or replace function public.usar_credito_estudo() returns text language plpgsql security definer set search_path = public as $$
declare ref text := 'liberar-' || gen_random_uuid()::text; p public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into p from public.profiles where id = auth.uid();
  if public.eh_isento(auth.uid()) or (p.acesso_ate is not null and p.acesso_ate > now()) then return ref; end if;
  insert into public.consumos_estudo (user_id, ref) values (auth.uid(), ref);
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_estudos = creditos_estudos - 1 where id = auth.uid() and creditos_estudos > 0;
  if not found then
    if coalesce((select (valor)::text::boolean from public.configuracoes where chave = 'cobranca_pix_ativa'), false)
      then raise exception 'Sem créditos de viabilidade. Compre um estudo avulso ou um pacote em Meu plano.';
      else raise exception 'Seus créditos de viabilidade acabaram. Fale com o administrador do sistema para continuar.'; end if;
  end if;
  return ref;
end $$;
grant execute on function public.usar_credito_estudo() to authenticated;

create or replace function public.usar_credito_avaliacao() returns text language plpgsql security definer set search_path = public as $$
declare ref text := 'liberar-ava-' || gen_random_uuid()::text; p public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into p from public.profiles where id = auth.uid();
  if public.eh_isento(auth.uid()) or (p.acesso_ate is not null and p.acesso_ate > now()) then return ref; end if;
  insert into public.consumos_estudo (user_id, ref) values (auth.uid(), ref);
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_avaliacoes = creditos_avaliacoes - 1 where id = auth.uid() and creditos_avaliacoes > 0;
  if not found then
    if coalesce((select (valor)::text::boolean from public.configuracoes where chave = 'cobranca_pix_ativa'), false)
      then raise exception 'Sem créditos de avaliação. Compre uma avaliação avulsa ou um pacote em Meu plano.';
      else raise exception 'Seus créditos de avaliação acabaram. Fale com o administrador do sistema para continuar.'; end if;
  end if;
  return ref;
end $$;
grant execute on function public.usar_credito_avaliacao() to authenticated;

create or replace function public.pode_salvar_estudo(referencia text) returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_isento(auth.uid())
    or exists (select 1 from public.profiles where id = auth.uid() and acesso_ate > now())
    or (referencia is not null and exists (select 1 from public.consumos_estudo where user_id = auth.uid() and ref = referencia));
$$;

-- 5) Master ajusta créditos de viabilidade ou de avaliação
drop function if exists public.admin_ajustar_creditos(uuid, int);
create or replace function public.admin_ajustar_creditos(alvo uuid, quantidade int, tipo text default 'estudo') returns int
language plpgsql security definer set search_path = public as $$
declare r int;
begin
  if not public.eh_admin() then raise exception 'Apenas administradores.'; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  insert into public.profiles (id) values (alvo) on conflict (id) do nothing;
  if tipo = 'avaliacao' then
    update public.profiles set creditos_avaliacoes = greatest(0, creditos_avaliacoes + quantidade) where id = alvo returning creditos_avaliacoes into r;
  else
    update public.profiles set creditos_estudos = greatest(0, creditos_estudos + quantidade) where id = alvo returning creditos_estudos into r;
  end if;
  return r;
end $$;
grant execute on function public.admin_ajustar_creditos(uuid, int, text) to authenticated;

-- 6) Lista de usuários com os dois saldos
drop function if exists public.admin_listar_usuarios();
create or replace function public.admin_listar_usuarios() returns table (
  id uuid, email text, nome text, telefone text, criado_em timestamptz, status_acesso text, tipo_acesso text,
  tipo_solicitado text, profissao text, registro_profissional text, is_admin boolean, aprovado_em timestamptz,
  motivo_recusa text, acesso_ate timestamptz, creditos_estudos int, ultimo_login timestamptz,
  empresa_id uuid, empresa_nome text, equipe_id uuid, equipe_nome text, papel text, codigo_empresa_cadastro text,
  isento_cobranca boolean, isento_efetivo boolean, teste_usado boolean,
  creditos_avaliacoes int, teste_avaliacao_usado boolean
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
           coalesce(p.isento_cobranca, false), public.eh_isento(u.id), coalesce(p.teste_usado, false),
           coalesce(p.creditos_avaliacoes, 0), coalesce(p.teste_avaliacao_usado, false)
    from auth.users u left join public.profiles p on p.id = u.id
    left join public.empresas e on e.id = p.empresa_id left join public.equipes q on q.id = p.equipe_id
    order by (coalesce(p.status_acesso, 'pendente') = 'pendente') desc, u.created_at desc;
end $$;
grant execute on function public.admin_listar_usuarios() to authenticated;
