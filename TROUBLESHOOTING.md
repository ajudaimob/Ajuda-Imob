# 🔧 Troubleshooting - Problemas com Pagamento

## 🔍 Diagnóstico Rápido

### Erro 1: "Failed to fetch" ou "Network Error"

**Causa**: As APIs não estão acessíveis

**Solução**:

1. **Verifique se fez deploy no Vercel**
   ```bash
   vercel --prod
   ```
   
   ⚠️ **O pagamento NÃO funciona em localhost!** Precisa estar no Vercel.

2. **Se já fez deploy, verifique a URL**
   
   Em `.env`, atualize:
   ```bash
   VITE_APP_URL=https://seu-projeto.vercel.app
   ```
   
   Depois faça redeploy:
   ```bash
   vercel --prod
   ```

---

### Erro 2: "Public Key não configurada"

**Causa**: Variáveis de ambiente não foram carregadas

**Solução**:

1. **No Vercel**, vá em:
   - Settings → Environment Variables
   - Adicione:
     - `VITE_MERCADOPAGO_PUBLIC_KEY` = Sua chave de teste
     - `MERCADOPAGO_ACCESS_TOKEN` = Seu token de teste
     - `VITE_APP_URL` = https://seu-projeto.vercel.app

2. **Faça Redeploy** (importante!):
   ```bash
   vercel --prod
   ```

3. **Verifique se as credenciais estão corretas**:
   - Acesse: https://www.mercadopago.com.br/developers/panel/app
   - Copie novamente as credenciais de **TESTE**
   - Cole no Vercel

---

### Erro 3: "Access Token inválido"

**Causa**: Token errado ou incompleto

**Solução**:

1. Acesse: https://www.mercadopago.com.br/developers/panel/app
2. Certifique-se de copiar o token **COMPLETO** (começa com `TEST-`)
3. Cole no Vercel em `MERCADOPAGO_ACCESS_TOKEN`
4. Redeploy

---

### Erro 4: "CORS Error"

**Causa**: API bloqueando requisições

**Solução**: Já está configurado no código, mas verifique se o deploy foi feito corretamente.

---

### Erro 5: Página fica carregando e nada acontece

**Causa**: API não está respondendo

**Diagnóstico**:

1. Abra o Console do navegador (F12)
2. Vá em "Network" (Rede)
3. Clique em "Ir para Pagamento"
4. Veja se aparece erro na aba Network

**Soluções**:

- Se aparecer **404**: API não foi deployada
- Se aparecer **500**: Erro no servidor (credenciais erradas)
- Se aparecer **Failed to fetch**: URL errada

---

## ✅ Checklist de Verificação

Execute este checklist:

### Passo 1: Verificar Credenciais

```bash
# Acesse https://www.mercadopago.com.br/developers/panel/app
# Copie as credenciais de TESTE (não produção!)
```

- [ ] Public Key começa com `TEST-`
- [ ] Access Token começa com `TEST-`
- [ ] Ambos foram copiados completos (sem cortar)

### Passo 2: Verificar Vercel

```bash
vercel env ls
```

Deve mostrar:
- ✅ VITE_MERCADOPAGO_PUBLIC_KEY
- ✅ MERCADOPAGO_ACCESS_TOKEN
- ✅ VITE_APP_URL

Se não aparecer, adicione manualmente no painel do Vercel.

### Passo 3: Verificar Deploy

```bash
vercel --prod
```

Após deploy, teste novamente.

### Passo 4: Verificar Logs

No Vercel Dashboard:
1. Seu Projeto → **Functions**
2. Clique em `/api/create-payment`
3. Veja os logs de erro

---

## 🛠️ Solução Alternativa: Rodar Backend Local

Se quiser testar AGORA sem esperar deploy:

### 1. Criar backend local

```bash
mkdir backend
cd backend
npm init -y
npm install express mercadopago cors dotenv
```

### 2. Criar `backend/server.js`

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
  try {
    const { plano, email, nome, cpf, telefone } = req.body;

    console.log('Recebendo pagamento:', { plano, email, nome });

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
        phone: { number: telefone?.replace(/\D/g, '') || '' },
        identification: {
          type: 'CPF',
          number: cpf?.replace(/\D/g, '') || ''
        }
      },
      back_urls: {
        success: 'http://localhost:5173/dashboard',
        failure: 'http://localhost:5173/checkout?status=failure',
        pending: 'http://localhost:5173/checkout?status=pending'
      },
      auto_return: 'approved',
    };

    const response = await mercadopago.preferences.create(preference);

    console.log('Pagamento criado:', response.body.id);

    res.json({
      success: true,
      preferenceId: response.body.id,
      initPoint: response.body.sandbox_init_point,
    });
  } catch (error) {
    console.error('ERRO:', error);
    res.status(500).json({
      error: 'Erro ao processar pagamento',
      details: error.message
    });
  }
});

app.post('/api/webhook', (req, res) => {
  console.log('Webhook recebido:', req.body);
  res.sendStatus(200);
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ Backend rodando em http://localhost:${PORT}`);
  console.log('✅ Pronto para receber pagamentos!');
});
```

### 3. Criar `backend/.env`

```bash
MERCADOPAGO_ACCESS_TOKEN=TEST-seu-token-aqui
```

### 4. Rodar backend

```bash
node server.js
```

Deve aparecer:
```
✅ Backend rodando em http://localhost:3000
✅ Pronto para receber pagamentos!
```

### 5. Atualizar frontend

Em `src/app/services/mercadopago.ts`, linha 20, mude para:

```typescript
const response = await fetch('http://localhost:3000/api/create-payment', {
```

### 6. Testar novamente

```bash
# Em outro terminal
pnpm dev
```

Agora deve funcionar! 🎉

---

## 📋 Debug Checklist Completo

Execute passo a passo:

### 1. Verificar console do navegador

```
F12 → Console
```

Se aparecer erro em vermelho, copie e me envie.

### 2. Verificar aba Network

```
F12 → Network → Clique em "Ir para Pagamento"
```

Procure por `/api/create-payment`:
- **Status 200**: ✅ Funcionou
- **Status 404**: ❌ API não encontrada (não deployou)
- **Status 500**: ❌ Erro no servidor (credenciais erradas)
- **Failed**: ❌ Não conseguiu conectar

### 3. Verificar se Public Key está no código

Adicione um console.log temporário em `src/app/services/mercadopago.ts`:

```typescript
const publicKey = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY;

console.log('Public Key:', publicKey); // ADICIONE ESTA LINHA

if (!publicKey) {
  throw new Error('Chave pública do Mercado Pago não configurada');
}
```

Se aparecer `undefined`, a variável não está configurada.

### 4. Verificar logs do Vercel

No Vercel Dashboard:
1. Vá em **Functions**
2. Clique em `/api/create-payment`
3. Veja os logs

Se aparecer erro, me envie.

---

## 🆘 Ainda não funciona?

Me envie estas informações:

1. **Erro que aparece no console** (F12 → Console)
2. **Status da requisição** (F12 → Network)
3. **Você fez deploy no Vercel?** (Sim/Não)
4. **Variáveis de ambiente estão configuradas?** (Sim/Não)
5. **Credenciais são de TESTE ou PRODUÇÃO?**

Com essas informações eu te ajudo a resolver! 🚀
