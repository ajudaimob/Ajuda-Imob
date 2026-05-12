# 🚀 Início Rápido - Mercado Pago

## ⚡ Testando AGORA (5 minutos)

### 1. Obter Credenciais de Teste

1. **Acesse**: https://www.mercadopago.com.br/developers/panel/app
2. **Crie uma aplicação** chamada "Ajuda Imob"
3. **Copie as credenciais de TESTE**

### 2. Configurar no Projeto

Abra o arquivo `.env` e cole suas credenciais:

```bash
VITE_MERCADOPAGO_PUBLIC_KEY=TEST-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxxxxxxx-xxxxxx-xxxxxxxxxxxxx
VITE_APP_URL=http://localhost:5173
```

### 3. Instalar e Rodar

```bash
# Instalar dependências (se ainda não fez)
pnpm install

# Iniciar servidor
pnpm dev
```

### 4. Testar

1. Abra: http://localhost:5173
2. Clique em um plano: **"Assinar Básico"**
3. Preencha os dados:
   - Nome: Seu nome
   - Email: seu@email.com
   - CPF: 123.456.789-00 (qualquer CPF válido)
   - Telefone: (11) 99999-9999
4. Clique em **"Ir para Pagamento"**

**PROBLEMA ESPERADO**: Vai dar erro porque as APIs precisam estar no Vercel! ⬇️

---

## 🌐 Fazer Funcionar (Deploy no Vercel)

O Mercado Pago precisa de uma API backend, que só funciona em produção.

### Opção 1: Deploy Completo no Vercel (Recomendado)

```bash
# Instalar Vercel CLI
npm i -g vercel

# Fazer login
vercel login

# Deploy
vercel --prod
```

Durante o deploy, configure as variáveis de ambiente:
- `VITE_MERCADOPAGO_PUBLIC_KEY`
- `MERCADOPAGO_ACCESS_TOKEN`
- `VITE_APP_URL` (use a URL do Vercel)

### Opção 2: Backend Local com Express (Para testes)

Se quiser testar localmente, precisa de um backend separado:

**1. Crie uma pasta `backend/` na raiz:**

```bash
mkdir backend
cd backend
npm init -y
npm install express mercadopago cors dotenv
```

**2. Crie `backend/server.js`:**

```javascript
const express = require('express');
const mercadopago = require('mercadopago');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

mercadopago.configure({
  access_token: process.env.MERCADOPAGO_ACCESS_TOKEN
});

app.post('/api/create-payment', async (req, res) => {
  const { plano, email, nome, cpf, telefone } = req.body;

  const preference = {
    items: [{
      title: `Assinatura ${plano.nome} - Ajuda Imob`,
      description: plano.descricao,
      unit_price: plano.preco,
      quantity: 1,
      currency_id: 'BRL',
    }],
    payer: {
      name: nome,
      email: email,
      phone: { number: telefone?.replace(/\D/g, '') },
      identification: {
        type: 'CPF',
        number: cpf?.replace(/\D/g, '')
      }
    },
    back_urls: {
      success: 'http://localhost:5173/dashboard',
      failure: 'http://localhost:5173/checkout',
      pending: 'http://localhost:5173/checkout'
    },
    auto_return: 'approved',
  };

  const response = await mercadopago.preferences.create(preference);
  res.json({
    success: true,
    preferenceId: response.body.id,
    initPoint: response.body.sandbox_init_point,
  });
});

app.listen(3000, () => {
  console.log('✅ Backend rodando em http://localhost:3000');
});
```

**3. Crie `backend/.env`:**

```bash
MERCADOPAGO_ACCESS_TOKEN=TEST-seu-token-aqui
```

**4. Rode o backend:**

```bash
cd backend
node server.js
```

**5. Atualize o serviço no frontend:**

Em `src/app/services/mercadopago.ts`, mude a URL da API:

```typescript
const response = await fetch('http://localhost:3000/api/create-payment', {
  // ...
});
```

Agora vai funcionar localmente! 🎉

---

## 🧪 Cartões de Teste

Quando redirecionar para o Mercado Pago, use estes cartões:

### ✅ Cartão que APROVA
```
Número: 5031 4332 1540 6351
Nome: APRO
CVV: 123
Validade: 11/25
```

### ❌ Cartão que RECUSA
```
Número: 5031 4332 1540 6351
Nome: OTHE
CVV: 123
Validade: 11/25
```

CPF pode ser qualquer um válido (ex: 123.456.789-00).

---

## ✅ Checklist Rápido

- [ ] Criar conta no Mercado Pago
- [ ] Obter credenciais de TEST
- [ ] Configurar `.env`
- [ ] Escolher: Deploy Vercel OU Backend local
- [ ] Testar com cartão de teste
- [ ] Ver pagamento aprovado! 🎉

---

## 🆘 Erros Comuns

### "Failed to fetch"
- ✅ Backend não está rodando
- ✅ URL da API está errada no frontend
- ✅ Não configurou CORS no backend

### "Public Key não configurada"
- ✅ Arquivo `.env` não foi lido (reinicie o servidor)
- ✅ Nome da variável está errado (deve ser `VITE_MERCADOPAGO_PUBLIC_KEY`)

### "Access Token inválido"
- ✅ Copiou o token errado (use o de TESTE, não produção)
- ✅ Token está incompleto (copie tudo)

---

## 📚 Próximos Passos

1. ✅ Testar localmente com backend Express
2. ✅ Fazer deploy completo no Vercel
3. ✅ Configurar webhook para receber notificações
4. ✅ Integrar com banco de dados (Supabase)
5. ✅ Migrar para produção (credenciais reais)

Veja o guia completo em: `SETUP_MERCADOPAGO.md`
