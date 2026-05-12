# 🚀 Setup Mercado Pago - Passo a Passo

## 📋 Pré-requisitos

- Conta no Mercado Pago (gratuita)
- Projeto deployado no Vercel (ou outro hosting)

---

## 1️⃣ Criar Conta no Mercado Pago

### Passo 1: Acessar o site
- Acesse: https://www.mercadopago.com.br
- Clique em **"Criar conta"**
- Preencha seus dados

### Passo 2: Ativar conta de vendedor
- Após criar conta, acesse **"Minha conta"**
- Vá em **"Dados do negócio"**
- Preencha informações da sua empresa/atividade

---

## 2️⃣ Obter Credenciais de Teste

### Passo 1: Acessar painel de desenvolvedores
- Acesse: https://www.mercadopago.com.br/developers/panel/app
- Faça login com sua conta Mercado Pago
- Clique em **"Criar aplicação"**

### Passo 2: Criar aplicação
- **Nome**: Ajuda Imob
- **Modelo de integração**: Online Payments
- **Nome do produto/serviço**: Sistema de gestão para corretores
- Clique em **"Criar aplicação"**

### Passo 3: Copiar credenciais de TESTE
Após criar, você verá:

```
Credenciais de teste
--------------------
Public Key: TEST-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
Access Token: TEST-xxxxxxxxxxxxx-xxxxxx-xxxxxxxxxxxxx
```

**IMPORTANTE:** Use as credenciais de TESTE para desenvolvimento!

---

## 3️⃣ Configurar no Projeto

### Passo 1: Atualizar arquivo .env

Abra o arquivo `.env` na raiz do projeto e cole suas credenciais:

```bash
# Mercado Pago - Credenciais de TESTE
VITE_MERCADOPAGO_PUBLIC_KEY=TEST-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxxxxxxx-xxxxxx-xxxxxxxxxxxxx

# URL da aplicação
VITE_APP_URL=http://localhost:5173
```

### Passo 2: Configurar variáveis no Vercel

Se já fez deploy no Vercel:

1. Acesse seu projeto no dashboard Vercel
2. Vá em **Settings → Environment Variables**
3. Adicione as variáveis:

```
VITE_MERCADOPAGO_PUBLIC_KEY = TEST-sua-chave-aqui
MERCADOPAGO_ACCESS_TOKEN = TEST-seu-token-aqui
VITE_APP_URL = https://seu-dominio.vercel.app
```

4. Clique em **Save**
5. Faça **Redeploy** do projeto

---

## 4️⃣ Instalar Dependências

```bash
pnpm install
```

Isso vai instalar o pacote `mercadopago` que foi adicionado.

---

## 5️⃣ Testar Localmente

### Passo 1: Iniciar servidor de desenvolvimento

```bash
pnpm dev
```

### Passo 2: Acessar a aplicação

- Abra: http://localhost:5173
- Vá em **Planos** e clique em **"Assinar Básico"**
- Preencha os dados do checkout
- Clique em **"Confirmar Pagamento"**

### Passo 3: Testar pagamento

Use estes **cartões de teste** do Mercado Pago:

#### ✅ Cartão que APROVA
```
Número: 5031 4332 1540 6351
Nome: APRO
CVV: 123
Validade: 11/25
CPF: Qualquer CPF válido
```

#### ❌ Cartão que RECUSA
```
Número: 5031 4332 1540 6351
Nome: OTHE
CVV: 123
Validade: 11/25
```

#### 💰 Outros cartões de teste
- **CONT**: Pendente
- **CALL**: Rejeitado (ligar para autorizar)
- **FUND**: Rejeitado (saldo insuficiente)
- **SECU**: Rejeitado (código de segurança inválido)
- **EXPI**: Rejeitado (cartão expirado)
- **FORM**: Rejeitado (erro no formulário)

Lista completa: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-cards

---

## 6️⃣ Configurar Webhook (Notificações)

O webhook permite que você seja notificado quando um pagamento é aprovado/rejeitado.

### Passo 1: Fazer deploy no Vercel

Você precisa de uma URL pública. Faça deploy do projeto:

```bash
vercel --prod
```

### Passo 2: Configurar URL do webhook

1. Acesse: https://www.mercadopago.com.br/developers/panel/app
2. Selecione sua aplicação **Ajuda Imob**
3. Vá em **"Webhooks"** (menu lateral)
4. Clique em **"Configurar webhooks"**
5. Cole a URL:
   ```
   https://seu-dominio.vercel.app/api/webhook
   ```
6. Marque os eventos:
   - ✅ Pagamentos
   - ✅ Devoluções
7. Clique em **"Salvar"**

### Passo 3: Testar webhook

Faça um pagamento de teste e verifique os logs no Vercel:
- Vercel Dashboard → Seu Projeto → **Functions**
- Clique em `/api/webhook` para ver os logs

---

## 7️⃣ Modo Produção (Credenciais Reais)

⚠️ **ATENÇÃO**: Só use em produção quando estiver tudo testado!

### Passo 1: Obter credenciais de produção

No painel do Mercado Pago:
1. Vá em **Credenciais**
2. Mude de **"Teste"** para **"Produção"**
3. Copie as novas credenciais:
   ```
   Public Key: APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   Access Token: APP_USR-xxxxxxxxxxxxx-xxxxxx-xxxxxxxxxxxxx
   ```

### Passo 2: Atualizar variáveis no Vercel

Substitua as credenciais de `TEST-` por `APP_USR-` no Vercel.

### Passo 3: Homologação Mercado Pago

Antes de ir para produção, o Mercado Pago exige homologação:
1. Faça pelo menos 3 transações de teste
2. Acesse: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/production
3. Siga o checklist de homologação

---

## 8️⃣ Troubleshooting

### Erro: "Public Key não configurada"
- Verifique se o `.env` tem `VITE_MERCADOPAGO_PUBLIC_KEY`
- Reinicie o servidor (`pnpm dev`)

### Erro: "Access Token inválido"
- Verifique se o token está correto (copie novamente do painel)
- Certifique-se de usar credenciais de TESTE em desenvolvimento

### Pagamento não redireciona
- Verifique se o `VITE_APP_URL` está correto
- Em produção, use a URL completa (ex: `https://ajudaimob.com.br`)

### Webhook não recebe notificações
- Certifique-se de que a URL está pública (Vercel/Netlify)
- Verifique os logs da function no Vercel
- Teste manualmente com Postman enviando POST para `/api/webhook`

---

## 9️⃣ Próximos Passos

Após configurar o Mercado Pago:

1. **Integrar com banco de dados** (Supabase)
   - Salvar assinaturas dos usuários
   - Controlar status de pagamento
   - Gerenciar planos ativos

2. **Configurar emails transacionais**
   - Confirmação de pagamento
   - Boleto gerado
   - Renovação de assinatura

3. **Implementar painel de admin**
   - Ver pagamentos recebidos
   - Cancelar assinaturas
   - Gerar relatórios

4. **Adicionar assinaturas recorrentes**
   - O Mercado Pago tem API específica para assinaturas
   - Documentação: https://www.mercadopago.com.br/developers/pt/docs/subscriptions

---

## 📚 Documentação Oficial

- **Checkout Transparente**: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/landing
- **Webhooks**: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/webhooks
- **Cartões de Teste**: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-cards
- **SDKs**: https://www.mercadopago.com.br/developers/pt/docs/sdks-library/server-side

---

## 🆘 Suporte

- **Mercado Pago**: https://www.mercadopago.com.br/developers/pt/support
- **Comunidade**: https://www.mercadopago.com.br/developers/pt/community

---

✅ **Checklist Rápido:**

- [ ] Criar conta no Mercado Pago
- [ ] Criar aplicação no painel de desenvolvedores
- [ ] Copiar credenciais de TESTE
- [ ] Atualizar arquivo `.env`
- [ ] Executar `pnpm install`
- [ ] Testar localmente com cartão de teste
- [ ] Fazer deploy no Vercel
- [ ] Configurar webhook
- [ ] Testar pagamento completo
- [ ] (Opcional) Migrar para produção

🎉 Pronto! Seu sistema de pagamento está configurado!
