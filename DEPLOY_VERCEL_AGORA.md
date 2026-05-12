# 🚀 Deploy no Vercel - Funcionando em 5 Minutos

## 📋 Pré-requisitos

- Conta no GitHub (gratuita)
- Conta no Vercel (gratuita)
- Credenciais do Mercado Pago (teste)

---

## ✅ PASSO A PASSO COMPLETO

### **1️⃣ Obter Credenciais do Mercado Pago**

1. Acesse: https://www.mercadopago.com.br/developers/panel/app
2. Clique em **"Criar aplicação"**
3. Preencha:
   - Nome: Ajuda Imob
   - Modelo: Online Payments
4. Após criar, copie as credenciais de **TESTE**:
   - ✅ **Public Key** (começa com `TEST-`)
   - ✅ **Access Token** (começa com `TEST-`)

**GUARDE ESSAS DUAS CHAVES!** Vamos usar no passo 5.

---

### **2️⃣ Criar Repositório no GitHub**

1. Acesse: https://github.com/new
2. Nome do repositório: **ajuda-imob**
3. Deixe **Private** (ou Public, tanto faz)
4. **NÃO** marque "Add README"
5. Clique em **"Create repository"**

Após criar, você verá instruções. **NÃO FECHE A PÁGINA!**

---

### **3️⃣ Enviar Código para o GitHub**

No seu terminal, execute estes comandos **UM POR VEZ**:

```bash
# Inicializar git (se ainda não tiver)
git init

# Adicionar todos os arquivos
git add .

# Criar primeiro commit
git commit -m "Deploy inicial Ajuda Imob"

# Adicionar origem (SUBSTITUA pelo SEU link do GitHub)
git remote add origin https://github.com/SEU-USUARIO/ajuda-imob.git

# Renomear branch para main
git branch -M main

# Enviar para GitHub
git push -u origin main
```

**IMPORTANTE**: Na linha do `git remote add origin`, substitua `SEU-USUARIO` pelo seu usuário do GitHub!

Se pedir login, use suas credenciais do GitHub.

---

### **4️⃣ Conectar Vercel ao GitHub**

1. Acesse: https://vercel.com
2. Clique em **"Sign Up"** (ou "Login" se já tem conta)
3. Escolha **"Continue with GitHub"**
4. Autorize o Vercel a acessar seus repositórios
5. Clique em **"Import Project"**
6. Encontre o repositório **ajuda-imob**
7. Clique em **"Import"**

---

### **5️⃣ Configurar Variáveis de Ambiente**

**ANTES DE CLICAR EM DEPLOY**, você precisa configurar as variáveis:

1. Na tela de configuração do projeto, procure **"Environment Variables"**
2. Adicione estas 3 variáveis:

**Variável 1:**
```
Name: VITE_MERCADOPAGO_PUBLIC_KEY
Value: TEST-sua-public-key-aqui
```
*(Cole a Public Key que você copiou no passo 1)*

**Variável 2:**
```
Name: MERCADOPAGO_ACCESS_TOKEN
Value: TEST-seu-access-token-aqui
```
*(Cole o Access Token que você copiou no passo 1)*

**Variável 3:**
```
Name: VITE_APP_URL
Value: https://ajuda-imob.vercel.app
```
*(Ou o nome que o Vercel gerar para seu projeto)*

3. Clique em **"Add"** para cada variável

---

### **6️⃣ Fazer Deploy**

1. Depois de adicionar as 3 variáveis, clique em **"Deploy"**
2. Aguarde ~2 minutos (o Vercel vai instalar tudo e fazer build)
3. Quando terminar, aparecerá **"Congratulations!"** 🎉
4. Clique em **"Visit"** para abrir seu site

---

### **7️⃣ Atualizar VITE_APP_URL**

Após o deploy:

1. Copie a URL do seu site (ex: `https://ajuda-imob-xyz123.vercel.app`)
2. No painel do Vercel, vá em **Settings → Environment Variables**
3. Encontre a variável **VITE_APP_URL**
4. Clique em **"Edit"**
5. Cole a URL completa do seu site
6. Clique em **"Save"**
7. Vá em **Deployments** → Clique nos 3 pontinhos do último deploy → **"Redeploy"**

---

### **8️⃣ TESTAR! 🎉**

1. Acesse seu site: `https://seu-projeto.vercel.app`
2. Clique em **"Assinar Básico"**
3. Preencha os dados:
   - Nome: Seu nome
   - Email: seu@email.com
   - CPF: 123.456.789-00
   - Telefone: (11) 99999-9999
4. Clique em **"Ir para Pagamento"**

**Agora vai redirecionar para o Mercado Pago!** 🚀

---

### **9️⃣ Testar Pagamento**

Na página do Mercado Pago, use este **cartão de teste**:

```
Número: 5031 4332 1540 6351
Nome no cartão: APRO
CVV: 123
Validade: 11/25
CPF: Qualquer CPF válido (ex: 123.456.789-00)
```

Clique em **"Pagar"** e você será redirecionado de volta para o dashboard!

---

## ✅ PRONTO! Seu site está no ar! 🎉

URL do seu site: `https://seu-projeto.vercel.app`

---

## 🔧 Troubleshooting

### Erro ao fazer git push

Se der erro de autenticação:

1. No GitHub, vá em Settings → Developer Settings → Personal Access Tokens
2. Gere um novo token com permissão de "repo"
3. Use o token como senha quando pedir

### Erro "VITE_MERCADOPAGO_PUBLIC_KEY não configurada"

1. Vá no Vercel → Settings → Environment Variables
2. Verifique se as 3 variáveis estão lá
3. Se não estiverem, adicione novamente
4. Faça Redeploy

### Erro 500 ao clicar em "Ir para Pagamento"

**Causa**: Access Token errado

**Solução**:
1. Verifique se copiou o token COMPLETO do Mercado Pago
2. Edite a variável `MERCADOPAGO_ACCESS_TOKEN` no Vercel
3. Faça Redeploy

---

## 📱 Configurar Domínio Locaweb (Opcional)

Depois que tudo estiver funcionando, você pode configurar seu domínio:

1. No Vercel → Settings → Domains
2. Adicione seu domínio (ex: ajudaimob.com.br)
3. Configure o DNS na Locaweb (já expliquei antes)

---

## 🎯 Checklist Completo

- [ ] 1. Obtive credenciais do Mercado Pago
- [ ] 2. Criei repositório no GitHub
- [ ] 3. Fiz git push do código
- [ ] 4. Conectei Vercel ao GitHub
- [ ] 5. Configurei as 3 variáveis de ambiente
- [ ] 6. Fiz deploy
- [ ] 7. Atualizei VITE_APP_URL e redeploy
- [ ] 8. Testei o pagamento com cartão de teste
- [ ] 9. Funcionou! 🎉

---

## 🆘 Precisa de Ajuda?

Me envie:

1. A URL do seu site no Vercel
2. Print do erro (se houver)
3. Print das variáveis de ambiente configuradas

Vou te ajudar a resolver! 💪
