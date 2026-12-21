// Tipos compartilhados do módulo de Viabilidade (frontend + funções serverless).

export type PerfilAcesso = 'comum' | 'profissional';

export interface Ponto { x: number; y: number }          // metros, sistema local
export interface LonLat { lon: number; lat: number }

export interface ParametrosZona {
  nome: string;                 // ex.: ARM-3.5
  descricao: string;            // ex.: Área Residencial Mista
  macroarea?: string;
  percentualLote?: number;      // % do lote nessa zona
  pavimentos: number;           // A1
  pavimentosTDC: number;        // A2
  taxaOcupacao: number;         // 0.50
  taxaImpermeabilizacao: number;// 0.70
  alturaFachada: number;        // m
  alturaCumeeira: number;       // m
  caMinimo: number;
  caBasico: number;
  caOODC: number;
  caTDC: number;
  caSubsolo: number;
  caMaximo: number;
  areaMinimaLote?: number;
  testadaMinima?: number;
  densidadeLiquida?: number;    // hab/ha (referência)
  areaMaximaCondominio?: number;// ha
}

export interface DadosVia {
  nome: string;
  hierarquia?: string;          // ex.: Coletora Insular CI-306
  faixaDominio?: number;        // m
  afastamentoEdificacaoEixo?: number; // m
  alinhamentoMuroEixo?: number; // m
  larguraPasseio?: number;      // m
}

export interface IncentivosMapa {
  adiI: boolean;
  adiII: boolean;
  adiIdescricao?: string;       // via/hierarquia que gera a ADI
  usoMisto: boolean;            // zona elegível ao incentivo de uso misto (Art. 295-D)
  fruicaoPublica: boolean;
  desenvolvimentoEconomico: boolean;
  sustentabilidade: boolean;
  artePublica: boolean;
  hbr: boolean;
  aeis: boolean;
  oodc: boolean;
}

export interface RestricaoAmbiental {
  camada: string;               // ex.: APP curso d'água 30 m
  tipo: 'proibitiva' | 'condicionante' | 'informativa';
  areaAfetada?: number;         // m² dentro do lote
  percentual?: number;
  fonte: 'geoportal' | 'consulta_ambiental' | 'consulta_viabilidade';
  detalhe?: string;
}

export interface DadosMatricula {
  /** Documento enviado: certidão de matrícula ou contrato (promessa/escritura) de compra e venda. */
  origem?: 'matricula' | 'contrato';
  dataContrato?: string;
  valorContrato?: number;
  vendedores?: { nome: string; documento?: string }[];
  numero?: string;
  cartorio?: string;
  cnm?: string;
  dataEmissao?: string;
  inscricaoImobiliaria?: string;
  area?: number;
  descricaoImovel?: string;
  medidas?: { lado: string; medida: number; confrontacao?: string }[];
  verticesUTM?: { nome: string; e: number; n: number }[];
  proprietarios?: { nome: string; documento?: string }[];
  onusAtivos?: string[];
  onusCancelados?: string[];
  construcoesAverbadas?: string[];
  observacoes?: string[];
}

/** Como chamar o documento do imóvel enviado (matrícula ou contrato de compra e venda). */
export function docImovel(m?: DadosMatricula) {
  const contrato = m?.origem === 'contrato';
  const ref = m?.numero ? `nº ${m.numero}${m.cartorio ? ` – ${m.cartorio}` : ''}` : '';
  return {
    contrato,
    nome: contrato ? 'Contrato de compra e venda' : 'Matrícula',
    resumo: contrato ? `Contrato de compra e venda${m?.dataContrato ? ` de ${m.dataContrato}` : ''}${m?.numero ? ` · matrícula nº ${m.numero}` : ''}` : ref ? `Matrícula ${ref}` : 'Matrícula',
    rotuloDono: contrato ? 'Comprador(es), conforme contrato' : 'Proprietário(s), conforme matrícula',
  };
}

export interface DadosConsultaViabilidade {
  numero?: string;
  dataEmissao?: string;
  validadeDias?: number;
  inscricaoImobiliaria?: string;
  endereco?: string;
  distrito?: string;
  areaCadastro?: number;
  zonas?: { nome: string; percentual: number }[];
  usoSolicitado?: string;
  adequacaoUso?: string;
  observacoes?: string[];        // ADI-I, projeto de parcelamento etc.
  via?: DadosVia;
  limites?: Partial<ParametrosZona>;
  pgvResidencial?: number;
  pgvNaoResidencial?: number;
  restricoesOutras?: string[];
  subsoloCondicionado?: boolean; // IN-FLORAM 04/2022 (Ingleses, Campeche etc.)
}

export interface DadosConsultaAmbiental {
  numero?: string;
  dataEmissao?: string;
  inscricaoImobiliaria?: string;
  areaImovel?: number;
  areaComRestricao?: number;
  areaSemRestricao?: number;
  restricoesProibitivas?: string[];
  condicionantes?: string[];
  unidadeConservacao?: boolean;
  topografia?: string;
}

export interface DadosGeoportal {
  /** Quando o estudo une lotes vizinhos (remembramento): todas as inscrições e a área de cada uma. */
  inscricoes?: string[];
  lotesUnidos?: { inscricao: string; area: number }[];
  encontrado: boolean;
  inscricao?: string;
  endereco?: string;
  bairro?: string;
  plusCode?: string;
  poligono?: LonLat[];           // anel externo do lote (WGS84)
  centroide?: LonLat;
  areaPoligono?: number;
  frenteIndice?: number;         // índice da aresta voltada para a via (no polígono simplificado)
  frentePonto?: LonLat;          // ponto da via mais próximo do lote (preferível ao índice)
  frentesPontos?: (LonLat & { via?: string })[]; // lote de esquina: um ponto em cada via que encosta no lote
  origemPoligono?: 'geoportal' | 'mapa';
  zonas?: ParametrosZona[];
  via?: DadosVia;
  incentivos?: IncentivosMapa;
  restricoes?: RestricaoAmbiental[];
  entorno?: { lotes: LonLat[][]; edificacoes: { anel: LonLat[]; pavimentos?: number }[] };
  areaRestritaTotal?: number;    // união das restrições proibitivas dentro do lote (m²)
  pgUrbResidencial?: number;
  pgUrbNaoResidencial?: number;
  pgvTerritorialM2?: number;
  bairroInfo?: { nome: string; populacao?: number; domicilios?: number; mediaMoradores?: number; densidade?: number; regiao?: string };
  avisos?: string[];
}

export interface PremissasEstudo {
  peDireito: number;             // piso a piso residencial (m)
  peDireitoTerreo: number;       // térreo comercial (m)
  eficienciaPrivativa: number;   // área privativa / área computável residencial
  areaUnidade: number;           // m² privativos por unidade
  vagasPorUnidade: number;
  areaPorVaga: number;           // m² incluindo circulação
  cub: number;                   // R$/m²
  fatorPadrao: number;           // 1.0 normal, 1.2 alto
  custosIndiretos: number;       // % sobre obra (projetos, taxas, adm)
  impostosComercializacao: number; // % sobre VGV
  precoM2Venda: number;          // R$/m² privativo
  precoM2Comercial: number;      // R$/m² privativo loja/sala
  precoM2Galpao: number;         // R$/m²
  precoM2Lote: number;           // R$/m² de lote urbanizado
  // Valores de venda do m² privativo informados por quem faz o estudo (substituem a pesquisa de mercado)
  precoM2VendaManual?: number;
  precoM2ComercialManual?: number;
  precoM2CasaManual?: number;
  valorTerreno?: number;         // R$, se informado
  permutaPercentual: number;     // % do VGV em permuta
  ieOutorga: number;             // Índice de Estímulos LC 755/2023 (0–1)
  descontoOutorgaNaoPecuniaria: boolean; // 20% Decreto 27.238/2024
  usarSustentabilidade: number;  // acréscimo de TO (0–0.10)
  usarArtePublica: boolean;      // +2% TO
  permitirSubsolo: boolean;
  margemAlvo: number;            // para valor residual do terreno
  areaTerrenoManual?: number;    // ajuste do profissional
  pavimentosManual?: number;     // palpite do profissional para o cenário de incentivos
}

export type Adequacao = 'adequado' | 'condicionado' | 'verificar' | 'inadequado';

export interface PavimentoCenario {
  nivel: string;                 // 'Subsolo', 'Térreo', '2º', ...
  uso: string;
  cotaBase: number;
  altura: number;
  areaPiso: number;
  computavel: boolean;
  poligono: Ponto[];             // projeção no sistema local
}

export interface Cenario {
  id: string;
  nome: string;
  tipologia: 'casa' | 'casas_condominio' | 'multifamiliar' | 'uso_misto' | 'comercial' | 'galpao' | 'desmembramento' | 'loteamento' | 'condominio_lotes';
  adequacao: Adequacao;
  incentivos: string[];
  pavimentos: number;
  alturaTotal: number;
  afastamentoFrontal: number;
  afastamentoLateralMax: number;
  areaComputavel: number;
  areaConstruidaTotal: number;
  areaPrivativa: number;
  caUtilizado: number;
  taxaOcupacaoTerreo: number;
  unidades: number;
  descricaoUnidades: string;
  vagas: number;
  lotes?: number;
  niveis: PavimentoCenario[];
  outorga: { areaExcedente: number; pgUrb: number; ie: number; valor: number; formula: string };
  financeiro: {
    vgv: number; custoObra: number; custosIndiretos: number; outorga: number; impostos: number;
    terreno: number; custoTotal: number; lucro: number; margem: number; roi: number;
    valorResidualTerreno: number; permutaUnidades: number;
  };
  observacoes: string[];
}

export interface ResultadoEstudo {
  areaReferencia: number;
  areaUtil: number;
  divergenciasArea: string[];
  alertasDocumentos: string[];
  zonaPrincipal: ParametrosZona;
  incentivosAplicaveis: { nome: string; artigo: string; aplica: boolean; efeito: string; observacao?: string }[];
  pavimentosMaximosIncentivados: number;
  cenarios: Cenario[];
  recomendado: string;           // id do cenário
  criterioRecomendacao: 'lucro' | 'aproveitamento' | 'ideia';
  versaoRegras?: number;
  lote: { poligono: Ponto[]; frenteIndice: number; frentes?: number[]; testada: number; profundidade: number; origem?: LonLat };
  entorno?: { lotes: Ponto[][]; edificacoes: { poligono: Ponto[]; altura: number }[] };
}

export interface AnuncioMercado {
  titulo: string;
  url: string;
  portal?: string;
  tipo: string;                  // apartamento, casa, sala, galpão, terreno
  bairro?: string;
  areaPrivativa?: number;
  preco?: number;
  precoM2?: number;
  dormitorios?: number;
  distanciaKm?: number;
  lat?: number;
  lon?: number;
}

export interface PesquisaMercado {
  dataPesquisa: string;
  raioKm: number;
  anuncios: AnuncioMercado[];
  medianaM2Apartamento?: number;
  medianaM2Casa?: number;
  medianaM2Comercial?: number;
  medianaM2Terreno?: number;
  medianaM2Galpao?: number;
  observacoes?: string[];
}

/** O que entra no estudo – escolhido por quem faz o estudo. */
export interface OpcoesEstudo {
  incluirAnuncios: boolean;      // pesquisa de mercado com anúncios reais (raio de 10 km)
  incluirValores: boolean;       // estudo de valores: VGV, custos, lucro, margem, permuta, valor do terreno
  cenarios?: string[];           // tipos de obra a incluir (ids); vazio/ausente = todos
  /** simplificado: PDF curto (resumo, ficha do cenário, implantação, quadro de cenários e outorga); completo: tudo */
  nivel?: 'simplificado' | 'completo';
}

export interface DocumentosLote {
  inscricao: string;
  consulta?: DadosConsultaViabilidade;
  ambiental?: DadosConsultaAmbiental;
  matricula?: DadosMatricula;
}

export interface EstudoViabilidade {
  id?: string;
  numero?: number;
  codigo?: string;               // VIA-2026-000001
  nomeEstudo: string;
  solicitante: string;
  perfil: PerfilAcesso;
  responsavelTecnico?: { nome: string; registro?: string };
  criadoEm: string;
  consulta?: DadosConsultaViabilidade;
  ambiental?: DadosConsultaAmbiental;
  matricula?: DadosMatricula;
  geoportal?: DadosGeoportal;
  /** Remembramento: documentos de cada lote escolhido no mapa (consulta/ambiental/matrícula acima ficam com a soma). */
  lotes?: DocumentosLote[];
  premissas: PremissasEstudo;
  opcoes?: OpcoesEstudo;
  resultado?: ResultadoEstudo;
  mercado?: PesquisaMercado;
  parecer?: Record<string, string>;   // seções em texto
  orcamentos?: import('./orcamento.js').OrcamentoSalvo[];  // orçamentos preliminares de obra pedidos depois do estudo
  notasProfissional?: string;
  /** Marca e assinatura de quem fez o estudo (copiada ao salvar; sai na capa, no cabeçalho e no fim do PDF). */
  marca?: import('./marca.js').MarcaUsuario;
  /** O que a pessoa quer construir, em texto livre, e como o sistema atendeu. */
  ideia?: import('./ideia.js').IdeiaProjeto;
}
