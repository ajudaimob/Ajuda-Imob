-- =====================================================================
-- SC Imóveis Manutenções · atualização v6 (rode uma vez no SQL Editor do Supabase)
-- • Telefones de outros países (+54, +1, +351…) no WhatsApp do inquilino
-- • Chamado interno: o colaborador logado abre o chamado em nome dele,
--   a pedido do inquilino, do proprietário ou da própria imobiliária,
--   com o motivo da abertura (obrigatório)
-- • Aviso de novo chamado aos colaboradores usa os perfis atuais
-- Pode rodar mais de uma vez.
-- =====================================================================

-- Chamado interno pode não ter CPF
alter table public.manut_chamados drop constraint if exists manut_chamados_cpf_check;
alter table public.manut_chamados add constraint manut_chamados_cpf_check check (cpf ~ '^([0-9]{11})?$');
alter table public.manut_chamados add column if not exists interno boolean not null default false;
alter table public.manut_chamados add column if not exists origem text not null default 'inquilino';
alter table public.manut_chamados add column if not exists aberto_por text not null default '';
alter table public.manut_chamados add column if not exists motivo_interno text not null default '';
alter table public.manut_chamados drop constraint if exists manut_chamados_origem_check;
alter table public.manut_chamados add constraint manut_chamados_origem_check check (origem in ('inquilino','proprietario','imobiliaria','outro'));

-- Telefone: Brasil com DDD (10 ou 11 dígitos) ou internacional começando com + (8 a 15 dígitos)
create or replace function public.manut_tel_valido(p text) returns boolean
language sql immutable as $$
  select case when trim(coalesce(p,'')) like '+%'
              then length(regexp_replace(p, '\D', '', 'g')) between 8 and 15
              else length(regexp_replace(coalesce(p,''), '\D', '', 'g')) between 10 and 11 end
$$;
grant execute on function public.manut_tel_valido(text) to anon, authenticated;

-- Abertura pelo inquilino (mesma de antes, com telefone internacional)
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
  if not public.manut_tel_valido(p_telefone) then raise exception 'Informe o WhatsApp com DDD (ou com o código do país).'; end if;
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

-- Chamado interno, aberto pelo colaborador logado
create or replace function public.manut_abrir_interno(
  p_origem text, p_nome text, p_telefone text, p_email text, p_cpf text, p_codigo text, p_endereco text,
  p_tipos text[], p_outro text, p_descricao text, p_motivo text, p_fotos text[]
) returns text
language plpgsql security definer set search_path = public as $$
declare v_cpf text := regexp_replace(coalesce(p_cpf,''), '\D', '', 'g'); v_id bigint; v_prot text; f text; v_quem text;
        v_orig text := coalesce(nullif(p_origem,''), 'inquilino');
        v_rot text;
begin
  select coalesce(nullif(nome,''), email) into v_quem from public.manut_usuarios where email = public.manut_email() and ativo;
  if v_quem is null then raise exception 'Entre no sistema para abrir um chamado interno.'; end if;
  if v_orig not in ('inquilino','proprietario','imobiliaria','outro') then raise exception 'Escolha quem pediu o serviço.'; end if;
  if v_cpf <> '' and not public.manut_cpf_valido(v_cpf) then raise exception 'CPF inválido. Deixe em branco se não tiver.'; end if;
  if length(trim(coalesce(p_codigo,''))) = 0 or length(p_codigo) > 40 then raise exception 'Informe o código do imóvel.'; end if;
  if length(trim(coalesce(p_endereco,''))) < 10 or length(p_endereco) > 250 then raise exception 'Informe o endereço completo do imóvel.'; end if;
  if length(trim(coalesce(p_nome,''))) < 3 or length(p_nome) > 160 then raise exception 'Informe o nome de quem pediu o serviço.'; end if;
  if trim(coalesce(p_telefone,'')) <> '' and not public.manut_tel_valido(p_telefone) then raise exception 'Telefone inválido: use DDD (ou o código do país).'; end if;
  if trim(coalesce(p_email,'')) <> '' and trim(p_email) !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'E-mail inválido.'; end if;
  if coalesce(array_length(p_tipos, 1), 0) = 0 then raise exception 'Selecione o tipo de manutenção.'; end if;
  if length(trim(coalesce(p_descricao,''))) < 10 or length(p_descricao) > 4000 then raise exception 'Descreva o serviço.'; end if;
  if length(trim(coalesce(p_motivo,''))) < 5 or length(p_motivo) > 2000 then raise exception 'Informe o motivo da abertura do chamado.'; end if;
  if coalesce(array_length(p_fotos, 1), 0) > 10 then raise exception 'Envie no máximo 10 fotos.'; end if;
  foreach f in array coalesce(p_fotos, '{}') loop
    if f !~ '^interno/[a-f0-9-]{36}/[0-9]{1,2}\.jpg$' then raise exception 'Foto inválida.'; end if;
  end loop;
  v_rot := case v_orig when 'inquilino' then 'a pedido do inquilino' when 'proprietario' then 'a pedido do proprietário'
                       when 'imobiliaria' then 'pela imobiliária' else 'a pedido de terceiros' end;
  insert into public.manut_chamados (cpf, nome, telefone, email, codigo, endereco, tipos, outro, descricao, fotos,
                                     interno, origem, aberto_por, motivo_interno, historico)
  values (v_cpf, trim(p_nome), trim(coalesce(p_telefone,'')), lower(trim(coalesce(p_email,''))), upper(trim(p_codigo)), trim(p_endereco),
          p_tipos[1:12], left(coalesce(p_outro,''), 200), trim(p_descricao), coalesce(p_fotos, '{}'),
          true, v_orig, v_quem, trim(p_motivo),
          jsonb_build_array(jsonb_build_object('q', now(), 'u', v_quem,
            'a', 'Chamado interno aberto ' || v_rot, 'd', trim(p_motivo))))
  returning id into v_id;
  v_prot := 'SCM-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(v_id::text, 5, '0');
  update public.manut_chamados set protocolo = v_prot where id = v_id;
  return v_prot;
end $$;
revoke all on function public.manut_abrir_interno(text,text,text,text,text,text,text,text[],text,text,text,text[]) from public, anon;
grant execute on function public.manut_abrir_interno(text,text,text,text,text,text,text,text[],text,text,text,text[]) to authenticated;

-- Fotos do chamado interno: qualquer colaborador ativo pode enviar para interno/<id>/
drop policy if exists "manut_fotos_interno" on storage.objects;
create policy "manut_fotos_interno" on storage.objects for insert to authenticated
  with check (bucket_id = 'manutencao' and name ~ '^interno/[a-f0-9-]{36}/[0-9]{1,2}\.jpg$' and public.manut_pode_ver());

-- Aviso de novo chamado: inclui dados do chamado interno e usa os perfis atuais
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
    from public.manut_usuarios where ativo and perfil in ('master_plus','master','manutencao') and email not like '%@manutencao.ajudaimob.com.br';
  end if;
  return jsonb_build_object('id', c.id, 'protocolo', c.protocolo, 'nome', c.nome, 'telefone', c.telefone, 'email', c.email,
    'codigo', c.codigo, 'endereco', c.endereco, 'tipos', c.tipos, 'outro', c.outro, 'descricao', c.descricao,
    'fotos', coalesce(array_length(c.fotos,1),0), 'interno', c.interno, 'origem', c.origem, 'aberto_por', c.aberto_por,
    'motivo_interno', c.motivo_interno, 'destinatarios', coalesce(v_emails, '[]'::jsonb));
end $$;
