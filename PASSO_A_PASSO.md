# ✅ PASSO A PASSO - Fazer Funcionar AGORA

## O que causou o erro?

O erro **"Unexpected token '<', "<!DOCTYPE "... is not valid JSON"** significa que:
- Você clicou em "Ir para Pagamento"
- O frontend tentou chamar `/api/create-payment`
- Mas essa API não existe (porque não deployou no Vercel)
- O servidor retornou uma página HTML 404 ao invés de JSON
- Por isso o erro!

## ✅ Solução - Siga EXATAMENTE estes passos:

### **📝 PASSO 1: Obter suas credenciais**

1. Acesse: https://www.mercadopago.com.br/developers/panel/app
2. Clique em **"Criar aplicação"**
3. Preencha:
   - Nome: **Ajuda Imob**
   - Modelo de integração: **Online Payments**
4. Após criar, você verá suas credenciais de **TESTE**
5. **COPIE** o Access Token (começa com `TEST-`)

Exemplo:
```
TEST-1234567890123456-050915-1234567890abcdef1234567890abcdef-123456789
```

---

### **📦 PASSO 2: Instalar dependências do backend**

Abra o terminal e execute:

```bash
npm install express mercadopago cors
```

Aguarde instalar (demora ~30 segundos).

---

### **🔧 PASSO 3: Configurar o backend local**

Abra o arquivo **`server-local.cjs`** (na raiz do projeto)

Encontre a linha 15:
```javascript
const MERCADOPAGO_ACCESS_TOKEN = 'TEST-seu-token-aqui';
```

**SUBSTITUA** por:
```javascript
const MERCADOPAGO_ACCESS_TOKEN = 'TEST-1234567890123456-050915-1234567890abcdef1234567890abcdef-123456789';
```
*(use SEU token real que você copiou no passo 1)*

**SALVE** o arquivo!

---

### **🚀 PASSO 4: Iniciar o backend**

No terminal, execute:

```bash
node server-local.cjs
```

Você DEVE ver:
```
✅ Backend rodando em http://localhost:3000
✅ Pronto para receber pagamentos!
```

✅ **DEIXE ESTE TERMINAL ABERTO!** (não feche)

---

### **⚡ PASSO 5: Iniciar o frontend**

**Abra UM NOVO TERMINAL** (não feche o anterior!)

Execute:

```bash
pnpm dev
```

Você verá:
```
  VITE v6.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
```

---

### **🎉 PASSO 6: TESTAR!**

1. Abra seu navegador
2. Acesse: http://localhost:5173
3. Clique em **"Assinar Básico"** (ou qualquer plano)
4. Preencha:
   - Nome: Seu nome
   - Email: seu@email.com
   - CPF: 123.456.789-00
   - Telefone: (11) 99999-9999
5. Clique em **"Ir para Pagamento"**

**Agora vai funcionar!** Você será redirecionado para o Mercado Pago 🎉

---

### **💳 PASSO 7: Testar pagamento**

Quando abrir a página do Mercado Pago, use este cartão de **TESTE**:

```
Número: 5031 4332 1540 6351
Nome: APRO
CVV: 123
Validade: 11/25
CPF: Qualquer CPF válido
```

Aprove o pagamento e você será redirecionado de volta!

---

## ❌ Se algo der errado:

### Erro: "Cannot find module 'express'"

**Solução**: Você pulou o passo 2. Execute:
```bash
npm install express mercadopago cors
```

---

### Erro: "Failed to fetch" ou "Network error"

**Causa**: O backend não está rodando.

**Solução**: 
1. Veja se o terminal do backend está aberto
2. Se não, execute novamente:
   ```bash
   node server-local.cjs
   ```
3. Veja se aparece "✅ Backend rodando"

---

### Erro: "Access token inválido"

**Causa**: Token errado no `server-local.cjs`

**Solução**:
1. Acesse novamente: https://www.mercadopago.com.br/developers/panel/app
2. Copie o Access Token **COMPLETO**
3. Cole no `server-local.cjs` linha 15
4. **SALVE** o arquivo
5. Reinicie o backend:
   - No terminal do backend, aperte `Ctrl+C`
   - Execute novamente: `node server-local.cjs`

---

### O backend roda mas continua dando erro no frontend

**Solução**: Reinicie o frontend também:
1. No terminal do frontend, aperte `Ctrl+C`
2. Execute: `pnpm dev`
3. Tente novamente

---

## 🎯 Checklist Rápido

Marque o que você já fez:

- [ ] 1. Obtive as credenciais do Mercado Pago
- [ ] 2. Instalei `npm install express mercadopago cors`
- [ ] 3. Colei meu Access Token no `server-local.cjs`
- [ ] 4. Rodei `node server-local.cjs` e vi "✅ Backend rodando"
- [ ] 5. Em OUTRO terminal, rodei `pnpm dev`
- [ ] 6. Testei o pagamento em http://localhost:5173
- [ ] 7. Funcionou! 🎉

---

## 🚀 Próximo Passo (Depois de Funcionar)

Quando quiser publicar o site de verdade (não localhost):

```bash
vercel --prod
```

Configure as variáveis no Vercel e remova a configuração local.

Mas por enquanto, **teste tudo localmente primeiro!** ✅

---

## 🆘 Ainda não funcionou?

Me envie:

1. **Print do erro** que aparece no navegador
2. **Print do terminal do backend** (o que aparece quando roda `node server-local.cjs`)
3. **Me diga**: Você vê "✅ Backend rodando" no terminal?

Com essas informações eu resolvo na hora! 💪
