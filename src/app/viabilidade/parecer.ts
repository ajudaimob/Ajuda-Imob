// Texto do parecer. A IA (api/viabilidade/parecer) escreve a versão personalizada a partir do JSON do estudo;
// esta função gera a versão automática usada como fallback e como base.
import { calcularEstudo } from './motor.js';
import { opcoesDe } from './estudo.js';
import type { EstudoViabilidade, ResultadoEstudo } from './tipos.js';

export const SECOES_PARECER: { chave: string; titulo: string }[] = [
  { chave: 'resumo', titulo: 'Resumo executivo' },
  { chave: 'terreno', titulo: 'O terreno e a documentação' },
  { chave: 'zoneamento', titulo: 'Zoneamento e índices urbanísticos' },
  { chave: 'incentivos', titulo: 'Incentivos e outorga onerosa' },
  { chave: 'ambiental', titulo: 'Restrições ambientais e condicionantes' },
  { chave: 'tipologias', titulo: 'O que pode ser construído' },
  { chave: 'mercado', titulo: 'Mercado e resultado financeiro' },
  { chave: 'riscos', titulo: 'Riscos e pontos de atenção' },
  { chave: 'proximosPassos', titulo: 'Próximos passos' },
];

const R$ = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const m2 = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m²`;
const pct = (n: number) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export function parecerAutomatico(e: EstudoViabilidade, r: ResultadoEstudo = calcularEstudo(e)): Record<string, string> {
  const z = r.zonaPrincipal;
  const rec = r.cenarios.find((c) => c.id === r.recomendado)!;
  const adi = r.incentivosAplicaveis.find((i) => i.nome.includes('ADI-I'))?.aplica;
  const op = opcoesDe(e);
  const viaveis = r.cenarios.filter((c) => c.adequacao !== 'inadequado' && (c.financeiro.vgv > 0 || c.pavimentos > 0));
  const valores = (c: typeof rec) => (op.incluirValores ? `, VGV estimado de ${R$(c.financeiro.vgv)}` : '');
  const end = e.consulta?.endereco || e.geoportal?.endereco || '';
  const bairro = e.geoportal?.bairro || e.consulta?.distrito || '';
  const restr = (e.geoportal?.restricoes || []).filter((x) => x.tipo === 'proibitiva');
  return {
    resumo: `${e.ideia?.atendimento ? `${e.ideia.atendimento} ` : ''}O terreno de ${m2(r.areaReferencia)} na ${end}, ${bairro}, está no zoneamento ${z.nome} (${z.descricao}). Sem incentivos, o Plano Diretor permite ${z.pavimentos} pavimentos, taxa de ocupação de ${pct(z.taxaOcupacao)} e coeficiente de aproveitamento básico ${z.caBasico}, que chega a ${(z.caBasico + z.caOODC).toLocaleString('pt-BR')} com outorga onerosa. ${adi ? `Por estar em Área de Desenvolvimento Incentivado I, somando o incentivo de uso misto, o lote pode chegar a ${r.pavimentosMaximosIncentivados} pavimentos.` : `Com os incentivos aplicáveis, o limite é de ${r.pavimentosMaximosIncentivados} pavimentos.`} O cenário ${op.incluirValores ? 'de melhor resultado' : 'de maior aproveitamento'} é "${rec.nome}": ${rec.descricaoUnidades}, ${m2(rec.areaConstruidaTotal)} construídos${valores(rec)} e outorga onerosa aproximada de ${R$(rec.outorga.valor)}.`,
    terreno: `${e.lotes && e.lotes.length > 1 ? `O terreno é a soma de ${e.lotes.length} lotes vizinhos (inscrições ${e.lotes.map((l) => l.inscricao).join(', ')}), estudados juntos como remembramento; antes de aprovar o projeto é preciso unificar as matrículas no Registro de Imóveis. ` : ''}A área considerada no estudo é ${m2(r.areaReferencia)}, com testada aproximada de ${r.lote.testada.toLocaleString('pt-BR')} m e profundidade média de ${r.lote.profundidade.toLocaleString('pt-BR')} m. ${r.divergenciasArea.join(' ')} ${r.alertasDocumentos.join(' ')}`.trim(),
    zoneamento: `Zoneamento ${z.nome}: ${z.pavimentos} pavimentos, altura máxima de fachada de ${z.alturaFachada} m e de cumeeira de ${z.alturaCumeeira} m, TO de ${pct(z.taxaOcupacao)} (fórmula 40 − nº de pavimentos para edificações de 6 ou mais pavimentos), taxa de impermeabilização de ${pct(z.taxaImpermeabilizacao)}, CA mínimo ${z.caMinimo}, básico ${z.caBasico}, outorga +${z.caOODC}, subsolo por TDC +${z.caSubsolo} e máximo ${z.caMaximo}. Afastamento frontal de ${rec.afastamentoFrontal} m conforme a classificação da via, laterais e fundos de 1,50 m até 9,50 m de fachada e, acima disso, no mínimo 3 m ou 1/7 da altura.`,
    incentivos: r.incentivosAplicaveis.filter((i) => i.aplica).map((i) => `${i.nome} (${i.artigo}): ${i.efeito}${i.observacao ? ` ${i.observacao}` : ''}`).join('\n'),
    ambiental: restr.length ? `O Geoportal indica ${restr.map((x) => x.camada).join(', ')} no lote, o que reduz a área útil para ${m2(r.areaUtil)}.` : `Nenhuma restrição ambiental proibitiva foi encontrada nas camadas do Geoportal (APP de cursos d'água, nascentes, lagoas, declividade, dunas, restinga, manguezal, topo de morro, Unidades de Conservação). A Consulta Ambiental da Floram para este imóvel continua obrigatória.`,
    tipologias: viaveis.map((c) => `${c.nome}: ${c.descricaoUnidades}; ${c.pavimentos} pavimento(s), ${m2(c.areaConstruidaTotal)} construídos, CA ${c.caUtilizado.toLocaleString('pt-BR')}, outorga ${R$(c.outorga.valor)}${op.incluirValores ? `, VGV ${R$(c.financeiro.vgv)}, margem ${pct(c.financeiro.margem)}` : ''}.`).join('\n'),
    mercado: !op.incluirValores && !op.incluirAnuncios ? '' : !op.incluirValores ? (e.mercado ? `A pesquisa de ${e.mercado.anuncios.length} anúncios reais num raio de ${e.mercado.raioKm} km indicou mediana de ${R$(e.mercado.medianaM2Apartamento || 0)}/m² para apartamentos${e.mercado.medianaM2Comercial ? `, ${R$(e.mercado.medianaM2Comercial)}/m² para salas e lojas` : ''}${e.mercado.medianaM2Casa ? ` e ${R$(e.mercado.medianaM2Casa)}/m² para casas` : ''}.` : '') : !e.mercado || !op.incluirAnuncios ? `O estudo de valores usou ${e.premissas.precoM2VendaManual ? 'o valor de venda informado' : 'um preço de referência'} de R$ ${e.premissas.precoM2Venda.toLocaleString('pt-BR')}/m² privativo residencial${e.premissas.precoM2ComercialManual ? ` e R$ ${e.premissas.precoM2Comercial.toLocaleString('pt-BR')}/m² comercial` : ''}, sem pesquisa de anúncios. Com eles, o cenário recomendado tem VGV de ${R$(rec.financeiro.vgv)} e margem estimada de ${pct(rec.financeiro.margem)}.` : e.mercado ? `A pesquisa de ${e.mercado.anuncios.length} anúncios reais num raio de ${e.mercado.raioKm} km indicou mediana de ${R$(e.mercado.medianaM2Apartamento || 0)}/m² para apartamentos${e.mercado.medianaM2Comercial ? `, ${R$(e.mercado.medianaM2Comercial)}/m² para salas e lojas` : ''}${e.mercado.medianaM2Casa ? ` e ${R$(e.mercado.medianaM2Casa)}/m² para casas` : ''}.${e.premissas.precoM2VendaManual ? ` Por escolha de quem fez o estudo, o cálculo usa ${R$(e.premissas.precoM2VendaManual)}/m² privativo para os apartamentos.` : ''} Com esses preços, o cenário recomendado tem margem estimada de ${pct(rec.financeiro.margem)} considerando o terreno em permuta de ${pct(e.premissas.permutaPercentual)} do VGV; o valor máximo a pagar pelo terreno em dinheiro, para manter margem de ${pct(e.premissas.margemAlvo)}, é de ${R$(rec.financeiro.valorResidualTerreno)}.` : 'Pesquisa de mercado não realizada.',
    riscos: [
      ...r.alertasDocumentos,
      ...(rec.observacoes || []),
      'Os incentivos dependem de análise e aprovação da SMDU; a fruição pública está sob discussão judicial (MPSC).',
      'Área e parâmetros devem ser confirmados por levantamento planialtimétrico e consulta atualizada (validade de 30 dias).',
    ].join('\n'),
    proximosPassos: [
      'Emitir a Consulta Ambiental Automatizada deste imóvel (válida por 90 dias).',
      'Contratar levantamento planialtimétrico cadastral e conferir área e confrontações com a matrícula.',
      'Verificar necessidade de DIURB (Decreto 24.287/2022) e EIV (Lei 11.029/2023 e Decreto 25.400/2023).',
      'Elaborar estudo preliminar de arquitetura com o cenário escolhido e simular a outorga junto à SMDU.',
    ].join('\n'),
  };
}

/** Prompt enviado à API da Claude para redigir o parecer personalizado. */
export function promptParecer(e: EstudoViabilidade, r: ResultadoEstudo): string {
  const dados = {
    estudo: { nome: e.nomeEstudo, solicitante: e.solicitante, perfil: e.perfil, responsavel: e.responsavelTecnico },
    consulta: e.consulta, ambiental: e.ambiental, matricula: e.matricula,
    remembramento: e.lotes && e.lotes.length > 1 ? { lotes: e.lotes.map((l) => ({ inscricao: l.inscricao, matricula: l.matricula?.numero, area: l.matricula?.area })), observacao: 'Terreno formado por lotes vizinhos estudados juntos; exige unificação das matrículas.' } : undefined,
    geoportal: { ...e.geoportal, poligono: undefined, entorno: undefined },
    premissas: e.premissas, mercado: e.mercado && opcoesDe(e).incluirAnuncios ? { ...e.mercado, anuncios: e.mercado.anuncios.slice(0, 20) } : undefined,
    opcoes: opcoesDe(e),
    resultado: { ...r, lote: { testada: r.lote.testada, profundidade: r.lote.profundidade }, entorno: undefined, cenarios: r.cenarios.map((c) => ({ ...c, financeiro: opcoesDe(e).incluirValores ? c.financeiro : undefined, niveis: c.niveis.map((n) => ({ nivel: n.nivel, uso: n.uso, area: n.areaPiso })) })) },
    notasProfissional: e.notasProfissional,
    ideiaDoSolicitante: e.ideia ? { texto: e.ideia.texto, comoEntendemos: e.ideia.resumo, cenarioQueAtende: e.ideia.cenarioAtende, resposta: e.ideia.atendimento, pedidosNaoCalculados: e.ideia.observacoes } : undefined,
  };
  return `Você é um arquiteto urbanista especialista no Plano Diretor de Florianópolis (LC 482/2014 revisada pela LC 739/2023) e em incorporação imobiliária. Escreva o parecer de um estudo de viabilidade para ${e.perfil === 'profissional' ? 'um arquiteto/engenheiro (linguagem técnica)' : 'um cliente leigo (linguagem simples, sem jargão; explique siglas na primeira vez)'}.

Regras:
- Use SOMENTE os números do JSON abaixo (eles vêm do motor de regras). Não invente índices, áreas, valores ou artigos.
- Cite artigos e leis só quando estiverem no JSON.
- Seja direto e personalizado para este terreno: diga o que dá para construir, o que é mais vantajoso e por quê.
- Se houver alertas de documentos (inscrições diferentes, ônus, divergência de área), destaque-os no resumo.
- Se houver notas do profissional, incorpore-as e dê prioridade a elas.
- Se houver "ideiaDoSolicitante", o resumo deve COMEÇAR respondendo a essa ideia: se cabe ou não, quantas unidades, em qual cenário, o que precisa mudar. Comente os pedidos não calculados quando fizer sentido.
${opcoesDe(e).incluirValores ? '' : '- O solicitante NÃO quer estudo de valores: não fale de VGV, preço de venda, custo de obra, lucro, margem, permuta nem valor do terreno. Fale só do que pode ser construído, índices, incentivos e outorga. Deixe "mercado" vazio se também não houver anúncios.\n'}${opcoesDe(e).incluirAnuncios ? '' : '- Não há pesquisa de anúncios neste estudo; não cite anúncios.\n'}
- Português do Brasil.

Responda APENAS com um objeto JSON com as chaves: ${SECOES_PARECER.map((s) => `"${s.chave}"`).join(', ')}. Cada valor é texto corrido (parágrafos separados por \\n), sem markdown.

DADOS DO ESTUDO:
${JSON.stringify(dados)}`;
}
