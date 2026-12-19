// Orçamento preliminar de obra a partir de um cenário do estudo de viabilidade.
// Metodologia: custo por m² do padrão escolhido × área equivalente (NBR 12721, simplificada) = custo direto,
// distribuído por etapas da obra; somam-se custos indiretos percentuais e a outorga onerosa do estudo.
// Quantitativos e prazo saem de índices médios de obras semelhantes. Tudo é estimativa preliminar.
import type { Cenario, EstudoViabilidade, PavimentoCenario } from './tipos.js';

export type PadraoObra = 'baixo' | 'medio' | 'medio_alto' | 'alto' | 'altissimo';
export type CategoriaObra = 'casa' | 'predio' | 'galpao';

export const PADROES: { id: PadraoObra; nome: string; descricao: string }[] = [
  { id: 'baixo', nome: 'Baixo', descricao: 'Acabamentos simples, materiais econômicos e poucas áreas de lazer.' },
  { id: 'medio', nome: 'Médio', descricao: 'Padrão de mercado: porcelanato comercial, esquadrias de alumínio, áreas comuns básicas.' },
  { id: 'medio_alto', nome: 'Médio/alto', descricao: 'Acabamentos melhores, fachada trabalhada, lazer completo e mais tecnologia.' },
  { id: 'alto', nome: 'Alto', descricao: 'Materiais nobres, esquadrias de alto desempenho, automação e projetos assinados.' },
  { id: 'altissimo', nome: 'Altíssimo', descricao: 'Luxo: pedras naturais, sistemas importados, pé-direito e vãos generosos.' },
];

/** R$/m² de área equivalente por padrão (referência regional, editável em cada orçamento). */
export const CUSTO_M2: Record<CategoriaObra, Record<PadraoObra, number>> = {
  casa: { baixo: 3200, medio: 4000, medio_alto: 5000, alto: 6500, altissimo: 9000 },
  predio: { baixo: 3200, medio: 4000, medio_alto: 5000, alto: 6500, altissimo: 9000 },
  galpao: { baixo: 1800, medio: 2300, medio_alto: 2900, alto: 3600, altissimo: 4500 },
};

export const NOME_CATEGORIA: Record<CategoriaObra, string> = { casa: 'Casas e sobrados', predio: 'Edifícios (residencial, comercial, uso misto)', galpao: 'Galpões' };

/** Etapas da obra: % do custo direto no padrão médio; `acab` = etapa de acabamento (pesa mais nos padrões altos). */
type Etapa = { id: string; nome: string; pct: number; acab?: boolean; inicio: number; fim: number };
const ETAPAS: Record<CategoriaObra, Etapa[]> = {
  casa: [
    { id: 'prelim', nome: 'Serviços preliminares e canteiro', pct: 3, inicio: 0, fim: 0.12 },
    { id: 'fund', nome: 'Movimento de terra e fundações', pct: 7, inicio: 0.03, fim: 0.2 },
    { id: 'estr', nome: 'Estrutura de concreto', pct: 13, inicio: 0.12, fim: 0.45 },
    { id: 'alv', nome: 'Alvenaria e vedações', pct: 8, inicio: 0.25, fim: 0.55 },
    { id: 'cob', nome: 'Cobertura e telhado', pct: 7, inicio: 0.45, fim: 0.62 },
    { id: 'imp', nome: 'Impermeabilização', pct: 2, inicio: 0.2, fim: 0.65 },
    { id: 'ele', nome: 'Instalações elétricas e de comunicação', pct: 7, inicio: 0.35, fim: 0.85 },
    { id: 'hid', nome: 'Instalações hidrossanitárias e gás', pct: 7, inicio: 0.3, fim: 0.85 },
    { id: 'rev', nome: 'Revestimentos de parede e forros', pct: 11, acab: true, inicio: 0.5, fim: 0.85 },
    { id: 'piso', nome: 'Pisos e rodapés', pct: 8, acab: true, inicio: 0.62, fim: 0.92 },
    { id: 'esq', nome: 'Esquadrias, portas e vidros', pct: 9, acab: true, inicio: 0.6, fim: 0.92 },
    { id: 'pint', nome: 'Pintura', pct: 5, acab: true, inicio: 0.78, fim: 0.98 },
    { id: 'louc', nome: 'Louças, metais e bancadas', pct: 5, acab: true, inicio: 0.82, fim: 0.98 },
    { id: 'ext', nome: 'Muros, paisagismo e áreas externas', pct: 5, acab: true, inicio: 0.8, fim: 1 },
    { id: 'limp', nome: 'Limpeza final e entrega', pct: 3, inicio: 0.94, fim: 1 },
  ],
  predio: [
    { id: 'prelim', nome: 'Serviços preliminares e canteiro', pct: 3, inicio: 0, fim: 0.1 },
    { id: 'fund', nome: 'Fundações e contenções', pct: 7, inicio: 0.02, fim: 0.18 },
    { id: 'estr', nome: 'Estrutura de concreto', pct: 18, inicio: 0.12, fim: 0.55 },
    { id: 'alv', nome: 'Alvenaria e vedações', pct: 7, inicio: 0.25, fim: 0.65 },
    { id: 'imp', nome: 'Impermeabilização', pct: 3, inicio: 0.2, fim: 0.8 },
    { id: 'ele', nome: 'Instalações elétricas, SPDA e comunicação', pct: 8, inicio: 0.3, fim: 0.9 },
    { id: 'hid', nome: 'Instalações hidrossanitárias e gás', pct: 8, inicio: 0.28, fim: 0.9 },
    { id: 'inc', nome: 'Prevenção e combate a incêndio', pct: 2, inicio: 0.5, fim: 0.92 },
    { id: 'elev', nome: 'Elevadores', pct: 3, inicio: 0.6, fim: 0.95 },
    { id: 'fach', nome: 'Revestimentos de fachada', pct: 6, acab: true, inicio: 0.5, fim: 0.88 },
    { id: 'rev', nome: 'Revestimentos internos e forros', pct: 8, acab: true, inicio: 0.45, fim: 0.88 },
    { id: 'piso', nome: 'Pisos e rodapés', pct: 7, acab: true, inicio: 0.55, fim: 0.93 },
    { id: 'esq', nome: 'Esquadrias e vidros', pct: 8, acab: true, inicio: 0.55, fim: 0.93 },
    { id: 'pint', nome: 'Pintura', pct: 4, acab: true, inicio: 0.7, fim: 0.98 },
    { id: 'louc', nome: 'Louças, metais e bancadas', pct: 4, acab: true, inicio: 0.78, fim: 0.98 },
    { id: 'comuns', nome: 'Áreas comuns, cobertura e paisagismo', pct: 2, acab: true, inicio: 0.82, fim: 1 },
    { id: 'adm', nome: 'Equipamentos e manutenção do canteiro', pct: 2, inicio: 0, fim: 1 },
  ],
  galpao: [
    { id: 'prelim', nome: 'Serviços preliminares e canteiro', pct: 3, inicio: 0, fim: 0.12 },
    { id: 'fund', nome: 'Terraplenagem e fundações', pct: 12, inicio: 0.05, fim: 0.3 },
    { id: 'estr', nome: 'Estrutura metálica ou pré-moldada', pct: 28, inicio: 0.25, fim: 0.6 },
    { id: 'fech', nome: 'Fechamentos laterais', pct: 12, inicio: 0.5, fim: 0.78 },
    { id: 'cob', nome: 'Cobertura e calhas', pct: 15, inicio: 0.5, fim: 0.78 },
    { id: 'piso', nome: 'Piso industrial', pct: 12, inicio: 0.65, fim: 0.9 },
    { id: 'ele', nome: 'Instalações elétricas e iluminação', pct: 8, inicio: 0.55, fim: 0.95 },
    { id: 'hid', nome: 'Instalações hidrossanitárias', pct: 4, inicio: 0.55, fim: 0.92 },
    { id: 'inc', nome: 'Prevenção e combate a incêndio', pct: 2, inicio: 0.7, fim: 0.95 },
    { id: 'esq', nome: 'Portões, esquadrias e docas', pct: 3, acab: true, inicio: 0.8, fim: 0.97 },
    { id: 'acab', nome: 'Acabamentos, pintura e áreas externas', pct: 1, acab: true, inicio: 0.88, fim: 1 },
  ],
};
const FATOR_ACAB: Record<PadraoObra, number> = { baixo: 0.85, medio: 1, medio_alto: 1.1, alto: 1.22, altissimo: 1.38 };

export interface ItemIndireto { id: string; nome: string; pct: number; base: string }
export const INDIRETOS_PADRAO: Record<CategoriaObra, ItemIndireto[]> = {
  casa: [
    { id: 'proj', nome: 'Projetos (arquitetura, estrutura e complementares)', pct: 5, base: 'custo direto' },
    { id: 'aprov', nome: 'Aprovações, alvará, habite-se e taxas', pct: 1.5, base: 'custo direto' },
    { id: 'lig', nome: 'Ligações definitivas (água, esgoto e energia)', pct: 1, base: 'custo direto' },
    { id: 'adm', nome: 'Administração e gerenciamento da obra', pct: 6, base: 'custo direto' },
    { id: 'seg', nome: 'Seguros, ART/RRT e controle tecnológico', pct: 1, base: 'custo direto' },
    { id: 'cont', nome: 'Contingência (imprevistos)', pct: 7, base: 'custo direto' },
  ],
  predio: [
    { id: 'proj', nome: 'Projetos (arquitetura, estrutura e complementares)', pct: 3.5, base: 'custo direto' },
    { id: 'aprov', nome: 'Aprovações, alvará, habite-se e taxas', pct: 1.2, base: 'custo direto' },
    { id: 'lig', nome: 'Ligações definitivas (água, esgoto e energia)', pct: 0.8, base: 'custo direto' },
    { id: 'adm', nome: 'Administração e gerenciamento da obra', pct: 7, base: 'custo direto' },
    { id: 'seg', nome: 'Seguros, ART/RRT e controle tecnológico', pct: 1.2, base: 'custo direto' },
    { id: 'cont', nome: 'Contingência (imprevistos)', pct: 6, base: 'custo direto' },
  ],
  galpao: [
    { id: 'proj', nome: 'Projetos (arquitetura, estrutura e complementares)', pct: 3, base: 'custo direto' },
    { id: 'aprov', nome: 'Aprovações, alvará, habite-se e taxas', pct: 1.2, base: 'custo direto' },
    { id: 'lig', nome: 'Ligações definitivas (água, esgoto e energia)', pct: 1, base: 'custo direto' },
    { id: 'adm', nome: 'Administração e gerenciamento da obra', pct: 6, base: 'custo direto' },
    { id: 'seg', nome: 'Seguros, ART/RRT e controle tecnológico', pct: 1, base: 'custo direto' },
    { id: 'cont', nome: 'Contingência (imprevistos)', pct: 6, base: 'custo direto' },
  ],
};

/** Índices médios por m² de área construída (quantidade por m²). */
const INDICES: Record<CategoriaObra, { nome: string; unidade: string; porM2: number; obs?: string }[]> = {
  casa: [
    { nome: 'Concreto estrutural', unidade: 'm³', porM2: 0.14 },
    { nome: 'Aço (armaduras)', unidade: 'kg', porM2: 10 },
    { nome: 'Fôrmas', unidade: 'm²', porM2: 1.3 },
    { nome: 'Alvenaria de vedação', unidade: 'm²', porM2: 1.7 },
    { nome: 'Revestimento de paredes (reboco/cerâmica)', unidade: 'm²', porM2: 3.6 },
    { nome: 'Pisos', unidade: 'm²', porM2: 0.92 },
    { nome: 'Pintura', unidade: 'm²', porM2: 3.8 },
    { nome: 'Esquadrias (janelas e portas externas)', unidade: 'm²', porM2: 0.16 },
    { nome: 'Pontos elétricos', unidade: 'un', porM2: 0.45 },
    { nome: 'Pontos hidrossanitários', unidade: 'un', porM2: 0.14 },
  ],
  predio: [
    { nome: 'Concreto estrutural', unidade: 'm³', porM2: 0.24 },
    { nome: 'Aço (armaduras)', unidade: 'kg', porM2: 21 },
    { nome: 'Fôrmas', unidade: 'm²', porM2: 2.2 },
    { nome: 'Alvenaria de vedação', unidade: 'm²', porM2: 1.4 },
    { nome: 'Revestimento interno de paredes', unidade: 'm²', porM2: 3.1 },
    { nome: 'Pisos', unidade: 'm²', porM2: 0.88 },
    { nome: 'Pintura', unidade: 'm²', porM2: 3.4 },
    { nome: 'Esquadrias e vidros', unidade: 'm²', porM2: 0.14 },
    { nome: 'Pontos elétricos', unidade: 'un', porM2: 0.42 },
    { nome: 'Pontos hidrossanitários', unidade: 'un', porM2: 0.12 },
  ],
  galpao: [
    { nome: 'Concreto (fundações e piso)', unidade: 'm³', porM2: 0.16 },
    { nome: 'Aço estrutural (metálica)', unidade: 'kg', porM2: 28 },
    { nome: 'Piso industrial', unidade: 'm²', porM2: 1 },
    { nome: 'Telhas de cobertura', unidade: 'm²', porM2: 1.06 },
    { nome: 'Pontos elétricos e luminárias', unidade: 'un', porM2: 0.06 },
  ],
};

/** Peso de cada tipo de área no custo (área equivalente, NBR 12721 simplificada). */
export function fatorArea(n: PavimentoCenario, cat: CategoriaObra): { fator: number; rotulo: string } {
  if (n.cotaBase < 0) return { fator: 1.25, rotulo: 'subsolo (escavação e contenção)' };
  if (n.uso === 'garagem') return { fator: 0.65, rotulo: 'garagem' };
  if (cat === 'galpao') return { fator: 1, rotulo: 'galpão' };
  return { fator: 1, rotulo: n.uso === 'comercial' ? 'comercial' : 'privativa e comum' };
}

export function categoriaDe(c: Cenario): CategoriaObra | null {
  if (c.tipologia === 'casa' || c.tipologia === 'casas_condominio') return 'casa';
  if (c.tipologia === 'galpao') return 'galpao';
  if (['multifamiliar', 'uso_misto', 'comercial'].includes(c.tipologia)) return 'predio';
  return null; // parcelamento: orçamento de infraestrutura fica para uma próxima versão
}

/** Conta do empreendimento: venda, terreno, impostos (RET), corretagem e taxa de administração. */
export interface ParametrosVenda {
  precoM2Privativo?: number;                 // R$/m² privativo de venda (padrão: o do estudo)
  terreno: 'permuta' | 'compra' | 'sem_custo';
  permutaPct?: number;                       // % do VGV entregue ao dono do terreno
  valorTerreno?: number;                     // R$ pagos pelo terreno
  impostosPct?: number;                      // RET – patrimônio de afetação (padrão 4% da venda)
  corretagemPct?: number;                    // comissão de corretagem (padrão 6% da venda)
  taxaAdmAtiva?: boolean;                    // taxa de administração (padrão ligada)
  taxaAdmPct?: number;                       // % sobre o custo da obra (padrão 10%)
}
export const VENDA_PADRAO: Required<Omit<ParametrosVenda, 'precoM2Privativo' | 'valorTerreno'>> & Pick<ParametrosVenda, 'valorTerreno'> = {
  terreno: 'permuta', permutaPct: 20, impostosPct: 4, corretagemPct: 6, taxaAdmAtiva: true, taxaAdmPct: 10, valorTerreno: 0,
};

export interface ResultadoVenda {
  areaPrivativa: number; precoM2: number; vgv: number;
  permutaPct: number; permutaValor: number; vgvIncorporador: number;
  impostosPct: number; impostos: number; corretagemPct: number; corretagem: number;
  custoObra: number; taxaAdmAtiva: boolean; taxaAdmPct: number; taxaAdm: number; outorga: number;
  terreno: ParametrosVenda['terreno']; valorTerreno: number;
  custoTotal: number; lucro: number; margem: number; roi: number;
}

export interface ParametrosOrcamento {
  cenarioId: string;
  padrao: PadraoObra;
  precoM2?: number;                       // R$/m² próprio (substitui a tabela do padrão)
  indiretos?: Record<string, number>;     // % por item (substitui o padrão)
  incluirOutorga?: boolean;
  observacoes?: string;
  venda?: ParametrosVenda;
}

export interface LinhaPavimento { nivel: string; uso: string; area: number; fator: number; rotulo: string; areaEquivalente: number; custo: number }
export interface LinhaEtapa { id: string; nome: string; pct: number; valor: number; porM2: number; inicio: number; fim: number }
export interface ResultadoOrcamento {
  categoria: CategoriaObra;
  padrao: PadraoObra;
  precoM2: number;
  precoM2Tabela: number;
  areaConstruida: number;
  areaEquivalente: number;
  pavimentos: LinhaPavimento[];
  custoDireto: number;
  etapas: LinhaEtapa[];
  indiretos: (ItemIndireto & { valor: number })[];
  totalIndiretos: number;
  outorga: number;
  total: number;
  totalPorM2: number;
  porUnidade?: number;
  unidades: number;
  quantitativos: { nome: string; unidade: string; quantidade: number; obs?: string }[];
  prazoMeses: number;
  cronograma: { mes: number; valor: number; acumulado: number; pctAcumulado: number }[];
  comparativo: { padrao: PadraoObra; nome: string; precoM2: number; custoDireto: number; total: number; totalPorM2: number; lucro: number; margem: number }[];
  custoCubEstudo: number;
  venda: ResultadoVenda;
}

/** Preço de venda por m² privativo sugerido: o do estudo (VGV ÷ área privativa) ou o das premissas. */
export function precoVendaSugerido(e: EstudoViabilidade, c: Cenario): number {
  if (c.financeiro?.vgv && c.areaPrivativa) return Math.round(c.financeiro.vgv / c.areaPrivativa / 10) * 10;
  return e.premissas?.precoM2VendaManual || e.premissas?.precoM2Venda || 10000;
}

function contaVenda(e: EstudoViabilidade, c: Cenario, custoObra: number, outorga: number, v: ParametrosVenda | undefined): ResultadoVenda {
  const x = { ...VENDA_PADRAO, ...(v || {}) };
  const precoM2 = v?.precoM2Privativo && v.precoM2Privativo > 0 ? v.precoM2Privativo : precoVendaSugerido(e, c);
  const areaPrivativa = c.areaPrivativa || c.areaConstruidaTotal * 0.7;
  const vgv = areaPrivativa * precoM2;
  const permutaPct = x.terreno === 'permuta' ? (x.permutaPct || 0) / 100 : 0;
  const permutaValor = vgv * permutaPct;
  const vgvIncorporador = vgv - permutaValor;              // unidades que o incorporador vende
  const impostos = vgvIncorporador * (x.impostosPct || 0) / 100;
  const corretagem = vgvIncorporador * (x.corretagemPct || 0) / 100;
  const taxaAdmAtiva = x.taxaAdmAtiva !== false;
  const taxaAdm = taxaAdmAtiva ? custoObra * (x.taxaAdmPct || 0) / 100 : 0;
  const valorTerreno = x.terreno === 'compra' ? (x.valorTerreno || 0) : 0;
  const custoTotal = custoObra + outorga + taxaAdm + impostos + corretagem + valorTerreno;
  const lucro = vgvIncorporador - custoTotal;
  return {
    areaPrivativa, precoM2, vgv, permutaPct, permutaValor, vgvIncorporador,
    impostosPct: (x.impostosPct || 0) / 100, impostos, corretagemPct: (x.corretagemPct || 0) / 100, corretagem,
    custoObra, taxaAdmAtiva, taxaAdmPct: (x.taxaAdmPct || 0) / 100, taxaAdm, outorga, terreno: x.terreno, valorTerreno,
    custoTotal, lucro, margem: vgv ? lucro / vgv : 0, roi: custoTotal ? lucro / custoTotal : 0,
  };
}

function prazo(cat: CategoriaObra, area: number, pavs: number) {
  if (cat === 'casa') return Math.round(Math.min(18, Math.max(6, 6 + area / 120)));
  if (cat === 'galpao') return Math.round(Math.min(14, Math.max(4, 4 + area / 700)));
  return Math.round(Math.min(42, Math.max(12, 9 + area / 900 + pavs * 0.8)));
}

function calcular(c: Cenario, e: EstudoViabilidade, p: ParametrosOrcamento, comComparativo: boolean): ResultadoOrcamento {
  const cat = categoriaDe(c);
  if (!cat) throw new Error('Este tipo de cenário (parcelamento do solo) ainda não tem orçamento de obra.');
  const tabela = CUSTO_M2[cat][p.padrao];
  const precoM2 = p.precoM2 && p.precoM2 > 0 ? p.precoM2 : tabela;

  // áreas: os níveis do cenário escalados para a área construída total (ex.: condomínio de casas)
  const somaNiveis = c.niveis.reduce((t, n) => t + n.areaPiso, 0) || 1;
  const escala = c.areaConstruidaTotal > 0 ? c.areaConstruidaTotal / somaNiveis : 1;
  const pavimentos: LinhaPavimento[] = c.niveis.map((n) => {
    const area = n.areaPiso * escala;
    const { fator, rotulo } = fatorArea(n, cat);
    return { nivel: n.nivel, uso: n.uso, area, fator, rotulo, areaEquivalente: area * fator, custo: area * fator * precoM2 };
  });
  const areaConstruida = pavimentos.reduce((t, x) => t + x.area, 0);
  const areaEquivalente = pavimentos.reduce((t, x) => t + x.areaEquivalente, 0);
  const custoDireto = areaEquivalente * precoM2;

  // etapas: sem elevador em prédios de até 3 pavimentos; acabamentos pesam conforme o padrão
  let base = ETAPAS[cat].filter((x) => !(x.id === 'elev' && c.pavimentos < 4));
  base = base.map((x) => ({ ...x, pct: x.acab ? x.pct * FATOR_ACAB[p.padrao] : x.pct }));
  const somaPct = base.reduce((t, x) => t + x.pct, 0);
  const etapas: LinhaEtapa[] = base.map((x) => {
    const pct = x.pct / somaPct;
    return { id: x.id, nome: x.nome, pct, valor: custoDireto * pct, porM2: (custoDireto * pct) / (areaConstruida || 1), inicio: x.inicio, fim: x.fim };
  });

  const taxaAdmLigada = (p.venda?.taxaAdmAtiva ?? VENDA_PADRAO.taxaAdmAtiva) !== false;
  const indiretos = INDIRETOS_PADRAO[cat].filter((i) => !(taxaAdmLigada && i.id === 'adm')).map((i) => {
    const pct = p.indiretos?.[i.id] ?? i.pct;
    return { ...i, pct, valor: (custoDireto * pct) / 100 };
  });
  const totalIndiretos = indiretos.reduce((t, i) => t + i.valor, 0);
  const outorga = p.incluirOutorga === false ? 0 : c.outorga?.valor || 0;
  const total = custoDireto + totalIndiretos + outorga;

  const quantitativos = INDICES[cat].map((q) => ({ nome: q.nome, unidade: q.unidade, quantidade: q.porM2 * areaConstruida, obs: q.obs }));
  // fachada (prédios): perímetro da projeção × altura, mais preciso que índice por m²
  if (cat === 'predio') {
    const fach = c.niveis.filter((n) => n.cotaBase >= 0).reduce((t, n) => {
      const per = n.poligono.reduce((s, a, i) => { const b = n.poligono[(i + 1) % n.poligono.length]; return s + Math.hypot(b.x - a.x, b.y - a.y); }, 0);
      return t + per * n.altura;
    }, 0);
    if (fach > 0) quantitativos.splice(5, 0, { nome: 'Revestimento de fachada', unidade: 'm²', quantidade: fach * 0.75, obs: 'perímetro × altura, descontadas as aberturas' });
  }
  if (cat === 'galpao') {
    const n = c.niveis[0];
    if (n) {
      const per = n.poligono.reduce((s, a, i) => { const b = n.poligono[(i + 1) % n.poligono.length]; return s + Math.hypot(b.x - a.x, b.y - a.y); }, 0);
      quantitativos.push({ nome: 'Fechamento lateral', unidade: 'm²', quantidade: per * n.altura, obs: 'perímetro × pé-direito' });
    }
  }

  // cronograma físico-financeiro: cada etapa distribuída uniformemente na sua janela de tempo
  const meses = prazo(cat, areaConstruida, c.pavimentos);
  const porMes = Array.from({ length: meses }, () => 0);
  for (const et of etapas) {
    const ini = et.inicio * meses, fim = Math.max(et.fim * meses, ini + 0.5);
    for (let m = 0; m < meses; m++) {
      const sobre = Math.max(0, Math.min(fim, m + 1) - Math.max(ini, m));
      porMes[m] += (et.valor * sobre) / (fim - ini);
    }
  }
  // indiretos acompanham a obra proporcionalmente; outorga é paga antes do alvará (mês 1)
  const totalDireto = porMes.reduce((t, v) => t + v, 0) || 1;
  let acum = 0;
  const cronograma = porMes.map((v, i) => {
    const valor = v + (v / totalDireto) * totalIndiretos + (i === 0 ? outorga : 0);
    acum += valor;
    return { mes: i + 1, valor, acumulado: acum, pctAcumulado: acum / (total || 1) };
  });

  const venda = contaVenda(e, c, custoDireto + totalIndiretos, outorga, p.venda);
  const comparativo = comComparativo ? PADROES.map((pd) => {
    const r = calcular(c, e, { ...p, padrao: pd.id, precoM2: undefined }, false);
    return { padrao: pd.id, nome: pd.nome, precoM2: r.precoM2, custoDireto: r.custoDireto, total: r.total, totalPorM2: r.totalPorM2, lucro: r.venda.lucro, margem: r.venda.margem };
  }) : [];

  return {
    categoria: cat, padrao: p.padrao, precoM2, precoM2Tabela: tabela, areaConstruida, areaEquivalente, pavimentos, custoDireto, etapas,
    indiretos, totalIndiretos, outorga, total, totalPorM2: total / (areaConstruida || 1),
    unidades: c.unidades, porUnidade: c.unidades > 1 ? total / c.unidades : undefined,
    quantitativos, prazoMeses: meses, cronograma, comparativo, custoCubEstudo: c.financeiro?.custoObra || 0, venda,
  };
}

export function calcularOrcamento(e: EstudoViabilidade, p: ParametrosOrcamento): ResultadoOrcamento {
  const c = e.resultado?.cenarios.find((x) => x.id === p.cenarioId);
  if (!c) throw new Error('Cenário não encontrado no estudo.');
  return calcular(c, e, p, true);
}

/** Cenários que podem ser orçados (tipos de obra com edificação e que não são inviáveis). */
export function cenariosOrcaveis(e: EstudoViabilidade): Cenario[] {
  return (e.resultado?.cenarios || []).filter((c) => categoriaDe(c) && c.adequacao !== 'inadequado' && c.areaConstruidaTotal > 0);
}

export interface OrcamentoSalvo { codigo: string; criadoEm: string; parametros: ParametrosOrcamento; resumo: { total: number; totalPorM2: number; padrao: PadraoObra; cenario: string; lucro?: number; margem?: number } }

export function codigoOrcamento(e: EstudoViabilidade) {
  const n = (e.orcamentos?.length || 0) + 1;
  return `ORC-${(e.codigo || 'VIA').replace(/^VIA-/, '')}-${n}`;
}

export const AVISO_ORCAMENTO = 'Orçamento preliminar, feito a partir do estudo de viabilidade e de custos médios por m² da região. Não substitui o orçamento executivo: quantidades, preços e prazos devem ser confirmados com os projetos aprovados, cotações de fornecedores e o responsável técnico pela obra.';
