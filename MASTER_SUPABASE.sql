-- Master: André
insert into public.profiles (id, nome, email, is_admin, status_acesso, tipo_acesso)
select id, coalesce(raw_user_meta_data->>'nome', 'André'), email, true, 'aprovado', 'profissional' from auth.users where lower(email) = 'andre@scimoveis.com.br'
on conflict (id) do update set is_admin = true, status_acesso = 'aprovado', tipo_acesso = 'profissional';
select id, email, (select is_admin from public.profiles p where p.id = u.id) as master from auth.users u;
