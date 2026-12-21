// Lê os PDFs enviados (consulta de viabilidade da PMF, consulta ambiental da Floram e matrícula ou contrato de compra e venda) com a API da Claude
// e devolve os dados estruturados. Os arquivos ficam no Supabase Storage; aqui chegam como URLs assinadas.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claude, cors, extrairJSON, MODELO, textoDaResposta, usuarioAutenticado, verificarPagamento } from '../_lib/comum.js';

const ESQUEMAS: Record<string, string> = {
  consulta: `{
  "numero": "nº da consulta", "dataEmissao": "dd/mm/aaaa", "validadeDias": 30,
  "inscricaoImobiliaria": "como no documento", "endereco": "", "distrito": "", "areaCadastro": 0,
  "zonas": [{"nome": "ex.: ARM-3.5", "percentual": 100}],
  "usoSolicitado": "", "adequacaoUso": "",
  "observacoes": ["observações do zoneamento, ex.: ADI-I ..., nº do projeto de parcelamento"],
  "via": {"nome": "", "hierarquia": "ex.: Coletora Insular CI-306", "faixaDominio": 0, "afastamentoEdificacaoEixo": 0, "alinhamentoMuroEixo": 0, "larguraPasseio": 0},
  "limites": {"nome": "", "descricao": "", "pavimentos": 0, "pavimentosTDC": 0, "taxaOcupacao": 0.5, "taxaImpermeabilizacao": 0.7, "alturaFachada": 0, "alturaCumeeira": 0, "caMinimo": 0, "caBasico": 1, "caOODC": 0, "caTDC": 0, "caSubsolo": 0, "caMaximo": 0},
  "pgvResidencial": 0, "pgvNaoResidencial": 0,
  "restricoesOutras": ["itens da seção Outras restrições"],
  "subsoloCondicionado": false
}
Taxas em fração decimal (50% = 0.5). "subsoloCondicionado" = true se a consulta disser que subsolo depende de estudo da Floram (IN-FLORAM 04/2022).
Se houver mais de uma zona, use em "limites" a da maior parte do lote e liste todas em "zonas".`,
  ambiental: `{
  "numero": "", "dataEmissao": "dd/mm/aaaa", "inscricaoImobiliaria": "", "areaImovel": 0, "areaComRestricao": 0, "areaSemRestricao": 0,
  "restricoesProibitivas": ["cada item do Quadro 1, resumido"], "condicionantes": ["cada item do Quadro 2, resumido"],
  "unidadeConservacao": false, "topografia": ""
}`,
  matricula: `{
  "origem": "matricula|contrato", "dataContrato": "dd/mm/aaaa", "valorContrato": 0, "vendedores": [{"nome": "", "documento": "mascarado"}],
  "numero": "", "cartorio": "", "cnm": "", "dataEmissao": "dd/mm/aaaa", "inscricaoImobiliaria": "", "area": 0,
  "descricaoImovel": "resumo do imóvel e localização",
  "medidas": [{"lado": "frente|lateral direita|lateral esquerda|fundos", "medida": 0, "confrontacao": ""}],
  "verticesUTM": [{"nome": "V1", "e": 0, "n": 0}],
  "proprietarios": [{"nome": "", "documento": "CPF/CNPJ com dígitos centrais mascarados"}],
  "onusAtivos": ["hipoteca, alienação fiduciária, penhora, usufruto, indisponibilidade etc. ainda NÃO cancelados"],
  "onusCancelados": ["ônus que já foram cancelados, com o ato de cancelamento"],
  "construcoesAverbadas": [""], "observacoes": ["pendências, construção irregular, ações etc."],
  "tipoImovel": "terreno|apartamento|casa|sala|loja|vaga|galpão", "unidade": "apto/sala/bloco, se for unidade em condomínio",
  "endereco": "endereço do imóvel como na matrícula", "areaPrivativa": 0, "areaTotal": 0, "fracaoIdeal": ""
}
O documento pode ser (a) a certidão de matrícula: "origem": "matricula"; leia todos os atos (R-, Av-) em ordem, um ônus só é ativo se não houver ato posterior de cancelamento, e proprietários são os atuais (após a última transmissão); ou (b) um contrato de compra e venda, promessa/compromisso de compra e venda ou escritura pública: "origem": "contrato"; então "proprietarios" são os compradores (adquirentes), "vendedores" os vendedores, "numero" e "cartorio" a matrícula citada no contrato (se houver), "dataContrato" a data de assinatura, "valorContrato" o preço total, a área, medidas, unidade e endereço como descritos no contrato, e em "observacoes" anote que se trata de contrato (não é certidão do Registro de Imóveis) e cláusulas relevantes (financiamento, parcelas pendentes, condições).`,
};

const TITULOS: Record<string, string> = {
  consulta: 'Consulta Automatizada para Fins de Construção (consulta de viabilidade) da Prefeitura de Florianópolis',
  ambiental: 'Consulta Ambiental da Floram/Prefeitura de Florianópolis',
  matricula: 'Certidão de matrícula do Registro de Imóveis OU contrato (promessa, compromisso ou escritura) de compra e venda do imóvel — qualquer um dos dois serve',
};

const OBRIGATORIOS = ['matricula', 'consulta', 'ambiental'] as const;
const NOMES: Record<string, string> = { matricula: 'matrícula ou contrato de compra e venda do imóvel', consulta: 'consulta de viabilidade (PMF)', ambiental: 'consulta ambiental (Floram)' };

async function extrairDocumento(tipo: string, url: string) {
  const msg = await claude().messages.create({
    model: MODELO,
    max_tokens: 4000,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'url', url } },
        { type: 'text', text: `Este PDF deveria ser: ${TITULOS[tipo]}. Primeiro confira se é mesmo esse tipo de documento. Extraia os dados e responda APENAS com JSON neste formato (omita campos que não existirem, não invente):\n${ESQUEMAS[tipo]}\nInclua também "tipoConfirmado": true/false.` },
      ],
    }],
  });
  return extrairJSON(textoDaResposta(msg));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  const u = await usuarioAutenticado(req);
  if (!u) return res.status(401).json({ error: 'Faça login (ou aguarde a aprovação do seu cadastro).' });
  const pagamento = await verificarPagamento(u, String(req.body?.ref || req.body?.arquivos?.[0]?.url?.split('?')[0]?.split('/').slice(-2, -1)[0] || 'sem-ref'), req.body?.modo === 'avaliacao' ? 'avaliacao' : 'estudo');
  if (pagamento.erro) return res.status(402).json({ error: pagamento.erro });
  try {
    const arquivos: { tipo: 'consulta' | 'ambiental' | 'matricula'; url: string }[] = req.body?.arquivos || [];
    // Estudo: os três documentos são obrigatórios. Avaliação de imóvel: só a matrícula.
    const obrig: readonly string[] = req.body?.modo === 'avaliacao' ? ['matricula'] : OBRIGATORIOS;
    const faltando = obrig.filter((t) => !arquivos.some((a) => a.tipo === t && a.url));
    if (req.body?.modo === 'avaliacao' && !faltando.length && arquivos.length === 1) { /* ok */ } else if (faltando.length || arquivos.length !== OBRIGATORIOS.length) {
      return res.status(400).json({ error: `Documentos obrigatórios faltando: ${faltando.map((t) => NOMES[t]).join(', ') || 'envie exatamente um arquivo de cada tipo'}. ${req.body?.modo === 'avaliacao' ? 'A avaliação precisa da matrícula ou do contrato de compra e venda do imóvel.' : 'O estudo só roda com matrícula (ou contrato de compra e venda), consulta de viabilidade e consulta ambiental.'}` });
    }
    const base = process.env.VITE_SUPABASE_URL || '';
    if (arquivos.some((a) => !base || !a.url.startsWith(`${base}/storage/v1/object/sign/`))) return res.status(400).json({ error: 'Os documentos devem vir do armazenamento do Ajuda Imob.' });
    const resultados = await Promise.allSettled(arquivos.map((a) => extrairDocumento(a.tipo, a.url)));
    const saida: Record<string, any> = { erros: [] as string[] };
    resultados.forEach((r, i) => {
      const tipo = arquivos[i].tipo;
      if (r.status === 'fulfilled') {
        if (r.value?.tipoConfirmado === false) saida.erros.push(`O arquivo enviado como ${NOMES[tipo]} não parece ser ${TITULOS[tipo]}.`);
        delete r.value?.tipoConfirmado;
        saida[tipo] = r.value;
      } else saida.erros.push(`Não foi possível ler a ${NOMES[tipo]}: ${r.reason?.message || r.reason}.`);
    });
    // Documento ilegível ou de outro tipo também bloqueia o estudo.
    if (saida.erros.length) return res.status(422).json({ error: `O estudo não pode rodar: ${saida.erros.join(' ')} Envie o documento correto e tente de novo.` });
    if (pagamento.teste) saida.teste = true;   // estudo teste: o app mostra, mas não salva até pagar
    res.status(200).json(saida);
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
}
