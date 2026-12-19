-- =====================================================================
-- Preços novos e créditos de avaliação (rodar no SQL Editor do Supabase)
-- Viabilidade: avulsa R$ 150 · 5 por R$ 499 (+1 avaliação) · 10 por R$ 850 (+2 avaliações)
-- Avaliação:   avulsa R$ 100 · 5 por R$ 400 · 10 por R$ 650
-- Primeiro estudo e primeira avaliação grátis só para ver na tela (salvar e baixar o PDF exige pagamento).
-- =====================================================================

alter table public.profiles add column if not exists creditos_avaliacoes int not null default 0;
alter table public.profiles add column if not exists teste_avaliacao_usado boolean not null default false;
alter table public.profiles add column if not exists teste_avaliacao_ref text;
alter table public.planos add column if not exists creditos_avaliacoes int not null default 0;

-- o usuário não altera os próprios créditos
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
  new.creditos_avaliacoes := old.creditos_avaliacoes;
  new.teste_avaliacao_usado := old.teste_avaliacao_usado;
  new.teste_avaliacao_ref := old.teste_avaliacao_ref;
  new.empresa_id := old.empresa_id;
  new.equipe_id := old.equipe_id;
  new.papel := old.papel;
  new.isento_cobranca := old.isento_cobranca;
  new.teste_usado := old.teste_usado;
  new.teste_ref := old.teste_ref;
  return new;
end $$;

insert into public.planos (id, nome, descricao, publico, valor_centavos, dias_acesso, creditos_estudos, creditos_avaliacoes, ordem) values
  ('estudo-avulso', 'Viabilidade avulsa', '1 estudo de viabilidade completo, com PDF e orçamento', 'todos', 15000, 0, 1, 0, 1),
  ('pacote-5', 'Pacote 5 viabilidades', '5 estudos completos (R$ 99,80 por estudo) + 1 avaliação de imóvel de brinde', 'todos', 49900, 0, 5, 1, 2),
  ('pacote-10', 'Pacote 10 viabilidades', '10 estudos completos (R$ 85 por estudo) + 2 avaliações de imóvel de brinde', 'todos', 85000, 0, 10, 2, 3),
  ('avaliacao-avulsa', 'Avaliação avulsa', '1 avaliação de imóvel (PTAM ou laudo) com PDF', 'todos', 10000, 0, 0, 1, 4),
  ('avaliacao-5', 'Pacote 5 avaliações', '5 avaliações de imóvel (R$ 80 por avaliação)', 'todos', 40000, 0, 0, 5, 5),
  ('avaliacao-10', 'Pacote 10 avaliações', '10 avaliações de imóvel (R$ 65 por avaliação)', 'todos', 65000, 0, 0, 10, 6)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, publico = excluded.publico, valor_centavos = excluded.valor_centavos,
  dias_acesso = excluded.dias_acesso, creditos_estudos = excluded.creditos_estudos, creditos_avaliacoes = excluded.creditos_avaliacoes, ordem = excluded.ordem, ativo = true;

-- pagamento confirmado: libera também os créditos de avaliação do plano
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
    creditos_estudos = creditos_estudos + pl.creditos_estudos,
    creditos_avaliacoes = creditos_avaliacoes + pl.creditos_avaliacoes
  where id = c.user_id;
end $$;
revoke execute on function public.confirmar_cobranca(uuid) from public, anon, authenticated;
grant execute on function public.confirmar_cobranca(uuid) to service_role;

-- 1 crédito de avaliação por avaliação (o servidor chama com service role)
create or replace function public.consumir_credito_avaliacao(usuario uuid, referencia text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.consumos_estudo (user_id, ref) values (usuario, referencia) on conflict do nothing;
  if not found then return; end if;
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_avaliacoes = creditos_avaliacoes - 1 where id = usuario and creditos_avaliacoes > 0;
  if not found then raise exception 'Sem créditos de avaliação.'; end if;
end $$;
revoke execute on function public.consumir_credito_avaliacao(uuid, text) from public, anon, authenticated;
grant execute on function public.consumir_credito_avaliacao(uuid, text) to service_role;

-- o próprio usuário usa 1 crédito para liberar a avaliação teste; devolve a referência para salvar
create or replace function public.usar_credito_avaliacao() returns text language plpgsql security definer set search_path = public as $$
declare ref text := 'liberar-ava-' || gen_random_uuid()::text; p public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into p from public.profiles where id = auth.uid();
  if public.eh_isento(auth.uid()) or (p.acesso_ate is not null and p.acesso_ate > now())
     or not coalesce((select (valor)::text::boolean from public.configuracoes where chave = 'cobranca_pix_ativa'), false) then
    return ref;
  end if;
  insert into public.consumos_estudo (user_id, ref) values (auth.uid(), ref);
  perform set_config('app.admin_alterando', 'sim', true);
  update public.profiles set creditos_avaliacoes = creditos_avaliacoes - 1 where id = auth.uid() and creditos_avaliacoes > 0;
  if not found then raise exception 'Sem créditos de avaliação. Compre uma avaliação avulsa ou um pacote.'; end if;
  return ref;
end $$;
grant execute on function public.usar_credito_avaliacao() to authenticated;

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
    'pagamento_em_dia', (not coalesce(pix, false)) or isento or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_estudos > 0,
    'creditos_avaliacoes', p.creditos_avaliacoes,
    'teste_avaliacao_disponivel', coalesce(pix, false) and not isento and not p.teste_avaliacao_usado, 'teste_avaliacao_ref', p.teste_avaliacao_ref,
    'avaliacao_em_dia', (not coalesce(pix, false)) or isento or (p.acesso_ate is not null and p.acesso_ate > now()) or p.creditos_avaliacoes > 0
  );
end $$;
grant execute on function public.meu_acesso() to authenticated;
