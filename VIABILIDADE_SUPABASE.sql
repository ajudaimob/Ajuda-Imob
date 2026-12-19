-- =====================================================================
-- Módulo de Viabilidade (Florianópolis) – rodar no SQL Editor do Supabase
-- =====================================================================

-- 1) Perfis: acesso comum x profissional (arquitetos e engenheiros)
alter table profiles add column if not exists tipo_acesso text not null default 'comum'
  check (tipo_acesso in ('comum', 'profissional'));
alter table profiles add column if not exists registro_profissional text; -- CAU ou CREA

-- O usuário NÃO pode se promover a profissional sozinho: só o admin (service role) altera tipo_acesso.
create or replace function bloquear_auto_promocao() returns trigger language plpgsql as $$
begin
  if new.tipo_acesso is distinct from old.tipo_acesso and auth.role() <> 'service_role' then
    new.tipo_acesso := old.tipo_acesso;
  end if;
  return new;
end $$;
drop trigger if exists trg_bloquear_auto_promocao on profiles;
create trigger trg_bloquear_auto_promocao before update on profiles
  for each row execute function bloquear_auto_promocao();

-- 2) Estudos – numeração sequencial única do sistema (VIA-AAAA-000001)
create table if not exists viabilidades (
  id uuid default gen_random_uuid() primary key,
  numero bigint generated always as identity unique,
  codigo text unique,
  user_id uuid references auth.users on delete cascade not null,
  nome_estudo text not null,
  solicitante text not null,
  perfil text not null default 'comum',
  inscricao text,
  endereco text,
  status text not null default 'concluido',
  dados jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function definir_codigo_viabilidade() returns trigger language plpgsql as $$
begin
  new.codigo := 'VIA-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(new.numero::text, 6, '0');
  return new;
end $$;
drop trigger if exists trg_codigo_viabilidade on viabilidades;
create trigger trg_codigo_viabilidade before insert on viabilidades
  for each row execute function definir_codigo_viabilidade();

create index if not exists viabilidades_user_idx on viabilidades (user_id, numero desc);

alter table viabilidades enable row level security;
drop policy if exists "ver proprios estudos" on viabilidades;
create policy "ver proprios estudos" on viabilidades for select using (auth.uid() = user_id);
drop policy if exists "criar estudos" on viabilidades;
create policy "criar estudos" on viabilidades for insert with check (auth.uid() = user_id);
drop policy if exists "editar proprios estudos" on viabilidades;
create policy "editar proprios estudos" on viabilidades for update using (auth.uid() = user_id);
drop policy if exists "apagar proprios estudos" on viabilidades;
create policy "apagar proprios estudos" on viabilidades for delete using (auth.uid() = user_id);

-- 3) Storage privado para os PDFs (consulta, consulta ambiental, matrícula)
insert into storage.buckets (id, name, public) values ('viabilidade-docs', 'viabilidade-docs', false)
  on conflict (id) do nothing;

drop policy if exists "viab docs - enviar" on storage.objects;
create policy "viab docs - enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'viabilidade-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "viab docs - ler" on storage.objects;
create policy "viab docs - ler" on storage.objects for select to authenticated
  using (bucket_id = 'viabilidade-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "viab docs - atualizar" on storage.objects;
create policy "viab docs - atualizar" on storage.objects for update to authenticated
  using (bucket_id = 'viabilidade-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- 4) Para liberar o acesso profissional a um usuário (rodar como admin):
-- update profiles set tipo_acesso = 'profissional', registro_profissional = 'CAU A00000-0' where id = '<uuid do usuário>';
