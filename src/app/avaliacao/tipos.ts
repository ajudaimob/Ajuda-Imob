// Módulo Avaliação: PTAM (corretor, Resolução COFECI 1.066/2007) ou laudo (engenheiro/arquiteto),
// pelo método comparativo direto de dados de mercado da NBR 14653-2.
import type { AnuncioMercado, DadosMatricula, LonLat } from '../viabilidade/tipos.js';
import type { MarcaUsuario } from '../viabilidade/marca.js';

export type TipoImovel = 'apartamento' | 'casa' | 'cobertura' | 'sala comercial' | 'loja' | 'terreno' | 'galpão';
export const TIPOS_IMOVEL: { id: TipoImovel; nome: string }[] = [
  { id: 'apartamento', nome: 'Apartamento' }, { id: 'casa', nome: 'Casa' }, { id: 'cobertura', nome: 'Cobertura' },
  { id: 'sala comercial', nome: 'Sala comercial' }, { id: 'loja', nome: 'Loja' }, { id: 'terreno', nome: 'Terreno' }, { id: 'galpão', nome: 'Galpão' },
];

export const FINALIDADES = [
  'Compra e venda', 'Garantia bancária / financiamento', 'Inventário e partilha', 'Divórcio / dissolução de união',
  'Processo judicial', 'Atualização patrimonial / declaração', 'Integralização de capital', 'Outra',
];

export const CONSERVACAO = ['Novo', 'Entre novo e regular', 'Regular', 'Entre regular e reparos simples', 'Necessita reparos simples', 'Necessita reparos importantes'] as const;
export const PADRAO = ['Baixo', 'Normal', 'Médio-alto', 'Alto', 'Luxo'] as const;
export const DIFERENCIAIS = ['Vista para o mar', 'Frente para o mar', 'Piscina', 'Elevador', 'Área de lazer completa', 'Sacada com churrasqueira', 'Mobiliado', 'Portaria 24 h', 'Próximo à praia', 'Esquina'];

export interface Solicitante { nome: string; documento?: string; telefone?: string; email?: string }

export interface CaracteristicasImovel {
  tipo: TipoImovel;
  endereco: string;
  complemento?: string;          // apto, bloco, sala
  bairro?: string;
  cidade: string;
  inscricao?: string;
  /** área usada na comparação: privativa (apto/sala), construída (casa/galpão) ou do terreno (terreno) */
  area: number;
  areaTotal?: number;
  areaTerreno?: number;
  dormitorios?: number;
  suites?: number;
  vagas?: number;
  banheiros?: number;
  andar?: number;
  idade?: number;                // anos
  conservacao?: (typeof CONSERVACAO)[number];
  padrao?: (typeof PADRAO)[number];
  diferenciais?: string[];
  descricao?: string;            // texto livre da vistoria (benfeitorias, acabamentos)
}

export interface Amostra extends AnuncioMercado {
  id: string;
  vagas?: number;
  suites?: number;
  manual?: boolean;              // incluída à mão por quem avalia
  excluida?: boolean;            // tirada à mão por quem avalia
}

export interface FatoresAmostra {
  id: string;
  vu: number;                    // R$/m² anunciado
  oferta: number;
  area: number;
  dormitorios: number;
  vagas: number;
  conjunto: number;              // produto dos fatores de homogeneização (sem a oferta)
  vuHomogeneizado: number;
  descartada?: 'fora do intervalo de ajuste' | 'saneamento (Chauvenet)';
}

export interface ResultadoAvaliacao {
  amostrasUsadas: number;
  amostrasPesquisadas: number;
  fatores: FatoresAmostra[];
  media: number;                 // R$/m² homogeneizado
  desvio: number;
  cv: number;
  t: number;
  icMin: number; icMax: number;  // R$/m², IC 80%
  amplitude: number;             // amplitude do IC / média
  grauPrecisao: 'III' | 'II' | 'I' | 'fora';
  pontosFundamentacao: number[]; // itens 1 a 4
  grauFundamentacao: 'III' | 'II' | 'I' | 'fora';
  valorCalculado: number;
  valorMercado: number;          // arredondado
  valorMinimo: number; valorMaximo: number;   // IC aplicado à área
  arbitrioMin: number; arbitrioMax: number;   // campo de arbítrio ±15%
  liquidez: 'alta' | 'média' | 'baixa';
  diferencaPretendido?: number;  // (pretendido − mercado) / mercado
  avisos: string[];
}

export type ModeloDocumento = 'ptam' | 'laudo';
/** Aparência do PDF: modelo visual e paleta de cores escolhidos pelo avaliador. */
export type ModeloVisual = 'classico' | 'moderno' | 'executivo';
export type Paleta = 'marinho' | 'verde' | 'grafite';
export interface Aparencia { modelo: ModeloVisual; paleta: Paleta }
export type Profissao = 'corretor' | 'engenheiro' | 'arquiteto';
export const PROFISSOES: { id: Profissao; nome: string; registro: string; documento: string; modelo: ModeloDocumento }[] = [
  { id: 'corretor', nome: 'Corretor de imóveis', registro: 'CRECI', documento: 'PTAM', modelo: 'ptam' },
  { id: 'engenheiro', nome: 'Engenheiro(a)', registro: 'CREA', documento: 'Laudo NBR 14653', modelo: 'laudo' },
  { id: 'arquiteto', nome: 'Arquiteto(a)', registro: 'CAU', documento: 'Laudo NBR 14653', modelo: 'laudo' },
];

export interface Avaliacao {
  id?: string;
  numero?: number;
  codigo?: string;               // AVA-AAAA-000001
  criadoEm: string;
  modelo: ModeloDocumento;
  finalidade: string;
  objetivo: string;
  solicitante: Solicitante;
  imovel: CaracteristicasImovel;
  localizacao: LonLat;
  aneisLote?: [number, number][][];
  matricula?: DadosMatricula & { areaPrivativa?: number; areaTotal?: number; fracaoIdeal?: string; unidade?: string; tipoImovel?: string; endereco?: string };
  fotos: { url: string; legenda?: string }[];
  /** Respondido no início: o imóvel tem matrícula no Registro de Imóveis? (false = não possui) */
  possuiMatricula?: boolean;
  valorPretendido?: number;
  /** valor que o avaliador adota e assina (obrigatório para o PDF); o calculado pela amostra é a referência */
  valorAvaliador?: number;
  justificativaAvaliador?: string;
  dataVistoria: string;          // aaaa-mm-dd
  amostras: Amostra[];
  dataPesquisa?: string;
  raioKm: number;
  resultado?: ResultadoAvaliacao;
  responsavel: { profissao?: Profissao; cnai?: string; tipoRegistro?: 'CNAI' | 'CRECI'; art?: string };
  marca?: MarcaUsuario;
  observacoes?: string;
  aparencia?: Aparencia;
  modoTeste?: boolean;
}

export interface ResumoAvaliacao { tipo: string; bairro?: string; area: number; valor?: number; grau?: string; amostras?: number }

/** Valor final do parecer: o do avaliador; sem ele, o calculado (só para mostrar na tela). */
export const valorFinal = (a: Avaliacao) => a.valorAvaliador || a.resultado?.valorMercado || 0;
