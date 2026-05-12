# 🌐 Conectar Domínio Locaweb ao Vercel

## 📋 Pré-requisitos

- ✅ Site já deployado no Vercel
- ✅ Domínio registrado na Locaweb (ex: ajudaimob.com.br)
- ✅ Acesso ao painel da Locaweb

---

## 🚀 PASSO A PASSO COMPLETO

### **PARTE 1: Configurar no Vercel**

#### Passo 1: Adicionar Domínio no Vercel

1. Acesse: **https://vercel.com/dashboard**
2. Clique no seu projeto **ajuda-imob**
3. Vá na aba **"Settings"**
4. No menu lateral, clique em **"Domains"**
5. No campo "Domain", digite seu domínio **COMPLETO**:
   - **COM www**: `www.ajudaimob.com.br`
   - **SEM www**: `ajudaimob.com.br`
   
   **RECOMENDAÇÃO**: Adicione os DOIS (um de cada vez)

6. Clique em **"Add"**

#### Passo 2: Copiar Registros DNS

Após adicionar, o Vercel vai mostrar os registros DNS necessários.

**IMPORTANTE**: Anote estes valores! Você verá algo assim:

**Para domínio SEM www (ajudaimob.com.br):**
```
Type: A
Name: @
Value: 76.76.21.21
```

**Para domínio COM www (www.ajudaimob.com.br):**
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

**NÃO FECHE ESSA PÁGINA!** Vamos precisar desses valores.

---

### **PARTE 2: Configurar DNS na Locaweb**

#### Passo 1: Acessar Painel Locaweb

1. Acesse: **https://painel.locaweb.com.br**
2. Faça login com suas credenciais

#### Passo 2: Ir para Gestão de DNS

No painel da Locaweb, procure por:
- **"Domínios"** (menu lateral)
- Ou **"Gerenciar DNS"**
- Ou **"Zona DNS"**
- Ou **"DNS Manager"**

Clique no seu domínio (ex: ajudaimob.com.br)

#### Passo 3: Adicionar Registro A (domínio raiz)

1. Clique em **"Adicionar Registro"** ou **"Nova Entrada"**
2. Preencha:
   - **Tipo**: A
   - **Host/Nome**: @ (ou deixe em branco)
   - **Destino/Aponta para**: `76.76.21.21`
   - **TTL**: 3600 (ou deixe padrão)
3. Clique em **"Salvar"** ou **"Adicionar"**

#### Passo 4: Adicionar Registro CNAME (www)

1. Clique novamente em **"Adicionar Registro"**
2. Preencha:
   - **Tipo**: CNAME
   - **Host/Nome**: www
   - **Destino/Aponta para**: `cname.vercel-dns.com`
   - **TTL**: 3600 (ou deixe padrão)
3. Clique em **"Salvar"**

#### Passo 5: Remover Registros Antigos (IMPORTANTE!)

⚠️ **ATENÇÃO**: Se já existirem registros A ou CNAME antigos apontando para outro lugar, você precisa DELETAR eles!

Procure por:
- Registros A com nome @ ou vazio
- Registros CNAME com nome www

Se encontrar registros antigos, delete-os antes de adicionar os novos.

---

### **PARTE 3: Aguardar Propagação**

#### Tempo de Espera

A propagação DNS pode levar de **10 minutos a 48 horas**.

Geralmente leva **1 a 2 horas** na Locaweb.

#### Como Verificar

**Opção 1: Usar DNS Checker**
1. Acesse: https://dnschecker.org
2. Digite seu domínio: `ajudaimob.com.br`
3. Selecione "A" no tipo
4. Clique em "Search"

Se mostrar `76.76.21.21` = ✅ Propagou!

**Opção 2: Verificar direto no Vercel**

1. No Vercel, vá em Settings → Domains
2. Se aparecer um ✅ (checkmark verde) ao lado do domínio = Funcionou!
3. Se aparecer ⚠️ (aviso) = Ainda propagando

---

### **PARTE 4: Configurar SSL (HTTPS)**

O Vercel configura SSL **automaticamente** quando o DNS propagar.

Você NÃO precisa fazer nada!

Após a propagação, seu site estará em:
- ✅ `https://ajudaimob.com.br` (SSL ativado)
- ✅ `https://www.ajudaimob.com.br` (SSL ativado)

---

## 📊 Resumo dos Registros DNS

Na Locaweb, você deve ter **exatamente** estes 2 registros:

```
Tipo    Host/Nome    Valor/Destino           TTL
─────────────────────────────────────────────────
A       @            76.76.21.21             3600
CNAME   www          cname.vercel-dns.com    3600
```

---

## ❓ FAQ - Perguntas Frequentes

### 1. Posso usar apenas www ou apenas sem www?

Sim! Você pode escolher apenas um.

**Recomendação**: Adicione os dois e configure redirecionamento no Vercel.

### 2. Quanto tempo demora para propagar?

Normalmente **1 a 2 horas** na Locaweb.

### 3. Meu site da Locaweb atual vai parar de funcionar?

**SIM!** Quando você mudar o DNS, o site antigo vai parar.

⚠️ **Importante**: Só mude o DNS depois que o site no Vercel estiver 100% funcionando!

### 4. Como testar antes de mudar o DNS?

Use a URL do Vercel primeiro: `https://ajuda-imob-xyz.vercel.app`

Teste tudo lá. Só depois mude o DNS.

### 5. Posso reverter se der problema?

**SIM!** Basta voltar os registros DNS antigos na Locaweb.

Por isso, **anote** os registros atuais antes de mudar!

### 6. O email vai continuar funcionando?

**DEPENDE!** Se você tem email @seudominio.com.br hospedado na Locaweb:

⚠️ **NÃO delete** os registros MX!

Você vai ter:
- Registros A e CNAME → Vercel (site)
- Registros MX → Locaweb (email)

### 7. Posso usar subdomínio? (ex: app.ajudaimob.com.br)

**SIM!** Adicione no Vercel como:
- Domínio: `app.ajudaimob.com.br`
- Na Locaweb, crie CNAME:
  - Nome: `app`
  - Destino: `cname.vercel-dns.com`

---

## 🔧 Troubleshooting

### Erro: "Invalid Configuration"

**Causa**: DNS ainda não propagou

**Solução**: Aguarde mais tempo (até 48h)

---

### Erro: "Domain is already in use"

**Causa**: Domínio já está sendo usado em outro projeto Vercel

**Solução**: 
1. Vá em Settings → Domains
2. Remova o domínio do outro projeto
3. Adicione no projeto correto

---

### Site não abre depois de 48h

**Causa**: DNS configurado errado

**Solução**:
1. Verifique em https://dnschecker.org
2. Se mostrar IP diferente de `76.76.21.21`, o registro A está errado
3. Corrija na Locaweb

---

### Email parou de funcionar

**Causa**: Você deletou os registros MX por engano

**Solução**:
1. Entre em contato com suporte da Locaweb
2. Peça os registros MX corretos
3. Adicione novamente

---

## 📞 Suporte Locaweb

Se tiver dificuldade para encontrar onde configurar DNS:

**Chat**: https://www.locaweb.com.br/atendimento/
**Telefone**: 0800 979 7000
**Email**: atendimento@locaweb.com.br

Diga: "Preciso configurar registros DNS do tipo A e CNAME"

---

## ✅ Checklist Completo

- [ ] 1. Site está deployado e funcionando no Vercel
- [ ] 2. Anotei os registros DNS atuais (backup)
- [ ] 3. Adicionei domínio no Vercel (Settings → Domains)
- [ ] 4. Copiei os valores dos registros (A e CNAME)
- [ ] 5. Acessei painel Locaweb
- [ ] 6. Fui em Gestão de DNS
- [ ] 7. Deletei registros A e CNAME antigos
- [ ] 8. Adicionei registro A: @ → 76.76.21.21
- [ ] 9. Adicionei registro CNAME: www → cname.vercel-dns.com
- [ ] 10. Salvei as alterações
- [ ] 11. Aguardei propagação (1-48h)
- [ ] 12. Verifiquei em dnschecker.org
- [ ] 13. Testei https://meudominio.com.br
- [ ] 14. SSL ativou automaticamente ✅
- [ ] 15. FUNCIONOU! 🎉

---

## 🎯 Próximos Passos

Depois que o domínio conectar:

1. ✅ Teste todos os planos de pagamento
2. ✅ Teste com cartão de teste do Mercado Pago
3. ✅ Configure webhook do Mercado Pago (use domínio real)
4. ✅ Migre credenciais de TESTE para PRODUÇÃO
5. ✅ Faça testes reais de pagamento

---

**Dúvidas?** Me chame que eu te ajudo! 💪
