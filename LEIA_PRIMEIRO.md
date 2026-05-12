# ⚠️ IMPORTANTE - LEIA PRIMEIRO!

## O site está rodando, MAS o cadastro e login NÃO funcionam ainda!

O arquivo `.env` foi criado com valores **temporários de exemplo** apenas para o site não dar erro.

**Para o sistema funcionar DE VERDADE (cadastro, login, banco de dados), você PRECISA:**

## 🚀 Configurar o Supabase (15 minutos)

### Passo 1: Criar conta no Supabase
1. Acesse: https://supabase.com
2. Clique em "Start your project"
3. Faça login com GitHub ou crie conta com e-mail

### Passo 2: Criar projeto
1. Clique em "New Project"
2. Nome: `ajuda-imob`
3. Senha do banco: crie uma senha forte e **SALVE**
4. Região: **South America (São Paulo)**
5. Plano: **Free** (gratuito)
6. Aguarde 2-3 minutos

### Passo 3: Pegar suas credenciais
1. No projeto, vá em **Settings** → **API**
2. Copie dois valores:
   - **Project URL**: `https://xxxxx.supabase.co`
   - **anon public key**: clique em "Reveal" e copie a chave grande

### Passo 4: Criar tabelas no banco
1. No Supabase, vá em **SQL Editor**
2. Abra o arquivo `SUPABASE_SCHEMA.md` deste projeto
3. Copie TODO o código SQL
4. Cole no SQL Editor do Supabase
5. Clique em **Run**

### Passo 5: Adicionar suas credenciais
1. Abra o arquivo `.env` na raiz deste projeto
2. Substitua os valores de exemplo pelos SEUS valores:
   ```env
   VITE_SUPABASE_URL=https://seuprojeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua_chave_real_aqui
   ```
3. Salve o arquivo

### Passo 6: Reiniciar o servidor
1. Pare o servidor (Ctrl+C no terminal)
2. Inicie novamente: `pnpm run dev`
3. ✅ Pronto! Agora cadastro e login funcionam!

## 📚 Guias Completos

- **CONFIGURAR_SUPABASE.md** - Guia detalhado passo a passo com imagens
- **SUPABASE_SCHEMA.md** - Código SQL completo para criar as tabelas

## ❓ Precisa de Ajuda?

Se tiver dúvidas, abra o arquivo `CONFIGURAR_SUPABASE.md` que tem instruções mais detalhadas!
