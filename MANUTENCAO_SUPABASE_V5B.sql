-- SC Imóveis Manutenções · v5b: pagamento antecipado só para o perfil Master +
create or replace function public.manut_pode_antecipar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.manut_usuarios
                  where email = public.manut_email() and ativo and perfil = 'master_plus')
$$;
