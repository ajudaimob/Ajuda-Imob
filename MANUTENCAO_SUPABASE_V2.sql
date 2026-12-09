-- SC Imóveis Manutenções · atualização v2 (rode uma vez no SQL Editor do Supabase)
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
