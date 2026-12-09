-- =====================================================================
-- SC Imóveis Manutenções · atualização v4 (rode uma vez no SQL Editor do Supabase)
-- • E-mail do inquilino passa a ser obrigatório na abertura do chamado
-- • A cada mudança de etapa que o inquilino acompanha, o banco avisa o sistema,
--   que envia um e-mail ao inquilino com o novo status
-- Pode rodar mais de uma vez.
-- =====================================================================

-- Abertura com endereço e e-mail obrigatórios
create or replace function public.manut_abrir(
  p_cpf text, p_nome text, p_telefone text, p_email text, p_codigo text, p_endereco text,
  p_tipos text[], p_outro text, p_descricao text, p_fotos text[]
) returns text
language plpgsql security definer set search_path = public as $$
declare v_prot text;
begin
  if length(trim(coalesce(p_endereco,''))) < 10 or length(p_endereco) > 250 then
    raise exception 'Informe o endereço completo do imóvel.';
  end if;
  if trim(coalesce(p_email,'')) !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Informe um e-mail válido para receber as atualizações do chamado.';
  end if;
  v_prot := public.manut_abrir(p_cpf, p_nome, p_telefone, p_email, p_codigo, p_tipos, p_outro, p_descricao, p_fotos);
  update public.manut_chamados set endereco = trim(p_endereco) where protocolo = v_prot;
  return v_prot;
end $$;

-- Etapa como o inquilino enxerga (null = não avisa)
create or replace function public.manut_status_inquilino(s text) returns text
language sql immutable as $$
  select case s
    when 'novo' then 'Recebido pela imobiliária'
    when 'orcamento' then 'Aguardando orçamento'
    when 'aguardando' then 'Aguardando orçamento'
    when 'aprovado' then 'Orçamento aprovado'
    when 'execucao' then 'Agendamento do serviço'
    when 'concluido' then 'Serviço concluído'
    when 'reprovado' then 'Chamado encerrado'
    when 'recusado' then 'Chamado encerrado'
  end $$;

-- Dados para o e-mail de status (chamada pela função da Vercel com a senha interna)
create or replace function public.manut_dados_status(p_token text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.manut_chamados;
begin
  if p_token is null or p_token <> (select valor from public.manut_segredos where chave = 'cron_token') then
    raise exception 'não autorizado';
  end if;
  select * into c from public.manut_chamados where id = p_id;
  if c.id is null then return null; end if;
  return jsonb_build_object('protocolo', c.protocolo, 'nome', c.nome, 'email', c.email, 'codigo', c.codigo,
    'endereco', c.endereco, 'status', c.status, 'etapa', public.manut_status_inquilino(c.status),
    'motivo', case when c.status = 'reprovado' then c.motivo else '' end);
end $$;
revoke all on function public.manut_dados_status(text, bigint) from public;
grant execute on function public.manut_dados_status(text, bigint) to anon, authenticated;

-- Gatilho: quando a etapa vista pelo inquilino muda, pede o envio do e-mail
create or replace function public.manut_avisar_inquilino() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.email,'') <> ''
     and public.manut_status_inquilino(new.status) is not null
     and public.manut_status_inquilino(new.status) is distinct from public.manut_status_inquilino(old.status) then
    begin
      perform net.http_post(
        url := 'https://manutencao.ajudaimob.com.br/api/status',
        headers := jsonb_build_object('content-type', 'application/json',
                   'x-token', (select valor from public.manut_segredos where chave = 'cron_token')),
        body := jsonb_build_object('id', new.id),
        timeout_milliseconds := 30000);
    exception when others then
      raise notice 'Aviso ao inquilino não enviado: %', sqlerrm;   -- nunca impede a mudança de etapa
    end;
  end if;
  return new;
end $$;
drop trigger if exists manut_avisar_inquilino on public.manut_chamados;
create trigger manut_avisar_inquilino after update of status on public.manut_chamados
  for each row execute function public.manut_avisar_inquilino();
