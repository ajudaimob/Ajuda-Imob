# 🚨 Pagamento Não Funcionou? Siga Este Guia!

## 🎯 Solução Rápida (Testando Localmente AGORA)

Se você quer testar **AGORA** sem fazer deploy:

### Passo 1: Instalar dependências do backend

```bash
npm install express mercadopago cors
```

### Passo 2: Editar `backend-local.js`

Abra o arquivo `backend-local.js` e na linha 12, substitua:

```javascript
const MERCADOPAGO_ACCESS_TOKEN = 'TEST-seu-token-aqui';
```

Por:

```javascript
const MERCADOPAGO_ACCESS_TOKEN = 'SEU-TOKEN-REAL-AQUI';
```

### Passo 3: Rodar o backend

```bash
node backend-local.js
```

Deve aparecer:
```
✅ Backend rodando em http://localhost:3000
✅ Pronto para receber pagamentos!
```

### Passo 4: Atualizar o frontend

Abra `src/app/services/mercadopago.ts` e mude a linha 20:

**ANTES:**
```typescript
const response = await fetch('/api/create-payment', {
```

**DEPOIS:**
```typescript
const response = await fetch('http://localhost:3000/api/create-payment', {
```

### Passo 5: Rodar o frontend

```bash
# Em OUTRO terminal
pnpm dev
```

### Passo 6: Testar!

1. Abra http://localhost:5173
2. Clique em um plano
3. Preencha os dados
4. Clique em "Ir para Pagamento"

**Agora deve funcionar!** 🎉

---

## 📊 Ainda com Problema?

### Cenário 1: "Failed to fetch"

**O que está acontecendo**: Frontend não consegue conectar com backend

**Solução**:
1. Certifique-se que o backend está rodando (passo 3 acima)
2. Veja se apareceu a mensagem "✅ Backend rodando"
3. Verifique se mudou a URL no frontend (passo 4)

### Cenário 2: "Access Token inválido"

**O que está acontecendo**: Credenciais erradas

**Solução**:
1. Acesse: https://www.mercadopago.com.br/developers/panel/app
2. Copie o **Access Token de TESTE** (começa com TEST-)
3. Cole no arquivo `backend-local.js` na linha 12
4. Reinicie o backend (Ctrl+C e depois `node backend-local.js`)

### Cenário 3: Erro "Cannot find module 'mercadopago'"

**O que está acontecendo**: Dependências não instaladas

**Solução**:
```bash
npm install express mercadopago cors
```

### Cenário 4: Console mostra erro em vermelho

**Solução**:
1. Abra o Console do navegador (F12)
2. Copie o erro
3. Procure no TROUBLESHOOTING.md

---

## ✅ Checklist Completo

- [ ] Criei conta no Mercado Pago
- [ ] Copiei Access Token de TESTE
- [ ] Instalei: `npm install express mercadopago cors`
- [ ] Colei o token no `backend-local.js`
- [ ] Rodei: `node backend-local.js`
- [ ] Vi a mensagem "✅ Backend rodando"
- [ ] Mudei a URL em `src/app/services/mercadopago.ts`
- [ ] Rodei: `pnpm dev` em outro terminal
- [ ] Testei o pagamento

---

## 🎓 Entendendo o Problema

O Mercado Pago precisa de um **backend** (servidor) para criar pagamentos com segurança.

**Por que não funciona direto no navegador?**
- O Access Token (credencial secreta) não pode ficar exposto no frontend
- É inseguro processar pagamentos direto no navegador

**Soluções:**
1. **Backend local** (esta página) - para testes
2. **Deploy no Vercel** (produção) - para site real

---

## 🚀 Próximo Passo: Deploy Real

Quando quiser publicar o site de verdade:

```bash
vercel --prod
```

Configure as variáveis no Vercel:
- VITE_MERCADOPAGO_PUBLIC_KEY
- MERCADOPAGO_ACCESS_TOKEN
- VITE_APP_URL

Veja o guia completo em: `SETUP_MERCADOPAGO.md`

---

## 🆘 Ainda não resolveu?

Me envie:

1. O erro que aparece no console (F12)
2. O erro que aparece no terminal do backend
3. Print da tela

Com essas informações eu resolvo rapidinho! 💪
