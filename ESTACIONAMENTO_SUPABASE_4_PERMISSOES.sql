-- =====================================================================
-- Estacionamento — parte 4: funcionários podem alterar a tabela de lavação/polimento.
-- Só o master altera ajustes (config), usuários e o acerto semanal (acertos).
-- Pode rodar mais de uma vez.
-- =====================================================================
drop policy if exists "estac_docs_inserir" on public.estac_docs;
drop policy if exists "estac_docs_alterar" on public.estac_docs;
drop policy if exists "estac_docs_apagar" on public.estac_docs;
create policy "estac_docs_inserir" on public.estac_docs for insert to authenticated
  with check (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'acertos') or public.estac_eh_master()));
create policy "estac_docs_alterar" on public.estac_docs for update to authenticated
  using (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'acertos') or public.estac_eh_master()))
  with check (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'acertos') or public.estac_eh_master()));
create policy "estac_docs_apagar" on public.estac_docs for delete to authenticated
  using (public.estac_tem_acesso() and (col not in ('config', 'usuarios', 'acertos') or public.estac_eh_master()));
