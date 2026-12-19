# Módulo de Viabilidade – Florianópolis

Estudo de viabilidade automático a partir de 3 documentos: **consulta de viabilidade da PMF**, **consulta ambiental da Floram** e **matrícula**. O sistema lê os PDFs, localiza o lote no **Geoportal da Prefeitura**, aplica o Plano Diretor (LC 482/2014 revisada pela LC 739/2023) com os incentivos (ADI-I/II, uso misto, outorga, sustentabilidade, arte pública…), calcula a **outorga onerosa** (LC 755/2023), gera **cenários** (casa, sobrados, prédio sem/com outorga, uso misto com incentivos, comercial, galpão, parcelamento), faz a **pesquisa de mercado** em anúncios reais num raio de 10 km, escreve o **parecer** e exporta o **PDF** com volumetria 3D, implantação e corte. Todo estudo recebe número sequencial `VIA-AAAA-000001`.

**Os 3 documentos são obrigatórios**: sem eles (ou com um arquivo que não é o documento pedido) o estudo não roda — a tela trava o botão e o servidor recusa.

**Mapa de terrenos** (`/dashboard/mapa-viabilidade`): mapa no estilo Geoportal com os lotes oficiais da Prefeitura. O usuário clica no terreno (ou em vários lotes vizinhos, até 8, para remembramento), busca por inscrição ou endereço e segue para o estudo com os lotes já preenchidos; os 3 documentos são exigidos para cada lote. No remembramento o Geoportal une os polígonos (recusa lotes que não se encostam), as áreas e restrições são somadas e cada lote tem os documentos conferidos.

## Dois acessos
- **Comum** (`profiles.tipo_acesso = 'comum'`): envia os documentos e recebe o estudo automático.
- **Profissional** (`'profissional'`, liberado só pelo admin): ajusta premissas (preço, unidade-tipo, CUB, IE da outorga, área, nº de pavimentos, subsolo, sustentabilidade…), escreve notas/palpites que entram no PDF como “Parecer do profissional” e assina com CAU/CREA.

## Cadastro aberto, aprovação e cobrança
- Qualquer pessoa se cadastra em `/cadastro` escolhendo **acesso comum** ou **arquiteto/engenheiro** (com nº do CAU/CREA). A conta fica **em análise** até um administrador aprovar em **Usuários** (`/dashboard/usuarios`), escolhendo se entra como comum ou profissional. Também dá para recusar e suspender.
- Contas que já existiam antes do script continuam aprovadas.
- **Cobrança por créditos** (ligada pelo master em Usuários): estudo avulso R$ 80 (1 crédito), pacote 5 estudos R$ 250, pacote 10 estudos R$ 399,90. Cada estudo novo usa 1 crédito; quando acabar, compra de novo. Quem se cadastra depois de ligar a cobrança faz **1 estudo teste grátis**: vê o resultado completo, mas só salva, baixa o PDF e pede orçamento depois de pagar (botão "Liberar este estudo"). Não pagam: o master, contas criadas antes de ligar a cobrança, e-mails dos domínios isentos (scimoveis.com.br e construtorasc.com.br, editáveis) e quem o master marcar como "Não paga". O master também pode dar créditos de cortesia. Com "Aprovar cadastros comuns na hora" ligado, a conta comum entra direto (para fazer o teste); o acesso profissional continua esperando o master.
- **PIX**: planos, cobranças e créditos já estão no banco (`ACESSO_SUPABASE.sql`) e nas funções `api/pix/criar.ts` (gera o QR pelo Mercado Pago) e `api/pix/webhook.ts` (confirma consultando o pagamento no Mercado Pago). Fica **desligado** até você ligar o botão "Cobrança via PIX" na tela Usuários. Ligado, cada estudo novo exige assinatura em dia ou um crédito avulso (consumido uma vez por estudo). Ajuste os valores na tabela `planos` antes de ligar.

## Empresas, equipes e o painel master
- **Master** (`profiles.is_admin`): vê todos os estudos, aprova cadastros, cria empresas e equipes e define quem é gestor (tela **Usuários → Empresas e equipes**).
- **Gestor da empresa**: vê os estudos de todos da empresa. **Gestor da equipe**: vê os da equipe. **Membro**: só os próprios. Gestores só consultam (não alteram) estudos dos outros.
- Cada estudo fica carimbado com a empresa/equipe de quem fez; se a pessoa muda de equipe, os estudos acompanham.
- **Convite**: cada empresa tem um código; o link `/cadastro?empresa=CÓDIGO` já preenche o código e a pessoa entra ligada à empresa (ainda passa pela aprovação).
- Login: recuperar senha (`/recuperar-senha` → e-mail → `/redefinir-senha`), reenvio do e-mail de confirmação e aviso de e-mail confirmado. No Supabase → Authentication → URL Configuration, inclua o endereço do site (e o do preview) em **Redirect URLs**.

## Orçamento preliminar de obra
- Depois do estudo, botão **Orçamento da obra** (`/dashboard/viabilidade/:id/orcamento`): escolhe o cenário e o padrão e gera o PDF próprio do orçamento (`ORC-AAAA-NNNNNN-n`), salvo junto do estudo.
- Padrões (R$/m² de área equivalente): baixo 3.200 · médio 4.000 · médio/alto 5.000 · alto 6.500 · altíssimo 9.000, para casas e prédios; galpões têm tabela própria (1.800 a 4.500). Valores em `src/app/viabilidade/orcamento.ts` (`CUSTO_M2`) e editáveis em cada orçamento.
- Área equivalente (garagem 0,65; subsolo 1,25), custo direto por etapa (acabamentos pesam mais nos padrões altos), custos indiretos (projetos, aprovações, ligações, administração, seguros/ART, contingência), outorga do estudo, quantitativos por índices, prazo e cronograma físico-financeiro.
- **Resultado do empreendimento** no orçamento: valor de venda do m² privativo (padrão: o do estudo), terreno em permuta (% do VGV), compra (R$) ou sem custo, impostos RET do patrimônio de afetação (4% da venda), corretagem (6%) e taxa de administração (10% do custo da obra, pode desligar) — todos editáveis — e o lucro, margem e retorno no final. Os valores de m² dos padrões ficam ocultos na tela e no PDF; aparece só a estimativa geral.
- Todas as páginas avisam que é estudo preliminar, a confirmar com projetos e orçamento executivo.

## Como ativar
1. **Supabase**: rode no SQL Editor, nesta ordem, `VIABILIDADE_SUPABASE.sql` (estudos numerados e bucket privado `viabilidade-docs`) e `ACESSO_SUPABASE.sql` (aprovação de cadastros e PIX). Depois marque você como administrador com o comando do fim do `ACESSO_SUPABASE.sql`.
2. **Vercel → Environment Variables**: `ANTHROPIC_API_KEY` (console.anthropic.com), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (também usadas pelas funções), `SUPABASE_SERVICE_ROLE_KEY` (só servidor, para o PIX), `VITE_APP_URL`, opcional `ANTHROPIC_MODEL`.
3. `pnpm install` (novas dependências: three, jspdf, @turf/turf, @anthropic-ai/sdk, leaflet) e deploy.
4. Aprovações e tipo de acesso: pela tela **Usuários** (não precisa mais de SQL).

## Onde está cada parte
| Caminho | O que faz |
|---|---|
| `src/app/viabilidade/legislacao.ts` | Regras do Plano Diretor, Anexo Único (pavimentos adicionais), afastamentos, TO, fórmula da outorga, premissas padrão (CUB/SC) |
| `src/app/viabilidade/motor.ts` | Motor de regras: conferência de documentos, áreas, incentivos, cenários, financeiro |
| `src/app/viabilidade/geoportal.ts` + `api/viabilidade/geoportal.ts` | Consulta ao GeoServer do GeoFloripa: lote pela inscrição, zoneamento, via, ADI, incentivos, APPs com área afetada, PGUrb, bairro |
| `api/viabilidade/extrair.ts` | Leitura dos 3 PDFs pela IA (inclusive matrícula escaneada) |
| `api/viabilidade/mercado.ts` + `src/app/viabilidade/mercado.ts` | Pesquisa de anúncios reais (raio 10 km) e medianas de R$/m² |
| `api/viabilidade/parecer.ts` + `src/app/viabilidade/parecer.ts` | Parecer personalizado (IA) e parecer automático de reserva |
| `src/app/viabilidade/volumetria.ts` | 3D (Three.js) interativo e imagens isométricas |
| `src/app/viabilidade/desenhos.ts` | Implantação com cotas e corte esquemático |
| `src/app/viabilidade/pdf.ts` | PDF do estudo (jsPDF, fonte Liberation Sans embutida) |
| `src/app/viabilidade/mapaLotes.ts` + `api/viabilidade/mapa.ts` | Mapa: lote sob o clique, busca por inscrição/endereço, zoneamento do ponto |
| `src/app/viabilidade/estudo.ts` (`combinarLotes`, `conferirLotes`) | Junta os documentos de vários lotes num terreno só e confere cada lote |
| `src/app/pages/{Viabilidades,NovaViabilidade,ViabilidadeEstudo,MapaViabilidade}.tsx` | Telas |

## Limitações conhecidas (próximas etapas)
- Adequação de usos (Anexo F02) está simplificada por família de zona; a consulta da PMF prevalece para o uso solicitado.
- Vagas pelo Anexo E01 simplificadas (vagas por unidade editável). Densidade líquida tratada como referência.
- IE da outorga padrão 1,00 (sem descontos de tipologia priorizada); o profissional ajusta.
- Fruição pública não entra nos números (decreto suspenso/revogado e ação do MPSC em curso).
- Atualizar o CUB/SC mensalmente em `PREMISSAS_PADRAO`.
