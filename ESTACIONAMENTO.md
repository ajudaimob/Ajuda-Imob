# Estacionamento

Sistema de pátio para estacionamento e lavação: foto da placa com leitura automática, entrada com horário automático, saída com cálculo de diárias (R$ 25,00 por 24 h, ajustável), tabela de lavação, contagem de pátio dia a dia e fechamento do mês.

Publicado na Vercel como projeto próprio (igual ao Frota), com **Root Directory = `public/estacionamento`**.

Arquivos:

- `public/estacionamento/index.html` — o sistema (página própria, igual ao Frota)
- `public/estacionamento/api/ler-placa.mjs` — leitura da placa pela foto (usa a API do Claude)
- `ESTACIONAMENTO_SUPABASE.sql` — tabelas do banco (separadas das do Frota)

## Como funciona o acesso

Cada pessoa tem o próprio login (usuário e senha do Supabase Auth). Funcionários entram só com o usuário (ex.: `gustavo`), que vira `gustavo@estacionamento.ajudaimob.com.br` por trás, sem precisar de e-mail de verdade. O **master** (André) cadastra funcionários, troca senhas e desativa em **Ajustes**. Só o master altera ajustes, usuários e tabela de lavação (garantido pelas regras do banco).

Os logins são criados por funções no banco (`ESTACIONAMENTO_SUPABASE_2_LOGINS.sql` e `ESTACIONAMENTO_SUPABASE_3_FUNCIONARIOS.sql`), sem chave secreta na Vercel.

**Cobrança na entrada e recibo:** a entrada registra as diárias pagas (1 por padrão), a lavação e a forma de pagamento (`pgEntrada`) e abre o recibo em imagem/texto para enviar pelo WhatsApp (compartilhar imagem no celular, ou link wa.me com o texto para o número do cliente). A saída cobra só a diferença (`pgSaida`) e gera o recibo de saída. O fechamento soma os pagamentos pela data em que foram recebidos.

**Tabela de preços (Ajustes):** preço normal (Diária R$ 50 a cada 24h com tolerância; Hora R$ 30 sem tolerância; Diária moto R$ 25) e datas especiais (31/12/2026: Meia diária até 18:00 R$ 80; Diária Réveillon R$ 150; Moto Réveillon R$ 75). A entrada mostra só as tarifas do dia; valores editáveis por todos na cobrança. Excedente na saída: por hora, por diária ou, no 'até horário', pela diária do dia. Fica em `config/precos`.

**Financeiro (master):** divisão semanal, semana de sábado a sexta, acerto na sexta. Estacionamento (diárias + mensalidades): André 50%, Arthur 25%, Gustavo 25%. Lavação e polimento: André 10% (repasse sobre o faturamento), Arthur 45%, Gustavo 45%. Regras editáveis (`config/divisao`); semanas pagas ficam em `acertos/<data do sábado>`. Funcionários podem alterar a tabela de lavação/polimento e o valor na hora de cobrar (`ESTACIONAMENTO_SUPABASE_4_PERMISSOES.sql`).

**Mensalistas:** aba Mensal. Qualquer atendente cadastra, recebe e altera o valor. Os recebimentos ficam em `meses/<mês>/mensalidades` e entram no fechamento do mês de referência. Na entrada do pátio, o cliente pode ser marcado como mensalista (não cobra diária). A placa é opcional: sem placa, basta descrever o veículo.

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
