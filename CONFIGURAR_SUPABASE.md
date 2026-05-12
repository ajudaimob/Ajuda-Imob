# 🚀 Guia Completo: Configurar Supabase

Este guia vai te ajudar a configurar o Supabase para que o sistema de autenticação e banco de dados funcione.

## 📋 Passo a Passo

### 1️⃣ Criar Conta no Supabase

1. Acesse: https://supabase.com
2. Clique em **Start your project**
3. Faça login com GitHub ou crie uma conta com e-mail

### 2️⃣ Criar Novo Projeto

1. Após fazer login, clique em **New Project**
2. Escolha sua organização (ou crie uma nova)
3. Preencha os dados do projeto:
   - **Name**: `ajuda-imob` (ou o nome que preferir)
   - **Database Password**: Crie uma senha forte e **SALVE ELA**
   - **Region**: Escolha `South America (São Paulo)` para melhor performance no Brasil
   - **Pricing Plan**: Selecione **Free** (gratuito)
4. Clique em **Create new project**
5. ⏳ Aguarde 2-3 minutos enquanto o projeto é criado

### 3️⃣ Obter as Credenciais (API Keys)

1. Quando o projeto estiver pronto, vá em **Settings** (ícone de engrenagem no menu lateral)
2. Clique em **API** na seção de configurações
3. Você verá duas informações importantes:

   **📍 Project URL**
   ```
   https://seuprojeto.supabase.co
   ```
   
   **🔑 anon public key** (clique em "Reveal" para ver)
   ```
   eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

4. **COPIE ESSAS DUAS INFORMAÇÕES** - você vai precisar delas!

### 4️⃣ Criar as Tabelas do Banco de Dados

1. No menu lateral, clique em **SQL Editor**
2. Clique em **+ New query**
3. Abra o arquivo `SUPABASE_SCHEMA.md` que está no projeto
4. Copie **TODO** o código SQL do arquivo
5. Cole no editor SQL do Supabase
6. Clique em **Run** (ou aperte Ctrl/Cmd + Enter)
7. ✅ Você verá a mensagem "Success. No rows returned"

### 5️⃣ Verificar se Deu Certo

1. Vá em **Table Editor** no menu lateral
2. Você deve ver 3 tabelas:
   - ✅ `profiles`
   - ✅ `avaliacoes`
   - ✅ `contratos`
3. Clique em cada tabela para verificar que foi criada corretamente

### 6️⃣ Adicionar Variáveis de Ambiente

Agora você precisa adicionar as credenciais do Supabase no projeto.

#### 🖥️ No seu computador (desenvolvimento local):

1. **Copie o arquivo de exemplo**:
   - Na raiz do projeto, copie o arquivo `.env.example` para `.env`:
   ```bash
   cp .env.example .env
   ```

2. **Abra o arquivo `.env`** e substitua os valores:

```env
VITE_SUPABASE_URL=https://seuprojeto.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

3. Substitua pelos valores que você copiou no passo 3 (Project URL e anon public key)
4. Salve o arquivo
5. ✅ O arquivo `.env` está no `.gitignore`, então suas credenciais não serão enviadas para o GitHub

#### ☁️ No Vercel (produção):

1. Acesse seu projeto no Vercel: https://vercel.com
2. Vá em **Settings** → **Environment Variables**
3. Adicione duas variáveis:

   **Variável 1:**
   - Name: `VITE_SUPABASE_URL`
   - Value: `https://seuprojeto.supabase.co`
   - Environment: Production, Preview, Development (marque todos)
   
   **Variável 2:**
   - Name: `VITE_SUPABASE_ANON_KEY`
   - Value: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - Environment: Production, Preview, Development (marque todos)

4. Clique em **Save** em cada uma
5. Faça um novo deploy do projeto no Vercel (ou o Vercel vai fazer automaticamente)

### 7️⃣ Configurar Autenticação (Opcional)

Para melhorar a segurança e experiência do usuário:

1. No Supabase, vá em **Authentication** → **Settings**
2. Configure as opções:
   - ✅ **Enable email confirmations**: Desabilite (para testar mais rápido)
   - ✅ **Enable phone confirmations**: Desabilite
   - ✅ **Secure email change**: Habilite
   - ✅ **Secure password change**: Habilite

3. Em **Auth Providers**, você pode configurar login social depois (Google, Facebook, etc.)

## ✅ Testar se Está Funcionando

### Teste 1: Criar uma Conta

1. Abra seu site (local ou no Vercel)
2. Clique em **Começar Grátis** ou **Criar Conta**
3. Preencha o formulário de cadastro
4. Clique em **Criar Conta**
5. ✅ Você deve ser redirecionado para a página de login
6. ✅ Você deve ver "Conta criada com sucesso!"

### Teste 2: Verificar no Supabase

1. Vá no Supabase → **Authentication** → **Users**
2. ✅ Você deve ver o usuário que acabou de criar
3. Vá em **Table Editor** → **profiles**
4. ✅ Você deve ver o perfil do usuário com nome, telefone, creci

### Teste 3: Fazer Login

1. Na página de login do site
2. Digite o e-mail e senha que você criou
3. Clique em **Entrar**
4. ✅ Você deve ser redirecionado para o Dashboard
5. ✅ O Dashboard deve mostrar seus dados

## 🆘 Problemas Comuns

### Erro: "Failed to fetch"
**Solução**: Verifique se as variáveis de ambiente estão corretas no arquivo `.env`

### Erro: "User already registered"
**Solução**: Este e-mail já foi usado. Tente outro e-mail ou delete o usuário no Supabase

### Erro: "Invalid login credentials"
**Solução**: Senha incorreta ou usuário não existe. Verifique e-mail e senha

### Tabelas não aparecem
**Solução**: Certifique-se de que você executou TODO o código SQL. Execute novamente se necessário

### RLS bloqueando acesso
**Solução**: Verifique se as políticas de segurança (Policies) foram criadas corretamente

## 📞 Próximos Passos

Depois de configurar o Supabase:

1. ✅ Teste criar uma conta
2. ✅ Teste fazer login
3. ✅ Teste criar uma avaliação
4. ✅ Teste criar um contrato
5. ✅ Faça deploy no Vercel com as variáveis de ambiente
6. ✅ Configure as credenciais do Mercado Pago

## 🔗 Links Úteis

- Dashboard Supabase: https://app.supabase.com
- Documentação: https://supabase.com/docs
- Status do Supabase: https://status.supabase.com
