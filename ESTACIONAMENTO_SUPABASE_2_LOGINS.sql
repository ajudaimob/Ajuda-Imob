-- =====================================================================
-- Estacionamento — parte 2: login individual por funcionário
-- Rode depois de ESTACIONAMENTO_SUPABASE.sql. Pode rodar mais de uma vez.
-- =====================================================================

-- Quem é master (usuário ativo com papel master em estac_docs usuarios/<id>)
create or replace function public.estac_eh_master()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.estac_docs
    where path = 'usuarios/' || auth.uid()::text
      and data ->> 'papel' = 'master'
      and coalesce(data ->> 'ativo', 'true') <> 'false'
  );
$$;
revoke all on function public.estac_eh_master() from public, anon;
grant execute on function public.estac_eh_master() to authenticated;

-- Todos os liberados leem; só o master altera ajustes, usuários e tabela de lavação
drop policy if exists "estac_docs_liberados" on public.estac_docs;
drop policy if exists "estac_docs_ler" on public.estac_docs;
drop policy if exists "estac_docs_inserir" on public.estac_docs;
drop policy if exists "estac_docs_alterar" on public.estac_docs;
drop policy if exists "estac_docs_apagar" on public.estac_docs;
create policy "estac_docs_ler" on public.estac_docs for select to authenticated
  using (public.estac_tem_acesso());
create policy "estac_docs_inserir" on public.estac_docs for insert to authenticated
  with check (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'lavagens') or public.estac_eh_master()));
create policy "estac_docs_alterar" on public.estac_docs for update to authenticated
  using (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'lavagens') or public.estac_eh_master()))
  with check (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'lavagens') or public.estac_eh_master()));
create policy "estac_docs_apagar" on public.estac_docs for delete to authenticated
  using (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'lavagens') or public.estac_eh_master()));
