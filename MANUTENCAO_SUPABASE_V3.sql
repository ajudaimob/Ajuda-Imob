-- =====================================================================
-- SC Imóveis Manutenções · atualização v3 (rode uma vez no SQL Editor do Supabase)
-- • Perfis: Master+ (vê o lucro), Master (todos os chamados, sem lucro), Manutenção, Administrativo
-- • Finalização só com tudo 100% preenchido (inclusive print da aprovação) e com o PDF final guardado
-- • Pagamentos: finalizado até quarta 14:00 → paga na sexta da mesma semana; depois → sexta seguinte
-- • Lote semanal: quarta 14:10 o Supabase chama o sistema, que envia por e-mail os PDFs da semana
-- Pode rodar mais de uma vez.
-- =====================================================================

-- ── Perfis ───────────────────────────────────────────────────────────
alter table public.manut_usuarios drop constraint if exists manut_usuarios_perfil_check;
update public.manut_usuarios set perfil = 'master_plus' where perfil = 'admin';
alter table public.manut_usuarios add constraint manut_usuarios_perfil_check
  check (perfil in ('master_plus', 'master', 'manutencao', 'administrativo'));

-- Master+ administra (usuários, configurações) e é o único que vê o lucro
create or replace function public.manut_eh_admin() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() = 'master_plus', false) $$;
create or replace function public.manut_ve_lucro() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() = 'master_plus', false) $$;
create or replace function public.manut_pode_operar() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() in ('master_plus','master','manutencao'), false) $$;
create or replace function public.manut_pode_pagar() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.manut_perfil() in ('master_plus','master','administrativo'), false) $$;
revoke all on function public.manut_ve_lucro(), public.manut_pode_pagar() from public, anon;
grant execute on function public.manut_ve_lucro(), public.manut_pode_pagar() to authenticated;

-- ── Pagamento ────────────────────────────────────────────────────────
alter table public.manut_chamados add column if not exists pagamento_previsto date;
alter table public.manut_chamados add column if not exists pago_em timestamptz;
alter table public.manut_chamados add column if not exists pago_por text not null default '';
create index if not exists manut_chamados_pagto on public.manut_chamados(pagamento_previsto);

-- Corte: quarta-feira até 14:00 (horário de Brasília) → sexta da mesma semana; 14:01 em diante → sexta seguinte
create or replace function public.manut_data_pagamento(p timestamptz) returns date
language plpgsql stable as $$
declare l timestamp := p at time zone 'America/Sao_Paulo'; dow int := extract(isodow from l)::int; qua date;
begin
  qua := l::date + ((3 - dow + 7) % 7);
  if l >= qua + time '14:01' then qua := qua + 7; end if;
  return qua + 2;
end $$;
grant execute on function public.manut_data_pagamento(timestamptz) to authenticated;

-- PDF final (Arquivo para o setor administrativo), gerado no momento da finalização
create table if not exists public.manut_pdfs (
  chamado_id bigint primary key references public.manut_chamados(id) on delete cascade,
  nome       text not null,
  conteudo   text not null,           -- PDF em base64
  criado     timestamptz not null default now()
);
alter table public.manut_pdfs enable row level security;
drop policy if exists "manut_pdfs_ler" on public.manut_pdfs;
drop policy if exists "manut_pdfs_gravar" on public.manut_pdfs;
create policy "manut_pdfs_ler" on public.manut_pdfs for select to authenticated using (public.manut_pode_ver());
create policy "manut_pdfs_gravar" on public.manut_pdfs for all to authenticated
  using (public.manut_pode_operar()) with check (public.manut_pode_operar());
revoke all on public.manut_pdfs from anon;
grant select, insert, update, delete on public.manut_pdfs to authenticated;

-- Regras ao mudar de etapa: finalização só com 100% preenchido; calcula a data de pagamento
create or replace function public.manut_regras_etapa() returns trigger
language plpgsql security definer set search_path = public as $$
declare faltam text[] := '{}';
begin
  if new.status = 'concluido' and old.status is distinct from 'concluido' then
    if coalesce(trim(new.endereco),'') = '' then faltam := array_append(faltam, 'endereço do imóvel'); end if;
    if coalesce(trim(new.prop_nome),'') = '' then faltam := array_append(faltam, 'nome do proprietário'); end if;
    if new.orc_id is null then faltam := array_append(faltam, 'orçamento escolhido'); end if;
    if coalesce(new.valor_servico,0) <= 0 or coalesce(new.valor_total,0) <= 0 then faltam := array_append(faltam, 'valores da proposta'); end if;
    if coalesce(trim(new.descritivo),'') = '' then faltam := array_append(faltam, 'descritivo dos serviços'); end if;
    if new.aprov_data is null or coalesce(trim(new.aprov_meio),'') = '' then faltam := array_append(faltam, 'data e meio da aprovação do proprietário'); end if;
    if not exists (select 1 from unnest(new.comprovantes) f where f ~* '\.(jpg|jpeg|png|webp)$') then faltam := array_append(faltam, 'print da aprovação do proprietário'); end if;
    if not exists (select 1 from public.manut_pdfs where chamado_id = new.id) then faltam := array_append(faltam, 'PDF final do chamado'); end if;
    if array_length(faltam, 1) > 0 then
      raise exception 'Não é possível finalizar. Falta: %.', array_to_string(faltam, ', ');
    end if;
    new.concluido_em := now();
    new.pagamento_previsto := public.manut_data_pagamento(new.concluido_em);
  elsif old.status = 'concluido' and new.status is distinct from 'concluido' then
    if old.pago_em is not null then raise exception 'Este serviço já foi pago e não pode ser reaberto.'; end if;
    new.pagamento_previsto := null; new.concluido_em := null;
  end if;
  return new;
end $$;
drop trigger if exists manut_regras_etapa on public.manut_chamados;
create trigger manut_regras_etapa before update on public.manut_chamados
  for each row execute function public.manut_regras_etapa();

-- Marcar como pago (Master+, Master e Administrativo)
create or replace function public.manut_marcar_pago(p_id bigint, p_pago boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if not public.manut_pode_pagar() then raise exception 'Seu perfil não pode registrar pagamentos.'; end if;
  select coalesce(nullif(nome,''), email) into v_nome from public.manut_usuarios where email = public.manut_email();
  update public.manut_chamados
     set pago_em = case when p_pago then now() else null end,
         pago_por = case when p_pago then v_nome else '' end,
         historico = historico || jsonb_build_array(jsonb_build_object('q', now(), 'u', v_nome,
                     'a', case when p_pago then 'Pagamento ao prestador registrado' else 'Pagamento desmarcado' end, 'd', ''))
   where id = p_id and status = 'concluido';
end $$;
revoke all on function public.manut_marcar_pago(bigint, boolean) from public, anon;
grant execute on function public.manut_marcar_pago(bigint, boolean) to authenticated;

-- ── Lote semanal por e-mail (quarta 14:10) ───────────────────────────
insert into public.manut_config (chave, valor) values ('lote_emails', '["reservas@scimoveis.com.br"]')
on conflict (chave) do nothing;

create table if not exists public.manut_lotes (
  quarta        date primary key,
  pagamento     date not null,
  qtd           int not null default 0,
  destinatarios jsonb not null default '[]',
  enviado_em    timestamptz not null default now()
);
alter table public.manut_lotes enable row level security;
drop policy if exists "manut_lotes_ler" on public.manut_lotes;
create policy "manut_lotes_ler" on public.manut_lotes for select to authenticated using (public.manut_pode_ver());
revoke all on public.manut_lotes from anon;
grant select on public.manut_lotes to authenticated;

-- Senha interna do agendamento (gerada aqui, ninguém precisa digitar). Sem regras de leitura: só as funções abaixo usam.
create table if not exists public.manut_segredos (chave text primary key, valor text not null);
alter table public.manut_segredos enable row level security;
revoke all on public.manut_segredos from anon, authenticated;
insert into public.manut_segredos (chave, valor) values ('cron_token', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (chave) do nothing;

-- Dados do lote da semana (chamada pela função da Vercel com a senha interna)
create or replace function public.manut_lote_semanal(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l timestamp := now() at time zone 'America/Sao_Paulo'; dow int := extract(isodow from l)::int; qua date; pagto date; itens jsonb;
begin
  if p_token is null or p_token <> (select valor from public.manut_segredos where chave = 'cron_token') then
    raise exception 'não autorizado';
  end if;
  qua := l::date - ((dow - 3 + 7) % 7);           -- quarta-feira desta semana (ou hoje)
  if l < qua + time '14:01' then return jsonb_build_object('status', 'antes_do_corte'); end if;
  if exists (select 1 from public.manut_lotes where quarta = qua) then return jsonb_build_object('status', 'ja_enviado'); end if;
  pagto := qua + 2;
  select coalesce(jsonb_agg(jsonb_build_object(
           'protocolo', c.protocolo, 'codigo', c.codigo, 'endereco', c.endereco, 'proprietario', c.prop_nome,
           'fornecedor', (select o->>'fornecedor' from jsonb_array_elements(c.orcamentos) o where o->>'id' = c.orc_id limit 1),
           'valor_servico', c.valor_servico, 'valor_total', c.valor_total, 'concluido_em', c.concluido_em,
           'pdf_nome', p.nome, 'pdf', p.conteudo) order by c.concluido_em), '[]'::jsonb)
    into itens
    from public.manut_chamados c left join public.manut_pdfs p on p.chamado_id = c.id
   where c.status = 'concluido' and c.pagamento_previsto = pagto;
  return jsonb_build_object('status', 'ok', 'quarta', qua, 'pagamento', pagto, 'itens', itens,
    'destinatarios', coalesce((select valor from public.manut_config where chave = 'lote_emails'), '[]'::jsonb));
end $$;

create or replace function public.manut_lote_confirmar(p_token text, p_quarta date, p_qtd int, p_dest jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or p_token <> (select valor from public.manut_segredos where chave = 'cron_token') then
    raise exception 'não autorizado';
  end if;
  insert into public.manut_lotes (quarta, pagamento, qtd, destinatarios) values (p_quarta, p_quarta + 2, p_qtd, coalesce(p_dest, '[]'))
  on conflict (quarta) do nothing;
end $$;
revoke all on function public.manut_lote_semanal(text), public.manut_lote_confirmar(text, date, int, jsonb) from public;
grant execute on function public.manut_lote_semanal(text), public.manut_lote_confirmar(text, date, int, jsonb) to anon, authenticated;

-- Agendamento: toda quarta 14:10 de Brasília = 17:10 UTC
do $outer$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.unschedule(jobid) from cron.job where jobname = 'manut-lote-semanal';
  perform cron.schedule('manut-lote-semanal', '10 17 * * 3', $job$
    select net.http_post(
      url := 'https://manutencao.ajudaimob.com.br/api/semanal',
      headers := jsonb_build_object('content-type', 'application/json',
                 'x-token', (select valor from public.manut_segredos where chave = 'cron_token')),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000);
  $job$);
exception when others then
  raise notice 'Agendamento não criado: %', sqlerrm;
end $outer$;
