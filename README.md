# 🏠 Ajuda Imob

Sistema profissional para corretores de imóveis gerarem avaliações NBR 14.653 e contratos de compra, venda e locação.

## 🚀 Início Rápido

```bash
# Instalar dependências
pnpm install

# Configurar Mercado Pago (obrigatório)
# Siga as instruções em INICIO_RAPIDO.md

# Rodar em desenvolvimento
pnpm dev
```

## 📋 Funcionalidades

### ✅ Avaliações de Imóveis
- Relatórios técnicos conforme NBR 14.653
- Dados detalhados do imóvel
- Exportação em PDF

### ✅ Contratos
- **Compra e Venda**:
  - Com financiamento bancário
  - À vista
  - Parcelamento direto
  - Permuta
- **Locação residencial e comercial**
- Gestão de comissões (múltiplos parceiros)
- Upload de documentos
- Cláusulas juridicamente válidas

### ✅ Sistema de Pagamento
- **Mercado Pago** integrado
- PIX, Cartão de Crédito, Boleto
- 3 planos de assinatura:
  - **Único**: R$ 29,90 (1 contrato ou avaliação)
  - **Básico**: R$ 89,90/mês (5 contratos + 5 avaliações)
  - **Profissional**: R$ 197,00/mês (ilimitado)

## 🛠️ Tecnologias

- **Frontend**: React 18 + TypeScript + Vite
- **Roteamento**: React Router v7
- **UI**: Radix UI + Tailwind CSS v4
- **Pagamentos**: Mercado Pago SDK
- **Deploy**: Vercel (recomendado)

## 📂 Estrutura do Projeto

```
src/
├── app/
│   ├── pages/           # Páginas principais
│   │   ├── Landing.tsx       # Página inicial pública
│   │   ├── Login.tsx         # Login
│   │   ├── Checkout.tsx      # Checkout Mercado Pago
│   │   ├── Dashboard.tsx     # Dashboard
│   │   ├── NewContract.tsx   # Criar contrato
│   │   └── ...
│   ├── components/
│   │   ├── Layout.tsx        # Layout autenticado
│   │   └── ui/               # Componentes Radix UI
│   ├── services/
│   │   └── mercadopago.ts    # Integração Mercado Pago
│   └── utils/
│       └── contract-templates.ts  # Templates de contratos
api/
├── create-payment.ts    # Serverless function (Vercel)
└── webhook.ts           # Webhook Mercado Pago
```

## 🔧 Configuração

### 1. Mercado Pago

Veja o guia completo: **[INICIO_RAPIDO.md](./INICIO_RAPIDO.md)**

Resumo:
1. Criar conta: https://www.mercadopago.com.br/developers
2. Obter credenciais de teste
3. Configurar `.env`:

```bash
VITE_MERCADOPAGO_PUBLIC_KEY=TEST-xxxxxxxx
MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxx
VITE_APP_URL=http://localhost:5173
```

### 2. Deploy no Vercel

```bash
# Instalar CLI
npm i -g vercel

# Deploy
vercel --prod
```

Configure as variáveis de ambiente no painel do Vercel.

## 📖 Guias

- **[INICIO_RAPIDO.md](./INICIO_RAPIDO.md)** - Setup em 5 minutos
- **[SETUP_MERCADOPAGO.md](./SETUP_MERCADOPAGO.md)** - Guia completo do Mercado Pago
- **[PAGAMENTOS.md](./PAGAMENTOS.md)** - Integração de pagamentos

## 🧪 Testes

### Cartões de Teste (Mercado Pago)

**Aprovado:**
```
Número: 5031 4332 1540 6351
Nome: APRO
CVV: 123
Validade: 11/25
```

**Recusado:**
```
Número: 5031 4332 1540 6351
Nome: OTHE
CVV: 123
```

Mais cartões: https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-cards

## 🗺️ Rotas

```
/                    → Landing page (pública)
/login               → Login
/checkout            → Checkout com Mercado Pago
/dashboard           → Dashboard principal
/dashboard/contratos → Lista de contratos
/dashboard/novo-contrato → Criar contrato
/dashboard/contrato/:id  → Ver contrato
/dashboard/nova-avaliacao → Criar avaliação
/dashboard/avaliacao/:id  → Ver avaliação
```

## 🚧 Próximos Passos

- [ ] Integrar banco de dados (Supabase)
- [ ] Sistema de autenticação completo
- [ ] Gestão de assinaturas (renovação automática)
- [ ] Painel administrativo
- [ ] Emails transacionais
- [ ] Export PDF dos contratos
- [ ] Assinatura digital

## 📝 Licença

Proprietário - Todos os direitos reservados

## 🆘 Suporte

- **Mercado Pago**: https://www.mercadopago.com.br/developers/pt/support
- **Documentação**: Veja os guias na pasta raiz

---

Desenvolvido com ❤️ para corretores de imóveis
