# 🔧 Corrigir "Failed to Fetch"

## 🎯 O que esse erro significa?

**"Failed to fetch"** = O navegador não conseguiu conectar com a API de pagamento.

## ✅ SOLUÇÃO

Você tem **2 opções**:

---

## 🌐 OPÇÃO 1: Deploy no Vercel (RECOMENDADO)

Se você quer que o site funcione de verdade, precisa fazer deploy:

### Passo 1: Criar repositório no GitHub

```bash
git init
git add .
git commit -m "Initial commit"
```

Crie repositório em: https://github.com/new (nome: ajuda-imob)

```bash
git remote add origin https://github.com/SEU-USUARIO/ajuda-imob.git
git branch -M main
git push -u origin main
```

### Passo 2: Deploy no Vercel

1. Acesse: https://vercel.com
2. Login com GitHub
3. Import projeto **ajuda-imob**
4. **IMPORTANTE**: Antes de deployar, adicione estas variáveis:

```
VITE_MERCADOPAGO_PUBLIC_KEY = TEST-sua-public-key
MERCADOPAGO_ACCESS_TOKEN = TEST-seu-access-token
VITE_APP_URL = https://seu-projeto.vercel.app
```

5. Clique **Deploy**
6. Aguarde 2 minutos
7. **Teste no site deployado!**

---

## 💻 OPÇÃO 2: Backend Local (APENAS PARA TESTE)

⚠️ **Só funciona se você estiver no seu computador local!**

Se você está em ambiente cloud/remoto, essa opção **NÃO VAI FUNCIONAR**.

### Passo 1: Instalar dependências

```bash
npm install express mercadopago cors
```

### Passo 2: Editar server-local.cjs

Linha 15, coloque seu Access Token:

```javascript
const MERCADOPAGO_ACCESS_TOKEN = 'TEST-seu-token-aqui';
```

### Passo 3: Rodar backend

```bash
node server-local.cjs
```

Deve aparecer:
```
✅ Backend rodando em http://localhost:3000
```

### Passo 4: Rodar frontend (NOVO TERMINAL)

```bash
pnpm dev
```

### Passo 5: Testar

Abra: http://localhost:5173

---

## 🔍 Como Saber Qual Usar?

Execute este comando:

```bash
curl http://localhost:3000/api/create-payment
```

**Se der erro "Connection refused"** → Use OPÇÃO 1 (Vercel)

**Se responder algo** → Use OPÇÃO 2 (Backend local)

---

## ❓ Ainda com Dúvida?

**Você está trabalhando em:**
- ✅ Seu computador pessoal? → Use OPÇÃO 2
- ✅ VSCode Web, GitHub Codespaces, Replit? → Use OPÇÃO 1

**Você quer:**
- ✅ Site funcionando de verdade na internet? → Use OPÇÃO 1
- ✅ Só testar localmente? → Use OPÇÃO 2

---

## 🚀 Recomendação

**USE A OPÇÃO 1 (Vercel)**

É mais simples e você já tem o site funcionando de verdade!

Tempo total: **5 minutos**

Siga o guia: `DEPLOY_VERCEL_AGORA.md`

---

## 🆘 Precisa de Ajuda?

Me diga:

1. Você está no seu computador ou em ambiente cloud?
2. Você quer site funcionando de verdade ou só testar?
3. Você tem conta no GitHub?

Com essas respostas eu te guio pelo caminho certo! 💪
