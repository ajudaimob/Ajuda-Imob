# Ajuste de contas André e Maristela

Sistema de aportes com juros simples a cada 30 dias (sempre sobre o valor original de cada entrada), abatimentos (resgate em dinheiro ou compra) e saldo total da conta corrente.

Publicado na Vercel como projeto próprio (igual ao Frota e ao Estacionamento), com **Root Directory = `public/contas`**, no endereço **contas.ajudaimob.com.br** (fora do menu do site e marcado para não aparecer no Google).

Arquivos:

- `public/contas/index.html` — o sistema
- Cadastro de logins: funções `contas_salvar_login` e `contas_excluir_login` no banco (só o master usa; não precisa de chave secreta na Vercel)
- `CONTAS_SUPABASE.sql` — tabelas `contas_*` e regras de acesso (mesmo projeto do Supabase do Frota)

## Acesso

- **Master** (André, mesmo login do Frota e do Estacionamento): altera tudo e cadastra usuários em **Usuários e senhas**.
- **Leitor** (ex.: Maristela): entra só com o usuário (ex.: `maristela`) e vê apenas as contas marcadas para ele. As regras do banco (RLS) garantem isso.
