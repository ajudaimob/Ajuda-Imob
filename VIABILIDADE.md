# Módulo de Viabilidade – Florianópolis

Estudo de viabilidade automático a partir de 3 documentos: **consulta de viabilidade da PMF**, **consulta ambiental da Floram** e **matrícula**. O sistema lê os PDFs, localiza o lote no **Geoportal da Prefeitura**, aplica o Plano Diretor (LC 482/2014 revisada pela LC 739/2023) com os incentivos (ADI-I/II, uso misto, outorga, sustentabilidade, arte pública…), calcula a **outorga onerosa** (LC 755/2023), gera **cenários** (casa, sobrados, prédio sem/com outorga, uso misto com incentivos, comercial, galpão, parcelamento), faz a **pesquisa de mercado** em anúncios reais num raio de 10 km, escreve o **parecer** e exporta o **PDF** com volumetria 3D, implantação e corte. Todo estudo recebe número sequencial `VIA-AAAA-000001`.

**Os 3 documentos são obrigatórios**: sem eles (ou com um arquivo que não é o documento pedido) o estudo não roda — a tela trava o botão e o servidor recusa.

**Mapa de terrenos** (`/dashboard/mapa-viabilidade`): mapa no estilo Geoportal com os lotes oficiais da Prefeitura. O usuário clica no terreno (ou em vários lotes vizinhos, até 8, para remembramento), busca por inscrição ou endereço e segue para o estudo com os lotes já preenchidos; os 3 documentos são exigidos para cada lote. No remembramento o Geoportal une os polígonos (recusa lotes que não se encostam), as áreas e restrições são somadas e cada lote tem os documentos conferidos.

## Dois acessos
- **Comum** (`profiles.tipo_acesso = 'comum'`): envia os documentos e recebe o estudo automático.
- **Profissional** (`'profissional'`, liberado só pelo admin): ajusta premissas (preço, unidade-tipo, CUB, IE da outorga, área, nº de pavimentos, subsolo, sustentabilidade…), escreve notas/palpites que entram no PDF como “Parecer do profissional” e assina com CAU/CREA.

## Como ativar
1. **Supabase**: rode `VIABILIDADE_SUPABASE.sql` no SQL Editor (tabela `viabilidades` com numeração, colunas de perfil e bucket privado `viabilidade-docs`).
2. **Vercel → Environment Variables**: `ANTHROPIC_API_KEY` (console.anthropic.com), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (também usadas pelas funções), opcional `ANTHROPIC_MODEL`.
3. `pnpm install` (novas dependências: three, jspdf, @turf/turf, @anthropic-ai/sdk, leaflet) e deploy.
4. Para liberar um profissional: `update profiles set tipo_acesso='profissional', registro_profissional='CAU ...' where id='...';`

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
