-- =====================================================================
-- SC Imóveis Manutenções · atualização v5 (rode uma vez no SQL Editor do Supabase)
-- • Pagamento antecipado: Master + e Master podem antecipar a data de pagamento
--   de um serviço finalizado; o sistema envia na hora o PDF por e-mail
--   (padrão: liliane@scimoveis.com.br, configurável)
-- • Serviço antecipado não entra de novo no lote de quarta
-- • A data de pagamento só muda pela finalização ou pela antecipação
-- Pode rodar mais de uma vez.
-- =====================================================================

alter table public.manut_chamados add column if not exists antecipado boolean not null default false;
alter table public.manut_chamados add column if not exists antecipado_em timestamptz;
alter table public.manut_chamados add column if not exists antecipado_por text not null default '';
alter table public.manut_chamados add column if not exists antecipado_motivo text not null default '';
alter table public.manut_chamados add column if not exists antecipado_email_em timestamptz;

insert into public.manut_config (chave, valor) values ('antecipado_emails', '["liliane@scimoveis.com.br"]')
on conflict (chave) do nothing;

-- Quem pode antecipar: Master + e Master
create or replace function public.manut_pode_antecipar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.manut_usuarios
                  where email = public.manut_email() and ativo and perfil in ('master_plus', 'master'))
$$;

-- Regras de etapa (v3) + proteção da data de pagamento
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
    new.antecipado := false; new.antecipado_em := null; new.antecipado_por := ''; new.antecipado_motivo := ''; new.antecipado_email_em := null;
  elsif old.status = 'concluido' and new.status is distinct from 'concluido' then
    if old.pago_em is not null then raise exception 'Este serviço já foi pago e não pode ser reaberto.'; end if;
    new.pagamento_previsto := null; new.concluido_em := null;
    new.antecipado := false; new.antecipado_em := null; new.antecipado_por := ''; new.antecipado_motivo := ''; new.antecipado_email_em := null;
  elsif coalesce(current_setting('manut.antecipar', true), '') <> '1' then
    -- fora da antecipação, ninguém altera a data de pagamento nem as marcas de antecipação
    new.pagamento_previsto := old.pagamento_previsto;
    new.antecipado := old.antecipado; new.antecipado_em := old.antecipado_em; new.antecipado_por := old.antecipado_por;
    new.antecipado_motivo := old.antecipado_motivo; new.antecipado_email_em := old.antecipado_email_em;
  end if;
  return new;
end $$;

-- Antecipar: muda a data, registra no histórico e devolve o que o e-mail precisa
create or replace function public.manut_antecipar(p_id bigint, p_data date, p_motivo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.manut_chamados; v_nome text; hoje date := (now() at time zone 'America/Sao_Paulo')::date; pdf public.manut_pdfs;
begin
  if not public.manut_pode_antecipar() then raise exception 'Somente Master + e Master podem antecipar pagamentos.'; end if;
  select * into c from public.manut_chamados where id = p_id for update;
  if c.id is null or c.status <> 'concluido' then raise exception 'Só serviços finalizados podem ser antecipados.'; end if;
  if c.pago_em is not null then raise exception 'Este serviço já está pago.'; end if;
  if not (c.antecipado and p_data = c.pagamento_previsto) then   -- mesma data de uma antecipação já feita = só reenviar o e-mail
    if p_data is null or p_data < hoje then raise exception 'Escolha uma data de hoje em diante.'; end if;
    if length(trim(coalesce(p_motivo,''))) < 3 then raise exception 'Informe o motivo da antecipação.'; end if;
    if c.pagamento_previsto is not null and p_data >= c.pagamento_previsto then
      raise exception 'A nova data precisa ser antes de %.', to_char(c.pagamento_previsto, 'DD/MM/YYYY');
    end if;
    select coalesce(nullif(nome,''), email) into v_nome from public.manut_usuarios where email = public.manut_email();
    perform set_config('manut.antecipar', '1', true);
    update public.manut_chamados
       set pagamento_previsto = p_data, antecipado = true, antecipado_em = now(), antecipado_por = v_nome,
           antecipado_motivo = trim(p_motivo), antecipado_email_em = null,
           historico = historico || jsonb_build_array(jsonb_build_object('q', now(), 'u', v_nome,
                       'a', 'Pagamento antecipado para ' || to_char(p_data, 'DD/MM/YYYY'), 'd', trim(p_motivo)))
     where id = p_id;
    perform set_config('manut.antecipar', '', true);
  end if;
  select * into c from public.manut_chamados where id = p_id;
  select * into pdf from public.manut_pdfs where chamado_id = p_id;
  return jsonb_build_object('id', c.id, 'protocolo', c.protocolo, 'codigo', c.codigo, 'endereco', c.endereco,
    'proprietario', c.prop_nome, 'fornecedor', (select o->>'fornecedor' from jsonb_array_elements(c.orcamentos) o where o->>'id' = c.orc_id limit 1),
    'valor_servico', c.valor_servico, 'valor_total', c.valor_total, 'concluido_em', c.concluido_em,
    'pagamento', c.pagamento_previsto, 'motivo', c.antecipado_motivo, 'por', c.antecipado_por,
    'pdf_nome', pdf.nome, 'pdf', pdf.conteudo,
    'destinatarios', coalesce((select valor from public.manut_config where chave = 'antecipado_emails'), '["liliane@scimoveis.com.br"]'::jsonb));
end $$;
revoke all on function public.manut_antecipar(bigint, date, text) from public, anon;
grant execute on function public.manut_antecipar(bigint, date, text) to authenticated;

-- Marca que o e-mail da antecipação saiu
create or replace function public.manut_antecipado_enviado(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.manut_pode_antecipar() then raise exception 'não autorizado'; end if;
  perform set_config('manut.antecipar', '1', true);
  update public.manut_chamados set antecipado_email_em = now() where id = p_id and antecipado;
  perform set_config('manut.antecipar', '', true);
end $$;
revoke all on function public.manut_antecipado_enviado(bigint) from public, anon;
grant execute on function public.manut_antecipado_enviado(bigint) to authenticated;

-- Lote de quarta: não manda de novo o que já foi antecipado
create or replace function public.manut_lote_semanal(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l timestamp := now() at time zone 'America/Sao_Paulo'; dow int := extract(isodow from l)::int; qua date; pagto date; itens jsonb;
begin
  if p_token is null or p_token <> (select valor from public.manut_segredos where chave = 'cron_token') then
    raise exception 'não autorizado';
  end if;
  qua := l::date - ((dow - 3 + 7) % 7);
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
   where c.status = 'concluido' and c.pagamento_previsto = pagto and not c.antecipado;
  return jsonb_build_object('status', 'ok', 'quarta', qua, 'pagamento', pagto, 'itens', itens,
    'destinatarios', coalesce((select valor from public.manut_config where chave = 'lote_emails'), '[]'::jsonb));
end $$;
