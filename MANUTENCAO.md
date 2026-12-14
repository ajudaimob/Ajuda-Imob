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
  - **Master +** (André e Liliane): tudo, inclusive o **lucro da imobiliária**, Colaboradores e Configurações.
  - **Master** (Raphael): vê e conduz todos os chamados e os pagamentos, **sem ver o lucro**.
  - **Manutenção**: avalia e conduz os chamados.
  - **Administrativo**: Pagamentos, Visão geral (sem lucro) e PDFs, sem alterar chamados.

## Finalização e pagamento

- Só é possível finalizar com tudo preenchido: endereço, proprietário, orçamento, valores, descritivo, data/meio da aprovação e **print da aprovação do proprietário**. Ao finalizar, o sistema gera e guarda o PDF final.
- **Corte toda quarta às 14:00 (Brasília)**: finalizado até 14:00 → pagamento na **sexta da mesma semana**; a partir de 14:01 → **sexta seguinte**.
- Tela **Pagamentos**: serviços liberados agrupados pela sexta de pagamento, com "Marcar pago".
- **Toda quarta às 14:10** o Supabase (pg_cron) chama `api/semanal`, que envia por e-mail os PDFs da semana para os e-mails do "Lote semanal" (Configurações). `MANUTENCAO_SUPABASE_V3.sql` cria tudo isso.
- **E-mail ao inquilino a cada etapa** (Aguardando orçamento, Orçamento aprovado, Agendamento do serviço, Serviço concluído, Chamado encerrado): gatilho no banco chama `api/status` (`MANUTENCAO_SUPABASE_V4.sql`). O e-mail do inquilino é obrigatório na abertura.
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

## Pagamento antecipado (v5)

- Em **Pagamentos**, o perfil **Master +** vê o botão **Antecipar** nos serviços liberados e ainda não pagos.
- Escolhem a nova data (de hoje até um dia antes da data prevista) e informam o motivo.
- O serviço sai do lote de quarta e o PDF final vai na hora por e-mail para os endereços de **Configurações → Pagamento antecipado** (padrão: liliane@scimoveis.com.br).
- Se o e-mail falhar, aparece **Reenviar e-mail** no mesmo serviço.
- **Próximos pagamentos** (em Pagamentos e na Visão geral) lista tudo o que está liberado e não pago, agrupado por data, com quantidade, prestadores e total.
- Banco: `MANUTENCAO_SUPABASE_V5.sql`. A data de pagamento só muda pela finalização ou pela antecipação.

## Telefones estrangeiros, chamado interno e PDFs em outros idiomas (v6)

- **Telefone de outro país:** nos campos de WhatsApp/telefone há um seletor de país (Brasil, Argentina, Uruguai, Paraguai, Chile, EUA etc.). Brasil continua com DDD; os outros são gravados como `+54 9 11 2345 6789`, e o botão de WhatsApp usa o código do país.
- **Chamado interno:** em **Chamados → + Abrir chamado interno**, qualquer colaborador abre um chamado em nome dele, a pedido do inquilino, do proprietário ou da própria imobiliária.
  - O **motivo da abertura** é obrigatório.
  - CPF, WhatsApp, e-mail e fotos são opcionais. Se houver e-mail, a pessoa recebe as atualizações.
  - O chamado aparece com a etiqueta **Interno** e segue o mesmo fluxo.
- **PDF em espanhol ou inglês:** o **comunicado ao proprietário** e a **proposta para aprovação** têm um seletor **Idioma** (Português, Español, English) na tela do PDF. Os textos digitados pela equipe saem como foram escritos.
- Banco: `MANUTENCAO_SUPABASE_V6.sql`.
