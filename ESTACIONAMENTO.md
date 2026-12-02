# Estacionamento

Sistema de pátio para estacionamento e lavação: foto da placa com leitura automática, entrada com horário automático, saída com cálculo de diárias (R$ 25,00 por 24 h, ajustável), tabela de lavação, contagem de pátio dia a dia e fechamento do mês.

Publicado na Vercel como projeto próprio (igual ao Frota), com **Root Directory = `public/estacionamento`**.

Arquivos:

- `public/estacionamento/index.html` — o sistema (página própria, igual ao Frota)
- `public/estacionamento/api/ler-placa.mjs` — leitura da placa pela foto (usa a API do Claude)
- `ESTACIONAMENTO_SUPABASE.sql` — tabelas do banco (separadas das do Frota)

## Como funciona o acesso

1. **Conta do estacionamento (uma vez por celular):** cada celular entra com o e-mail e a senha de uma conta do Supabase liberada para o estacionamento. Fica salvo no aparelho.
2. **Atendente (todo turno):** cada funcionário toca no próprio nome e digita o PIN. O usuário **master** cadastra funcionários, preços, despesas e vê o fechamento.

Ninguém precisa ter conta no Claude.

## Configuração (uma vez só)

### 1. Banco de dados (Supabase)
1. Abra o projeto do Supabase usado pelo Frota.
2. **Authentication → Users → Add user → Create new user**: crie a conta do estacionamento (ex.: `estacionamento@ajudaimob.com.br`) com uma senha forte e marque **Auto Confirm User**.
3. Abra o arquivo `ESTACIONAMENTO_SUPABASE.sql`, troque `TROQUE-PELO-EMAIL@exemplo.com` pelo e-mail criado no passo anterior.
4. **SQL Editor → New query**: cole o arquivo inteiro e clique em **Run**.

### 2. Leitura automática da placa (Vercel)
1. Crie uma chave em https://console.anthropic.com (menu **API Keys**) e coloque créditos na conta.
2. Na Vercel, projeto do estacionamento → **Settings → Environment Variables** → adicione `ANTHROPIC_API_KEY` com a chave.
3. Faça um novo deploy (ou publique este código, que já gera o deploy).

Sem essa chave o sistema funciona normalmente; o atendente só precisa digitar a placa.

### 3. Primeiro acesso
1. Abra o endereço do projeto do estacionamento na Vercel no celular.
2. Entre com o e-mail e a senha da conta do estacionamento.
3. Crie o usuário master (nome + PIN).
4. Aba **Lavação**: cadastre os tipos e valores.
5. Aba **Ajustes**: cadastre os funcionários e confira o valor da diária.

Dica: no celular, use **Adicionar à tela inicial** para abrir como aplicativo.

## Para liberar outro e-mail
No SQL Editor do Supabase:

```sql
insert into public.estac_acesso (email) values ('outro@email.com') on conflict do nothing;
```
