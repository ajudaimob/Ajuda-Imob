# 💳 Guia de Integração de Pagamentos

## 🚀 Sistema Implementado

O Ajuda Imob agora possui uma página de checkout completa com suporte para:
- ✅ PIX (instantâneo)
- ✅ Cartão de Crédito
- ✅ Boleto Bancário

## 📋 Como Funciona

### Fluxo de Pagamento

1. Usuário escolhe um plano na landing page
2. Clica em "Assinar [Plano]"
3. É redirecionado para `/checkout?plano=basico` (ou unico/profissional)
4. Preenche dados pessoais (nome, CPF, email, telefone)
5. Escolhe método de pagamento
6. Confirma o pagamento
7. É redirecionado para `/dashboard`

### Rotas Criadas

```
/checkout → Página de pagamento
/checkout?plano=unico → Checkout com plano Único selecionado
/checkout?plano=basico → Checkout com plano Básico selecionado
/checkout?plano=profissional → Checkout com plano Profissional selecionado
```

---

## 🔧 Integração com Gateway de Pagamento

### Opção 1: Mercado Pago (Recomendado para Brasil)

#### 1. Criar Conta no Mercado Pago

1. Acesse: https://www.mercadopago.com.br
2. Crie uma conta de vendedor
3. Acesse: https://www.mercadopago.com.br/developers

#### 2. Obter Credenciais

1. No painel de desenvolvedores, vá em "Suas integrações"
2. Crie uma nova aplicação
3. Copie suas credenciais:
   - **Public Key**: Começa com `APP_USR-` ou `TEST-`
   - **Access Token**: Chave secreta

#### 3. Configurar no Projeto

Crie um arquivo `.env` na raiz do projeto:

```bash
VITE_MERCADOPAGO_PUBLIC_KEY=TEST-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
VITE_MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxxxxxx
```

#### 4. Implementar Backend

O Mercado Pago exige um backend para processar pagamentos com segurança.

**Opções de Backend:**

##### A) Node.js + Express (Mais simples)

```javascript
// server.js
const express = require('express');
const mercadopago = require('mercadopago');

mercadopago.configure({
  access_token: process.env.MERCADOPAGO_ACCESS_TOKEN
});

const app = express();
app.use(express.json());

// Criar preferência de pagamento
app.post('/api/create-payment', async (req, res) => {
  const { plano, email, nome } = req.body;
  
  const preference = {
    items: [
      {
        title: `Assinatura ${plano.nome}`,
        unit_price: plano.preco,
        quantity: 1,
      }
    ],
    payer: {
      email: email,
      name: nome,
    },
    back_urls: {
      success: 'https://seudominio.com.br/dashboard',
      failure: 'https://seudominio.com.br/checkout',
      pending: 'https://seudominio.com.br/checkout'
    },
    auto_return: 'approved',
  };

  const response = await mercadopago.preferences.create(preference);
  res.json({ id: response.body.id });
});

app.listen(3000);
```

##### B) Serverless (Vercel Functions)

Crie: `api/create-payment.ts`

```typescript
import { VercelRequest, VercelResponse } from '@vercel/node';
import mercadopago from 'mercadopago';

mercadopago.configure({
  access_token: process.env.MERCADOPAGO_ACCESS_TOKEN!
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { plano, email, nome } = req.body;

  const preference = {
    items: [{
      title: `Assinatura ${plano.nome}`,
      unit_price: plano.preco,
      quantity: 1,
    }],
    payer: { email, name: nome },
    back_urls: {
      success: `${process.env.NEXT_PUBLIC_URL}/dashboard`,
      failure: `${process.env.NEXT_PUBLIC_URL}/checkout`,
    }
  };

  const response = await mercadopago.preferences.create(preference);
  res.json({ id: response.body.id });
}
```

#### 5. Atualizar Frontend

Em `src/app/pages/Checkout.tsx`, substitua a função `handlePagamento`:

```typescript
const handlePagamento = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);

  try {
    const response = await fetch('/api/create-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plano: {
          nome: plano.nome,
          preco: plano.preco,
        },
        email,
        nome,
      }),
    });

    const data = await response.json();
    
    // Redirecionar para página de pagamento do Mercado Pago
    window.location.href = `https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=${data.id}`;
  } catch (error) {
    alert('Erro ao processar pagamento');
    setLoading(false);
  }
};
```

---

### Opção 2: Stripe

#### 1. Criar Conta

1. Acesse: https://stripe.com/br
2. Crie uma conta

#### 2. Obter Credenciais

1. Dashboard → Developers → API keys
2. Copie:
   - **Publishable key**: pk_test_...
   - **Secret key**: sk_test_...

#### 3. Instalar SDK

```bash
pnpm add @stripe/stripe-js @stripe/react-stripe-js
```

#### 4. Configurar

Similar ao Mercado Pago, mas com a API do Stripe.

---

### Opção 3: Asaas (Focado em Assinaturas Recorrentes)

1. Acesse: https://www.asaas.com
2. Crie conta de desenvolvedor
3. Obtenha API key
4. Siga documentação: https://docs.asaas.com

---

## 💡 Simulação Atual

No momento, o sistema está em **modo de simulação** para demonstração:

- **PIX**: Gera código fake após 2 segundos
- **Cartão**: Aprova automaticamente após 2 segundos
- **Boleto**: Gera código de barras fake

Para produção, você DEVE integrar com um gateway real.

---

## 🔐 Segurança

### NUNCA exponha credenciais secretas no frontend!

✅ **Correto**: Credenciais no backend (.env)
❌ **Errado**: Credenciais hardcoded no React

### Use variáveis de ambiente:

```bash
# Frontend (.env)
VITE_MERCADOPAGO_PUBLIC_KEY=APP_USR-xxxxxx  # Pode expor

# Backend (.env)
MERCADOPAGO_ACCESS_TOKEN=APP_USR-xxxxxx      # NUNCA expor
```

---

## 📊 Webhooks

Para receber notificações de pagamento aprovado:

### Mercado Pago

```javascript
app.post('/api/webhook/mercadopago', async (req, res) => {
  const { type, data } = req.body;
  
  if (type === 'payment') {
    const paymentId = data.id;
    
    // Buscar detalhes do pagamento
    const payment = await mercadopago.payment.findById(paymentId);
    
    if (payment.status === 'approved') {
      // Ativar assinatura do usuário
      await ativarAssinatura(payment.metadata.user_id);
    }
  }
  
  res.sendStatus(200);
});
```

Configure o webhook URL no painel do Mercado Pago:
`https://seudominio.com.br/api/webhook/mercadopago`

---

## 📱 Teste em Produção

### Mercado Pago - Cartões de Teste

```
Número: 5031 4332 1540 6351
CVV: 123
Validade: 11/25
Nome: APRO (para aprovar) ou OTHE (para recusar)
CPF: Qualquer CPF válido
```

Mais cartões: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-cards

---

## 🚀 Deploy

### Variáveis de Ambiente no Vercel

1. Acesse seu projeto no Vercel
2. Settings → Environment Variables
3. Adicione:
   ```
   MERCADOPAGO_ACCESS_TOKEN = seu-token-aqui
   VITE_MERCADOPAGO_PUBLIC_KEY = sua-chave-publica
   ```

---

## 📞 Suporte dos Gateways

- **Mercado Pago**: https://www.mercadopago.com.br/developers/pt/support
- **Stripe**: https://support.stripe.com
- **Asaas**: https://ajuda.asaas.com

---

## ✅ Checklist de Produção

- [ ] Obter credenciais de produção (não teste)
- [ ] Configurar webhook para receber notificações
- [ ] Implementar backend para processar pagamentos
- [ ] Testar com cartões de teste
- [ ] Configurar banco de dados para armazenar assinaturas
- [ ] Implementar lógica de renovação automática
- [ ] Adicionar sistema de cancelamento
- [ ] Configurar emails transacionais (confirmação, cobrança)
- [ ] Implementar painel de gestão de assinaturas

---

**Arquivos Criados:**
- ✅ `/src/app/pages/Checkout.tsx` - Página de checkout completa
- ✅ `/src/app/routes.tsx` - Rota `/checkout` adicionada  
- ✅ `/src/app/pages/Landing.tsx` - Botões atualizados com links
- ✅ `/.env.example` - Template de variáveis de ambiente
- ✅ `/PAGAMENTOS.md` - Este guia

Pronto para integração com gateway de pagamento real! 🎉
