# SC Imóveis Manutenções

Sistema de chamados de manutenção dos imóveis alugados pela SC Imóveis: o inquilino abre o chamado (CPF, código do imóvel, tipo, descrição e fotos), a equipe avalia, lança orçamentos (o mais barato é escolhido e soma a taxa de 20%), gera os PDFs, registra a aprovação do proprietário e acompanha até a finalização. Tem dashboard com cores por etapa, custos e lucro por mês.

Publicado na Vercel como projeto próprio (igual ao Frota, Contas e Estacionamento), com **Root Directory = `public/manutencao`**, no endereço **manutencao.ajudaimob.com.br** (marcado para não aparecer no Google).

Arquivos:

- `public/manutencao/index.html` — o sistema (página única, ligada ao Supabase)
- `public/manutencao/api/notificar.mjs` — e-mail de aviso de novo chamado e e-mail de teste
- `public/manutencao/lib/html2pdf.bundle.min.js` — gera os PDFs no navegador
- `MANUTENCAO_SUPABASE.sql` — tabelas `manut_*`, regras de acesso, funções e pasta de fotos (mesmo projeto do Supabase do Frota). Pode rodar mais de uma vez.

## Acesso

- **Inquilino**: sem login. Abre o chamado com CPF válido e consulta só o status (protocolo + CPF).
- **Colaboradores**: entram pelo cadeado no topo.
  - **Administrador** (André, mesmo login do Frota/Contas): tudo + Colaboradores + Configurações.
  - **Manutenção**: avalia e conduz os chamados.
  - **Administrativo**: vê a Visão geral e baixa os PDFs, sem alterar.
- Novos colaboradores são criados pelo Administrador em **Colaboradores** (usuário + senha, login `usuário@manutencao.ajudaimob.com.br`), ou com o e-mail de quem já entra em outro sistema do ajudaimob.

## E-mail de aviso

Configurado no projeto da Vercel (Settings → Environment Variables):

| Variável | Exemplo |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | conta que envia (ex.: reservas@scimoveis.com.br) |
| `SMTP_PASS` | senha de app da conta |
| `SMTP_FROM` | `SC Imóveis Manutenções <reservas@scimoveis.com.br>` (opcional) |

Quem recebe o aviso é definido pelo Administrador em **Configurações** (padrão: reservas@scimoveis.com.br). Sem as variáveis SMTP, o sistema funciona normalmente, só não envia e-mail.
