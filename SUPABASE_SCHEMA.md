# Schema do Banco de Dados Supabase

Este documento descreve todas as tabelas que você precisa criar no seu projeto Supabase para que o sistema funcione corretamente.

## 📋 Tabelas Necessárias

### 1. Tabela: `profiles`

Armazena informações adicionais dos usuários (complementa a tabela `auth.users` do Supabase).

```sql
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  nome text not null,
  telefone text,
  creci text,
  plano text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Habilitar Row Level Security (RLS)
alter table profiles enable row level security;

-- Política: Usuários podem ver apenas seu próprio perfil
create policy "Usuários podem ver seu próprio perfil"
  on profiles for select
  using (auth.uid() = id);

-- Política: Usuários podem atualizar apenas seu próprio perfil
create policy "Usuários podem atualizar seu próprio perfil"
  on profiles for update
  using (auth.uid() = id);

-- Política: Usuários podem inserir apenas seu próprio perfil
create policy "Usuários podem inserir seu próprio perfil"
  on profiles for insert
  with check (auth.uid() = id);
```

### 2. Tabela: `avaliacoes`

Armazena as avaliações de imóveis criadas pelos usuários.

```sql
create table avaliacoes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  endereco text not null,
  cidade text not null,
  valor text not null,
  status text not null default 'Em Processamento',
  data text not null,
  matricula text not null,
  solicitante text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Habilitar Row Level Security (RLS)
alter table avaliacoes enable row level security;

-- Política: Usuários podem ver apenas suas próprias avaliações
create policy "Usuários podem ver suas próprias avaliações"
  on avaliacoes for select
  using (auth.uid() = user_id);

-- Política: Usuários podem inserir suas próprias avaliações
create policy "Usuários podem criar avaliações"
  on avaliacoes for insert
  with check (auth.uid() = user_id);

-- Política: Usuários podem atualizar suas próprias avaliações
create policy "Usuários podem atualizar suas avaliações"
  on avaliacoes for update
  using (auth.uid() = user_id);

-- Política: Usuários podem deletar suas próprias avaliações
create policy "Usuários podem deletar suas avaliações"
  on avaliacoes for delete
  using (auth.uid() = user_id);
```

### 3. Tabela: `contratos`

Armazena os contratos criados pelos usuários.

```sql
create table contratos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  tipo text not null,
  comprador text,
  vendedor text,
  locatario text,
  locador text,
  imovel text not null,
  valor text not null,
  comissao text not null,
  status text not null default 'Rascunho',
  data text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Habilitar Row Level Security (RLS)
alter table contratos enable row level security;

-- Política: Usuários podem ver apenas seus próprios contratos
create policy "Usuários podem ver seus próprios contratos"
  on contratos for select
  using (auth.uid() = user_id);

-- Política: Usuários podem inserir seus próprios contratos
create policy "Usuários podem criar contratos"
  on contratos for insert
  with check (auth.uid() = user_id);

-- Política: Usuários podem atualizar seus próprios contratos
create policy "Usuários podem atualizar seus contratos"
  on contratos for update
  using (auth.uid() = user_id);

-- Política: Usuários podem deletar seus próprios contratos
create policy "Usuários podem deletar seus contratos"
  on contratos for delete
  using (auth.uid() = user_id);
```

### 4. Função: Criar perfil automaticamente

Esta função cria automaticamente um perfil quando um novo usuário se cadastra.

```sql
-- Função para criar perfil automaticamente
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, nome, telefone, creci, plano)
  values (
    new.id,
    new.raw_user_meta_data->>'nome',
    new.raw_user_meta_data->>'telefone',
    new.raw_user_meta_data->>'creci',
    new.raw_user_meta_data->>'plano'
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger para executar a função quando um usuário é criado
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

## 🔐 Configurações de Segurança

### Row Level Security (RLS)

Todas as tabelas devem ter RLS habilitado para garantir que:
- Usuários só possam ver seus próprios dados
- Usuários só possam criar, editar e deletar seus próprios registros
- Nenhum usuário possa acessar dados de outros usuários

### Políticas de Acesso

As políticas criadas acima garantem que:
1. **SELECT**: Usuários só veem seus próprios registros
2. **INSERT**: Usuários só podem criar registros para si mesmos
3. **UPDATE**: Usuários só podem atualizar seus próprios registros
4. **DELETE**: Usuários só podem deletar seus próprios registros

## 📝 Como Aplicar no Supabase

1. Acesse seu projeto no [Supabase Dashboard](https://app.supabase.com)
2. Vá em **SQL Editor** no menu lateral
3. Copie e cole TODO o código SQL acima
4. Clique em **Run** para executar

OU execute cada tabela separadamente:
1. Primeiro crie a tabela `profiles`
2. Depois crie a tabela `avaliacoes`
3. Em seguida crie a tabela `contratos`
4. Por último, crie a função `handle_new_user` e seu trigger

## ✅ Verificação

Após criar as tabelas, verifique se:
- ✅ As 3 tabelas aparecem em **Table Editor**
- ✅ Cada tabela tem RLS habilitado (ícone de cadeado verde)
- ✅ Cada tabela tem suas políticas de segurança
- ✅ A função `handle_new_user` foi criada
- ✅ O trigger `on_auth_user_created` está ativo

## 🔑 Variáveis de Ambiente

Após criar as tabelas, você precisará adicionar estas variáveis de ambiente:

```env
VITE_SUPABASE_URL=sua_url_do_projeto
VITE_SUPABASE_ANON_KEY=sua_chave_anonima
```

Essas informações você encontra em:
**Settings** → **API** → **Project URL** e **anon public key**
