// Motor de regras da viabilidade – Florianópolis.
// Recebe os dados extraídos (consulta, ambiental, matrícula) e do Geoportal e devolve cenários com
// volumetria, áreas, outorga onerosa estimada e indicadores financeiros. Todos os números do estudo saem daqui;
// a IA só redige o parecer a partir deste resultado.

import {
  adequacaoUso, afastamentoLateral, calcularOutorga, familiaZona, LOCAIS_SUBSOLO_CONDICIONADO,
  pavimentosAdicionaisMaximos, permiteEmbasamento80, taxaOcupacaoPavimento, ZONAS_USO_MISTO,
} from './legislacao.js';
import { areaAbs, arestaMaisProxima, arestasFrente, dimensoesLote, escalarParaArea, loteRetangular, projetarLocal, projetarPonto, recuarPoligono, simplificar } from './geometria.js';
import type {
  Adequacao, Cenario, EstudoViabilidade, IncentivosMapa, LonLat, ParametrosZona, PavimentoCenario, Ponto, PremissasEstudo, ResultadoEstudo,
} from './tipos.js';

const r2 = (n: number) => Math.round(n * 100) / 100;

function normalizarInscricao(s?: string) { return (s || '').replace(/\D/g, '').slice(0, 11); }

/** Tipos de obra que o motor avalia (ids usados para escolher o que entra no estudo). */
export const TIPOS_CENARIO: { id: string; nome: string }[] = [
  { id: 'casa', nome: 'Residência unifamiliar' },
  { id: 'casas', nome: 'Casas/sobrados em condomínio' },
  { id: 'multi_basico', nome: 'Prédio residencial sem outorga' },
  { id: 'multi_oodc', nome: 'Prédio residencial com outorga' },
  { id: 'misto_incentivos', nome: 'Uso misto com incentivos' },
  { id: 'comercial', nome: 'Comercial (lojas e salas)' },
  { id: 'galpao', nome: 'Galpão / depósito' },
  { id: 'parcelamento', nome: 'Desmembramento / loteamento' },
];

export function zonaPrincipal(e: EstudoViabilidade): ParametrosZona {
  const geo = e.geoportal?.zonas?.slice().sort((a, b) => (b.percentualLote ?? 0) - (a.percentualLote ?? 0))[0];
  const lim = e.consulta?.limites || {};
  const nomeConsulta = e.consulta?.zonas?.slice().sort((a, b) => b.percentual - a.percentual)[0]?.nome;
  const base: ParametrosZona = {
    nome: nomeConsulta || geo?.nome || 'Não identificado', descricao: geo?.descricao || '',
    pavimentos: 2, pavimentosTDC: 0, taxaOcupacao: 0.5, taxaImpermeabilizacao: 0.7, alturaFachada: 7.5, alturaCumeeira: 10.5,
    caMinimo: 0.1, caBasico: 1, caOODC: 0, caTDC: 0, caSubsolo: 0, caMaximo: 1,
  };
  // A consulta de viabilidade emitida pela PMF prevalece sobre a camada do mapa.
  return { ...base, ...(geo || {}), ...Object.fromEntries(Object.entries(lim).filter(([, v]) => v !== undefined && v !== null)) } as ParametrosZona;
}

function incentivosDoEstudo(e: EstudoViabilidade): IncentivosMapa {
  const g = e.geoportal?.incentivos;
  const obs = (e.consulta?.observacoes || []).join(' ').toUpperCase();
  return {
    adiI: !!g?.adiI || obs.includes('ADI-I ') || obs.includes('ADI-I -') || /\bADI-I\b(?!I)/.test(obs),
    adiII: !!g?.adiII || /\bADI-II\b/.test(obs),
    adiIdescricao: g?.adiIdescricao,
    usoMisto: !!g?.usoMisto,
    fruicaoPublica: !!g?.fruicaoPublica,
    desenvolvimentoEconomico: !!g?.desenvolvimentoEconomico,
    sustentabilidade: !!g?.sustentabilidade,
    artePublica: !!g?.artePublica,
    hbr: !!g?.hbr,
    aeis: !!g?.aeis,
    oodc: g?.oodc ?? true,
  };
}

interface Contexto {
  e: EstudoViabilidade;
  p: PremissasEstudo;
  zona: ParametrosZona;
  lote: Ponto[];
  frente: number;
  frentes: number[];
  areaRef: number;
  areaUtil: number;
  recuoFrontal: number;
  pgUrbRes: number;
  pgUrbNaoRes: number;
  subsoloCondicionado: boolean;
}

interface Pavimento { uso: 'garagem' | 'comercial' | 'residencial' | 'galpao' | 'casa'; altura: number; intermediario?: boolean }

function montarNiveis(ctx: Contexto, pavs: Pavimento[], opts: { npAntesIncentivo: number; multTO: number; embasamento80: boolean; limiteComputavel: number; extraTO?: number; maxPiso?: number }) {
  const { zona, lote, frentes, areaUtil, recuoFrontal, p } = ctx;
  const niveis: PavimentoCenario[] = [];
  let cota = 0;
  let computavel = 0;
  let afastMax = 0;
  const n = pavs.length;
  let numero = 0; // número do pavimento (o piso intermediário não conta)
  for (let k = 1; k <= n; k++) {
    const pv = pavs[k - 1];
    if (!pv.intermediario) numero++;
    const topo = cota + pv.altura;
    const embasa = opts.embasamento80 && numero <= 2 && pv.uso !== 'residencial';
    const lat = embasa ? 0 : afastamentoLateral(topo);
    afastMax = Math.max(afastMax, lat);
    const recuos = lote.map((_, i) => (frentes.includes(i) ? recuoFrontal : lat));
    let poly = recuarPoligono(lote, recuos);
    let to = embasa ? 0.8 : taxaOcupacaoPavimento(zona.taxaOcupacao, opts.npAntesIncentivo, numero) * opts.multTO;
    to += (opts.extraTO || 0) + p.usarSustentabilidade + (p.usarArtePublica ? 0.02 : 0);
    to = Math.min(to, embasa ? 0.8 : 1);
    // piso intermediário: até 75% da área do pavimento de baixo (IN 004/SMHDU/2023)
    const tetoInter = pv.intermediario && niveis.length ? niveis[niveis.length - 1].areaPiso * 0.75 : Infinity;
    poly = escalarParaArea(poly, Math.min(to * areaUtil, opts.maxPiso ?? Infinity, tetoInter));
    let a = areaAbs(poly);
    const conta = pv.uso !== 'garagem';
    if (conta) {
      const resta = opts.limiteComputavel - computavel;
      if (resta <= 1) break;
      if (a > resta) { poly = escalarParaArea(poly, resta); a = resta; }
      computavel += a;
    }
    if (a < 15) break;
    niveis.push({
      nivel: pv.intermediario ? 'Piso intermediário' : numero === 1 ? 'Térreo' : `${numero}º pavimento`, uso: pv.uso, cotaBase: cota, altura: pv.altura,
      areaPiso: r2(a), computavel: conta, poligono: poly,
    });
    cota = topo;
  }
  return { niveis, computavel, afastMax, altura: cota };
}

function financeiro(ctx: Contexto, c: { areaResPriv: number; areaComPriv: number; areaGalpao: number; areaLotes: number; areaConstruida: number; areaGaragem: number; outorga: number; unidades: number; precoResM2?: number }) {
  const { p } = ctx;
  const vgv = c.areaResPriv * (c.precoResM2 ?? p.precoM2Venda) + c.areaComPriv * p.precoM2Comercial + c.areaGalpao * p.precoM2Galpao + c.areaLotes * p.precoM2Lote;
  const areaEquivalente = (c.areaConstruida - c.areaGaragem) + c.areaGaragem * 0.6;
  const custoObra = c.areaLotes > 0 ? c.areaLotes * 220 : areaEquivalente * p.cub * p.fatorPadrao * (c.areaGalpao > 0 ? 0.55 : 1);
  const custosIndiretos = custoObra * p.custosIndiretos;
  const impostos = vgv * p.impostosComercializacao;
  const terreno = p.valorTerreno ?? vgv * p.permutaPercentual; // sem preço informado, considera permuta
  const custoSemTerreno = custoObra + custosIndiretos + c.outorga + impostos;
  const custoTotal = custoSemTerreno + terreno;
  const lucro = vgv - custoTotal;
  const valorResidualTerreno = Math.max(0, vgv * (1 - p.margemAlvo) - custoSemTerreno);
  return {
    vgv: r2(vgv), custoObra: r2(custoObra), custosIndiretos: r2(custosIndiretos), outorga: r2(c.outorga), impostos: r2(impostos),
    terreno: r2(terreno), custoTotal: r2(custoTotal), lucro: r2(lucro), margem: vgv > 0 ? lucro / vgv : 0,
    roi: custoTotal > 0 ? lucro / custoTotal : 0, valorResidualTerreno: r2(valorResidualTerreno),
    permutaUnidades: Math.round(c.unidades * p.permutaPercentual * 10) / 10,
  };
}

function cenarioVertical(ctx: Contexto, cfg: {
  id: string; nome: string; tipologia: Cenario['tipologia']; adequacao: Adequacao; pavimentos: number; usaOODC: boolean;
  incentivos: string[]; pavIncentivo: number; terreoComercial: boolean; todoComercial?: boolean; multTO: number; obs: string[];
}): Cenario {
  const { zona, p, areaRef, areaUtil } = ctx;
  const npBase = cfg.pavimentos - cfg.pavIncentivo;
  const emb80 = permiteEmbasamento80(zona.nome, cfg.pavimentos);
  let limiteCA = areaRef * (zona.caBasico + (cfg.usaOODC ? zona.caOODC : 0));
  // Pavimentos de incentivo trazem acréscimo de CA equivalente (Art. 295-O, §1º, IV).
  const pavs: Pavimento[] = [];
  const comIntermediario = cfg.terreoComercial && !cfg.todoComercial;
  for (let k = 1; k <= cfg.pavimentos; k++) {
    let uso: Pavimento['uso'] = cfg.todoComercial ? 'comercial' : 'residencial';
    if (k === 1) uso = cfg.terreoComercial ? 'comercial' : 'garagem';
    if (k === 2 && emb80 && !cfg.todoComercial && !comIntermediario) uso = 'garagem';
    pavs.push({ uso, altura: k === 1 && uso === 'comercial' ? p.peDireitoTerreo : p.peDireito });
    // uso misto: entre o térreo e o 2º pavimento, piso intermediário com garagem e mezanino das lojas
    if (k === 1 && comIntermediario) pavs.push({ uso: 'garagem', altura: 2.8, intermediario: true });
  }
  // estimativa do acréscimo de CA dos pavimentos incentivados
  if (cfg.pavIncentivo > 0) {
    const prova = montarNiveis(ctx, pavs, { npAntesIncentivo: npBase, multTO: cfg.multTO, embasamento80: emb80, limiteComputavel: Infinity });
    const sup = prova.niveis.slice(-cfg.pavIncentivo).filter((n) => n.computavel).reduce((s, n) => s + n.areaPiso, 0);
    limiteCA += sup;
  }
  let vol = montarNiveis(ctx, pavs, { npAntesIncentivo: npBase, multTO: cfg.multTO, embasamento80: emb80, limiteComputavel: limiteCA });

  // Cobertura com lazer (academia, lavanderia, coworking, deck) + barrilete e reservatório: área construída não computável,
  // não conta como pavimento. Proporções do projeto aprovado da Estr. Dom João Becker 1290 (cobertura ≈ 91% do andar-tipo: 40% fechada + 50% descoberta).
  if (!cfg.todoComercial && vol.niveis.filter((n) => n.uso === 'residencial').length >= 2) {
    const topo = vol.niveis[vol.niveis.length - 1];
    const aCob = r2(topo.areaPiso * 0.9);
    vol.niveis.push({ nivel: 'Cobertura (lazer)', uso: 'lazer', cotaBase: vol.altura, altura: 3, areaPiso: aCob, computavel: false, poligono: escalarParaArea(topo.poligono, aCob) });
    vol.niveis.push({ nivel: 'Barrilete e reservatório', uso: 'tecnico', cotaBase: vol.altura + 3, altura: 3, areaPiso: 30, computavel: false, poligono: escalarParaArea(topo.poligono, 15) });
  }

  // Garagem: vagas exigidas × área por vaga. Se o térreo/embasamento não comporta, reduz unidades.
  const areaGaragemDisponivel = vol.niveis.filter((n) => n.uso === 'garagem').reduce((s, n) => s + n.areaPiso, 0)
    + (cfg.terreoComercial ? Math.max(0, (vol.niveis[0]?.areaPiso ?? 0) * 0) : 0);
  const areaRes = vol.niveis.filter((n) => n.uso === 'residencial').reduce((s, n) => s + n.areaPiso, 0);
  let areaCom = vol.niveis.filter((n) => n.uso === 'comercial').reduce((s, n) => s + n.areaPiso, 0);
  if (cfg.terreoComercial && !emb80) areaCom -= (vol.niveis[0]?.areaPiso ?? 0) * 0.5; // metade do térreo para vagas
  let unidades = Math.floor((areaRes * p.eficienciaPrivativa) / p.areaUnidade);
  const vagasPossiveis = Math.floor(areaGaragemDisponivel / p.areaPorVaga) + (cfg.terreoComercial && !emb80 ? Math.floor((vol.niveis[0]?.areaPiso ?? 0) * 0.5 / p.areaPorVaga) : 0);
  const obs = [...cfg.obs];
  if (!cfg.todoComercial && p.vagasPorUnidade > 0 && unidades * p.vagasPorUnidade > vagasPossiveis) {
    if (p.permitirSubsolo && !ctx.subsoloCondicionado) {
      obs.push('Vagas excedentes acomodadas em subsolo (CA adicional de subsolo depende de TDC).');
    } else {
      const unAntes = unidades;
      unidades = Math.max(0, Math.floor(vagasPossiveis / p.vagasPorUnidade));
      if (unidades < unAntes) obs.push(`Número de unidades limitado pelas vagas no térreo/embasamento (${vagasPossiveis} vagas). Com subsolo seriam ${unAntes} unidades.`);
    }
  }
  const salas = cfg.todoComercial ? Math.floor((areaCom * p.eficienciaPrivativa) / 40) : (areaCom > 0 ? Math.max(1, Math.floor((areaCom * 0.85) / 60)) : 0);
  const areaResPriv = unidades * p.areaUnidade;
  const areaComPriv = areaCom * (cfg.todoComercial ? p.eficienciaPrivativa : 0.85);
  const vagas = cfg.todoComercial ? Math.floor(vagasPossiveis) : Math.min(vagasPossiveis, Math.ceil(unidades * p.vagasPorUnidade));
  const areaGaragem = vol.niveis.filter((n) => n.uso === 'garagem').reduce((s, n) => s + n.areaPiso, 0);
  const areaConstruida = vol.niveis.reduce((s, n) => s + n.areaPiso, 0);
  const pgUrb = cfg.todoComercial ? ctx.pgUrbNaoRes : (areaCom > 0 ? (ctx.pgUrbRes * areaRes + ctx.pgUrbNaoRes * areaCom) / Math.max(1, areaRes + areaCom) : ctx.pgUrbRes);
  const outorga = calcularOutorga(vol.computavel, areaRef, zona.caBasico, pgUrb, p.ieOutorga, p.descontoOutorgaNaoPecuniaria);
  if (outorga.areaExcedente > 0 && !cfg.usaOODC && cfg.pavIncentivo === 0) {
    // cenário sem outorga não pode passar do CA básico – já limitado acima
  }
  const fin = financeiro(ctx, { areaResPriv, areaComPriv, areaGalpao: 0, areaLotes: 0, areaConstruida, areaGaragem, outorga: outorga.valor, unidades: unidades + salas });
  const alturaFach = vol.altura;
  if (alturaFach > zona.alturaFachada + cfg.pavIncentivo * 3.6 + 0.01) obs.push(`Altura estimada (${alturaFach.toFixed(1)} m) acima do limite de fachada; ajustar pé-direito no projeto.`);
  return {
    id: cfg.id, nome: cfg.nome, tipologia: cfg.tipologia, adequacao: cfg.adequacao, incentivos: cfg.incentivos,
    pavimentos: vol.niveis.filter((n) => n.nivel !== 'Piso intermediário' && n.uso !== 'lazer' && n.uso !== 'tecnico').length, alturaTotal: r2(alturaFach), afastamentoFrontal: ctx.recuoFrontal, afastamentoLateralMax: r2(vol.afastMax),
    areaComputavel: r2(vol.computavel), areaConstruidaTotal: r2(areaConstruida), areaPrivativa: r2(areaResPriv + areaComPriv),
    caUtilizado: r2(vol.computavel / areaRef), taxaOcupacaoTerreo: r2((vol.niveis[0]?.areaPiso ?? 0) / areaUtil),
    unidades: unidades + salas,
    descricaoUnidades: cfg.todoComercial ? `${salas} salas comerciais (~40 m²)` : `${unidades} unidades de ~${p.areaUnidade} m² privativos${salas ? ` + ${salas} loja(s) no térreo` : ''}${vol.niveis.some((n) => n.uso === 'lazer') ? ' + cobertura com lazer' : ''}`,
    vagas, niveis: vol.niveis, outorga, financeiro: fin, observacoes: obs,
  };
}

/** Sobe quando as regras do motor mudam: estudos salvos com versão anterior são recalculados ao abrir. */
export const VERSAO_REGRAS = 2;

export function calcularEstudo(e: EstudoViabilidade): ResultadoEstudo {
  const p = e.premissas;
  const zona = zonaPrincipal(e);
  const inc = incentivosDoEstudo(e);
  const fam = familiaZona(zona.nome);

  // ---- Conferência cruzada de documentos --------------------------------------------------
  const alertas: string[] = [];
  const insc = normalizarInscricao(e.consulta?.inscricaoImobiliaria || e.geoportal?.inscricao);
  const inscAmb = normalizarInscricao(e.ambiental?.inscricaoImobiliaria);
  const inscMat = normalizarInscricao(e.matricula?.inscricaoImobiliaria);
  const ambientalOutroImovel = !!(insc && inscAmb && insc !== inscAmb);
  // matrícula com CIB ou sem inscrição completa não é comparável; se a inscrição da consulta aparece no texto da matrícula, é o mesmo imóvel
  const textoMat = JSON.stringify([e.matricula?.observacoes, e.matricula?.descricaoImovel]).replace(/\D/g, '');
  const matriculaOutroImovel = !!(insc && inscMat && inscMat.length >= 11 && insc !== inscMat && !textoMat.includes(insc));
  if (ambientalOutroImovel) alertas.push(`A Consulta Ambiental enviada (inscrição ${e.ambiental?.inscricaoImobiliaria}) é de outro imóvel: a consulta de viabilidade é da inscrição ${e.consulta?.inscricaoImobiliaria}. Ela foi desconsiderada e as restrições ambientais foram verificadas no Geoportal para o imóvel correto. Emita a Consulta Ambiental deste imóvel.`);
  if (matriculaOutroImovel) alertas.push(`A matrícula ${e.matricula?.numero ?? ''} indica a inscrição ${e.matricula?.inscricaoImobiliaria}, diferente da consulta de viabilidade (${e.consulta?.inscricaoImobiliaria}). A área da matrícula foi desconsiderada; confirme se é o mesmo imóvel antes de usar o estudo.`);
  if (!matriculaOutroImovel && e.matricula?.onusAtivos?.length) alertas.push(`Matrícula com ônus ativo: ${e.matricula.onusAtivos.join('; ')}.`);
  const viaAl = e.consulta?.via || e.geoportal?.via;
  if (viaAl?.alinhamentoMuroEixo && viaAl.faixaDominio) alertas.push(`Alargamento viário: o novo alinhamento do muro fica a ${viaAl.alinhamentoMuroEixo} m do eixo da ${viaAl.nome || 'via'} (faixa de domínio de ${viaAl.faixaDominio} m). Se a rua hoje for mais estreita, a faixa entre a divisa atual e o novo alinhamento sai do lote e a taxa de ocupação passa a ser medida na área que sobra. Confira no levantamento topográfico.`);
  if (e.consulta?.dataEmissao && e.consulta.validadeDias) alertas.push(`Consulta de viabilidade nº ${e.consulta.numero ?? ''} emitida em ${e.consulta.dataEmissao}, válida por ${e.consulta.validadeDias} dias.`);
  if (!e.ambiental) alertas.push('Consulta Ambiental não enviada: a consulta de viabilidade só é válida acompanhada dela. Restrições ambientais foram estimadas pelo Geoportal.');
  if (!e.matricula) alertas.push('Matrícula não enviada: titularidade, área registrada e ônus não foram conferidos.');

  // ---- Áreas e divergências --------------------------------------------------------------
  const areaMat = matriculaOutroImovel ? undefined : e.matricula?.area;
  const areaCad = e.consulta?.areaCadastro, areaPol = e.geoportal?.areaPoligono;
  const divergencias: string[] = [];
  const cand = [areaMat, areaCad].filter((x): x is number => !!x && x > 0);
  let areaRef = cand.length ? Math.min(...cand) : (areaPol || 0);
  if (areaPol && areaRef && areaPol < areaRef * 0.95) areaRef = areaPol; // polígono do Geoportal bem menor: usa o conservador
  if (p.areaTerrenoManual && p.areaTerrenoManual > 0) areaRef = p.areaTerrenoManual;
  const comp = (a?: number, b?: number, na = '', nb = '') => {
    if (a && b && Math.abs(a - b) / Math.max(a, b) > 0.03) divergencias.push(`${na} (${a.toFixed(2)} m²) difere de ${nb} (${b.toFixed(2)} m²) em ${((Math.abs(a - b) / Math.max(a, b)) * 100).toFixed(1)}%.`);
  };
  comp(areaMat, areaCad, 'Área da matrícula', 'área do cadastro municipal');
  comp(areaCad, areaPol, 'Área do cadastro', 'área do polígono no Geoportal');
  if (divergencias.length) divergencias.push(p.areaTerrenoManual ? `Área definida manualmente pelo profissional: ${p.areaTerrenoManual.toFixed(2)} m².` : 'O estudo usa a menor das áreas (conservador). Divergências devem ser retificadas no Cadastro/Registro antes da aprovação do projeto.');

  // Restrições ambientais proibitivas reduzem a área útil.
  let areaRestrita = 0;
  if (!ambientalOutroImovel && e.ambiental?.areaComRestricao && e.ambiental.areaImovel) {
    areaRestrita = e.ambiental.areaComRestricao * (areaRef / e.ambiental.areaImovel);
  } else {
    const proib = (e.geoportal?.restricoes || []).filter((r) => r.tipo === 'proibitiva');
    const bruto = e.geoportal?.areaRestritaTotal ?? proib.reduce((m, r) => Math.max(m, r.areaAfetada || 0), 0);
    const aPol = e.geoportal?.areaPoligono || areaRef;
    areaRestrita = Math.min(areaRef, bruto * (areaRef / aPol));
  }
  const areaUtil = Math.max(0, areaRef - areaRestrita);

  // ---- Lote no plano local ----------------------------------------------------------------
  let lote: Ponto[];
  let entorno: ResultadoEstudo['entorno'];
  let frente = 0;
  let origem: LonLat | undefined;
  if (e.geoportal?.poligono && e.geoportal.poligono.length >= 4) {
    const proj = projetarLocal(e.geoportal.poligono);
    origem = proj.origem;
    lote = simplificar(proj.pontos);
    if (e.geoportal.frentePonto) frente = arestaMaisProxima(lote, projetarPonto(proj.origem, e.geoportal.frentePonto));
    else if (e.geoportal.frenteIndice !== undefined && e.geoportal.frenteIndice < lote.length) frente = e.geoportal.frenteIndice;
    // ajusta o polígono para a área de referência (cadastro/matrícula)
    const a = areaAbs(lote);
    if (a > 0 && Math.abs(a - areaRef) / areaRef > 0.01) {
      const k = Math.sqrt(areaRef / a);
      lote = lote.map((q) => ({ x: q.x * k, y: q.y * k }));
    }
    const ent = e.geoportal.entorno;
    if (ent) {
      const pj = (anel: LonLat[]) => anel.map((p) => projetarPonto(proj.origem, p));
      entorno = {
        lotes: ent.lotes.map(pj),
        edificacoes: ent.edificacoes.map((x) => ({ poligono: pj(x.anel), altura: Math.max(1, x.pavimentos || 2) * 3 })),
      };
    }
  } else {
    const frenteMat = e.matricula?.medidas?.find((m) => /frente/i.test(m.lado))?.medida;
    lote = loteRetangular(areaRef || 360, frenteMat);
    frente = 0;
  }
  if (e.geoportal?.frenteIndice === undefined && !e.geoportal?.frentePonto && e.geoportal?.poligono) {
    // sem indicação de frente: assume a aresta mais ao sul (heurística), o profissional pode corrigir
    frente = arestaMaisProxima(lote, { x: 0, y: -1e6 });
  }
  let frentes = arestasFrente(lote, frente);
  // lote de esquina: outras vias que encostam no lote também são frente (recuo frontal nas duas)
  const geoProj = e.geoportal?.poligono && e.geoportal.poligono.length >= 4 ? projetarLocal(e.geoportal.poligono) : null;
  for (const fp of e.geoportal?.frentesPontos || []) {
    if (!geoProj) break;
    const i = arestaMaisProxima(lote, projetarPonto(geoProj.origem, fp));
    if (!frentes.includes(i)) frentes = [...frentes, ...arestasFrente(lote, i).filter((x) => !frentes.includes(x))];
  }
  // sem a segunda via no Geoportal, a matrícula pode dizer que é esquina (lado que confronta com rua/servidão)
  const ladoVia = (e.matricula?.medidas || []).find((m) => !/frente|fundo/i.test(m.lado) && /servid|rua\b|estrada|avenida|rodovia|travessa|logradouro|via p[uú]blica/i.test(m.confrontacao || ''));
  if (!matriculaOutroImovel && frentes.length === arestasFrente(lote, frente).length && ladoVia && lote.length >= 4) {
    const n = lote.length, viz = [(Math.min(...frentes) - 1 + n) % n, (Math.max(...frentes) + 1) % n].filter((i) => !frentes.includes(i));
    const comp = (i: number) => Math.hypot(lote[(i + 1) % n].x - lote[i].x, lote[(i + 1) % n].y - lote[i].y);
    const alvo = viz.sort((a, b) => Math.abs(comp(a) - ladoVia.medida) - Math.abs(comp(b) - ladoVia.medida))[0];
    if (alvo !== undefined) frentes = [...frentes, alvo];
  }
  const dims = dimensoesLote(lote, frente, arestasFrente(lote, frente));

  const via = e.consulta?.via || e.geoportal?.via;
  let recuoFrontal = 4;
  if (via?.afastamentoEdificacaoEixo && via?.alinhamentoMuroEixo) recuoFrontal = Math.max(4, via.afastamentoEdificacaoEixo - via.alinhamentoMuroEixo);

  const bairro = (e.geoportal?.bairro || e.consulta?.distrito || '').toUpperCase();
  const subsoloCondicionado = !!e.consulta?.subsoloCondicionado || LOCAIS_SUBSOLO_CONDICIONADO.some((b) => bairro.includes(b));

  const ctx: Contexto = {
    e, p, zona, lote, frente, frentes, areaRef, areaUtil, recuoFrontal,
    pgUrbRes: e.consulta?.pgvResidencial ?? e.geoportal?.pgUrbResidencial ?? 0,
    pgUrbNaoRes: e.consulta?.pgvNaoResidencial ?? e.geoportal?.pgUrbNaoResidencial ?? 0,
    subsoloCondicionado,
  };

  // ---- Incentivos ------------------------------------------------------------------------
  const [adFora, adADI1, adADI2] = pavimentosAdicionaisMaximos(zona.nome, zona.pavimentos);
  const capIncentivo = inc.adiII ? adADI2 : inc.adiI ? adADI1 : adFora;
  const usoMistoElegivel = ZONAS_USO_MISTO.includes(fam);
  // ADI-I/II: até o teto do Anexo Único; o uso misto soma +1 pavimento fora desse teto.
  // Conferido com projeto aprovado (Estr. Dom João Becker 1290, ARM-3.5 em ADI-I de via arterial): 3 + 3 (ADI-I) + 1 (uso misto) = 7 pavimentos.
  const pavADI = inc.adiI || inc.adiII ? capIncentivo : 0;
  const pavUsoMisto = usoMistoElegivel ? 1 : 0;
  let pavIncentivo = inc.adiI || inc.adiII ? pavADI + pavUsoMisto : Math.min(capIncentivo, pavUsoMisto);
  if (p.pavimentosManual && p.pavimentosManual > zona.pavimentos) pavIncentivo = p.pavimentosManual - zona.pavimentos; // palpite do profissional
  const pavMaxIncentivado = zona.pavimentos + pavIncentivo;

  const incentivosAplicaveis: ResultadoEstudo['incentivosAplicaveis'] = [
    { nome: 'Outorga Onerosa do Direito de Construir (OODC)', artigo: 'LC 482/2014 Art. 70-A; LC 755/2023', aplica: zona.caOODC > 0,
      efeito: `CA de ${zona.caBasico} para ${r2(zona.caBasico + zona.caOODC)} e TO × 1,3 em edificações de 3+ pavimentos (não cumulativo com o acréscimo de TO do uso misto).`,
      observacao: `Contrapartida pela fórmula CP = PGUrb × FM × IE. PGUrb residencial R$ ${ctx.pgUrbRes.toFixed(2)}/m², não residencial R$ ${ctx.pgUrbNaoRes.toFixed(2)}/m².` },
    { nome: 'Área de Desenvolvimento Incentivado I (ADI-I)', artigo: 'Art. 295-O §1º; Decreto 25.644/2023', aplica: inc.adiI,
      efeito: '+2 pavimentos, TO × 1,3, +3,60 m de altura por pavimento adicional e CA equivalente.',
      observacao: inc.adiI ? `Lote em faixa de ADI-I${inc.adiIdescricao ? ` (${inc.adiIdescricao})` : ''}. Exige imóvel registrado e uso misto/fachada ativa conforme decreto.` : 'Lote fora de ADI-I.' },
    { nome: 'Área de Desenvolvimento Incentivado II (ADI-II)', artigo: 'Art. 295-O §3º; Anexo H02', aplica: inc.adiII, efeito: 'Acréscimos maiores de pavimentos conforme Anexo Único.' },
    { nome: 'Incentivo ao Uso Misto', artigo: 'Art. 295-D; Art. 70-A §1º', aplica: usoMistoElegivel,
      efeito: '+1 pavimento e TO × 1,3; uso não residencial limitado aos 2 primeiros pavimentos (multifamiliar). Exige fachada ativa, percentual de uso diverso e fruição pública.' },
    { nome: 'Fruição Pública', artigo: 'Art. 295-S; LC 782/2025', aplica: inc.fruicaoPublica || usoMistoElegivel,
      efeito: 'Índice equivalente à área de fruição, conversível em créditos de outorga ou TDC; não conta no limite de pavimentos do Anexo Único.',
      observacao: 'O decreto anterior de fruição pública (27.952/2025) foi suspenso pelo TJSC e revogado em set/2026; a matéria é tratada em lei e há ação do MPSC em curso. Usar com cautela jurídica.' },
    { nome: 'Sustentabilidade nas Construções', artigo: 'Art. 295-A e 295-B; Decretos 25.649 e 25.650/2023', aplica: true, efeito: 'Até +10% de TO conforme pontuação (INI-R nível A, LEED, AQUA, Selo Azul).' },
    { nome: 'Arte Pública', artigo: 'Art. 295-E', aplica: true, efeito: '+2% de TO e acréscimo equivalente de CA.' },
    { nome: 'Desenvolvimento Econômico', artigo: 'Art. 295-P', aplica: inc.desenvolvimentoEconomico || inc.adiI || inc.adiII, efeito: 'Pavimentos adicionais para atividades estratégicas com geração de empregos; não conta no limite do Anexo Único.' },
    { nome: 'Habitação de Baixa Renda / AEIS', artigo: 'Arts. 295-J e 295-K', aplica: inc.hbr || inc.aeis, efeito: 'TO × 1,5 e até +3 pavimentos para HBR; descontos de outorga.' },
    { nome: 'Transferência do Direito de Construir (TDC)', artigo: 'Anexo F01 col. A2/G4/G5', aplica: zona.caTDC > 0 || zona.caSubsolo > 0, efeito: `CA adicional de subsolo ${zona.caSubsolo} e TDC ${zona.caTDC} mediante aquisição de potencial.` },
  ];

  // ---- Cenários ----------------------------------------------------------------------------
  const precoCasa = p.precoM2CasaManual ?? (e.opcoes?.incluirAnuncios !== false ? e.mercado?.medianaM2Casa : undefined) ?? p.precoM2Venda * 0.9;
  const cen: Cenario[] = [];
  const aMulti = adequacaoUso(zona.nome, 'multifamiliar');
  const aUni = adequacaoUso(zona.nome, 'unifamiliar');
  const aCom = adequacaoUso(zona.nome, 'comercial');
  const aGal = adequacaoUso(zona.nome, 'galpao');
  const aPar = adequacaoUso(zona.nome, 'parcelamento');
  const obsSubsolo = subsoloCondicionado ? ['Subsolo condicionado a estudo aprovado pela Floram (IN-FLORAM 04/2022) nesta localidade.'] : [];

  // 1) Casa unifamiliar
  {
    const pavs: Pavimento[] = [{ uso: 'casa', altura: 3 }, { uso: 'casa', altura: 3 }];
    const vol = montarNiveis(ctx, pavs.slice(0, Math.min(2, zona.pavimentos)), { npAntesIncentivo: 2, multTO: 1, embasamento80: false, limiteComputavel: Math.min(areaRef * zona.caBasico, 450), maxPiso: 225 });
    const areaConstr = vol.niveis.reduce((s, n) => s + n.areaPiso, 0);
    const priv = areaConstr * 0.9;
    const fin = financeiro(ctx, { areaResPriv: priv, areaComPriv: 0, areaGalpao: 0, areaLotes: 0, areaConstruida: areaConstr, areaGaragem: 0, outorga: 0, unidades: 1, precoResM2: precoCasa });
    cen.push({ id: 'casa', nome: 'Residência unifamiliar', tipologia: 'casa', adequacao: aUni, incentivos: [], pavimentos: vol.niveis.length, alturaTotal: vol.altura,
      afastamentoFrontal: recuoFrontal, afastamentoLateralMax: vol.afastMax, areaComputavel: r2(vol.computavel), areaConstruidaTotal: r2(areaConstr), areaPrivativa: r2(priv),
      caUtilizado: r2(vol.computavel / areaRef), taxaOcupacaoTerreo: r2((vol.niveis[0]?.areaPiso ?? 0) / areaUtil), unidades: 1, descricaoUnidades: `1 casa de ~${Math.round(areaConstr)} m²`,
      vagas: 2, niveis: vol.niveis, outorga: calcularOutorga(vol.computavel, areaRef, zona.caBasico, ctx.pgUrbRes, p.ieOutorga, false), financeiro: fin,
      observacoes: ['Casa limitada a ~450 m² construídos por padrão de mercado; o índice permite mais.'] });
  }

  // 2) Casas em condomínio (multifamiliar horizontal)
  {
    const areaCasa = 120;
    const porGeometria = Math.floor(dims.testada / 6) * Math.max(1, Math.floor((dims.profundidade - recuoFrontal - 6) / 14));
    const porCA = Math.floor((areaRef * zona.caBasico) / areaCasa);
    const porTO = Math.floor((areaUtil * zona.taxaOcupacao) / (areaCasa / 2));
    const n = Math.max(0, Math.min(porGeometria, porCA, porTO));
    if (n >= 2) {
      const areaConstr = n * areaCasa;
      const vol = montarNiveis(ctx, [{ uso: 'casa', altura: 3 }, { uso: 'casa', altura: 3 }], { npAntesIncentivo: 2, multTO: 1, embasamento80: false, limiteComputavel: areaConstr, maxPiso: areaConstr / 2 });
      const fin = financeiro(ctx, { areaResPriv: areaConstr * 0.92, areaComPriv: 0, areaGalpao: 0, areaLotes: 0, areaConstruida: areaConstr, areaGaragem: 0, outorga: 0, unidades: n, precoResM2: precoCasa });
      cen.push({ id: 'casas', nome: `Condomínio de ${n} casas/sobrados geminados`, tipologia: 'casas_condominio', adequacao: aMulti, incentivos: [], pavimentos: 2, alturaTotal: 6,
        afastamentoFrontal: recuoFrontal, afastamentoLateralMax: 1.5, areaComputavel: areaConstr, areaConstruidaTotal: areaConstr, areaPrivativa: r2(areaConstr * 0.92),
        caUtilizado: r2(areaConstr / areaRef), taxaOcupacaoTerreo: r2(areaConstr / 2 / areaUtil), unidades: n, descricaoUnidades: `${n} sobrados de ~${areaCasa} m²`,
        vagas: n * 2, niveis: vol.niveis, outorga: calcularOutorga(areaConstr, areaRef, zona.caBasico, ctx.pgUrbRes, p.ieOutorga, false), financeiro: fin,
        observacoes: ['Volumetria do sobrado representada como bloco único; implantação real em fita/geminada definida em projeto.', 'Verificar densidade líquida de referência do Anexo F01.'] });
    }
  }

  // 3) Multifamiliar sem outorga (CA básico)
  if (zona.pavimentos >= 2 && aMulti !== 'inadequado') {
    cen.push(cenarioVertical(ctx, { id: 'multi_basico', nome: `Multifamiliar ${zona.pavimentos} pav. – sem outorga (CA básico)`, tipologia: 'multifamiliar', adequacao: aMulti,
      pavimentos: zona.pavimentos, usaOODC: false, incentivos: [], pavIncentivo: 0, terreoComercial: false, multTO: 1, obs: [...obsSubsolo] }));
  }
  // 4) Multifamiliar com OODC
  if (zona.caOODC > 0 && aMulti !== 'inadequado') {
    cen.push(cenarioVertical(ctx, { id: 'multi_oodc', nome: `Multifamiliar ${zona.pavimentos} pav. – com outorga onerosa`, tipologia: 'multifamiliar', adequacao: aMulti,
      pavimentos: zona.pavimentos, usaOODC: true, incentivos: ['OODC'], pavIncentivo: 0, terreoComercial: false, multTO: zona.pavimentos >= 3 ? 1.3 : 1, obs: [...obsSubsolo] }));
  }
  // 5) Uso misto com incentivos (ADI + uso misto)
  if (pavIncentivo > 0 && aMulti !== 'inadequado' && aCom !== 'inadequado') {
    const nomes = [inc.adiI ? `ADI-I (+${pavADI} pav.)` : '', inc.adiII ? `ADI-II (+${pavADI} pav.)` : '', usoMistoElegivel ? 'Uso misto (+1 pav.)' : '', 'OODC'].filter(Boolean);
    cen.push(cenarioVertical(ctx, { id: 'misto_incentivos', nome: `Uso misto ${pavMaxIncentivado} pav. – com incentivos`, tipologia: 'uso_misto', adequacao: aCom === 'adequado' ? aMulti : 'condicionado',
      pavimentos: pavMaxIncentivado, usaOODC: true, incentivos: nomes, pavIncentivo, terreoComercial: true, multTO: 1.3,
      obs: [...obsSubsolo, `Anexo Único (Dec. 25.643/2023) para ${zona.nome}: +${capIncentivo} pavimento(s) de ADI; o uso misto soma +1. Térreo comercial + piso intermediário (garagem e mezanino das lojas, até 75% do térreo, não conta como pavimento).`, 'Exige fachada ativa no térreo e área de fruição pública (Portaria 01/2021).'] }));
  }
  // 6) Comercial / salas
  if (aCom !== 'inadequado' && zona.pavimentos >= 2) {
    cen.push(cenarioVertical(ctx, { id: 'comercial', nome: `Comercial/serviços ${zona.pavimentos} pav. (lojas e salas)`, tipologia: 'comercial', adequacao: aCom,
      pavimentos: zona.pavimentos, usaOODC: zona.caOODC > 0, incentivos: zona.caOODC > 0 ? ['OODC'] : [], pavIncentivo: 0, terreoComercial: true, todoComercial: true,
      multTO: zona.pavimentos >= 3 && zona.caOODC > 0 ? 1.3 : 1, obs: ['Vagas comerciais pelo Anexo E01 conforme atividade; verificar enquadramento como Polo Gerador de Tráfego (Anexo E02).'] }));
  }
  // 7) Galpão
  if (aGal !== 'inadequado') {
    const vol = montarNiveis(ctx, [{ uso: 'galpao', altura: Math.min(9, zona.alturaFachada) }], { npAntesIncentivo: 1, multTO: 1, embasamento80: false, limiteComputavel: areaRef * zona.caBasico });
    const a = vol.niveis[0]?.areaPiso ?? 0;
    const fin = financeiro(ctx, { areaResPriv: 0, areaComPriv: 0, areaGalpao: a, areaLotes: 0, areaConstruida: a, areaGaragem: 0, outorga: 0, unidades: 1 });
    cen.push({ id: 'galpao', nome: 'Galpão / depósito', tipologia: 'galpao', adequacao: aGal, incentivos: [], pavimentos: 1, alturaTotal: vol.altura,
      afastamentoFrontal: recuoFrontal, afastamentoLateralMax: vol.afastMax, areaComputavel: r2(a), areaConstruidaTotal: r2(a), areaPrivativa: r2(a), caUtilizado: r2(a / areaRef),
      taxaOcupacaoTerreo: r2(a / areaUtil), unidades: 1, descricaoUnidades: `Galpão de ~${Math.round(a)} m² com pé-direito de ${vol.altura.toFixed(1)} m`,
      vagas: Math.floor((areaUtil - a) * 0.5 / p.areaPorVaga), niveis: vol.niveis, outorga: calcularOutorga(a, areaRef, zona.caBasico, ctx.pgUrbNaoRes, p.ieOutorga, false), financeiro: fin,
      observacoes: [aGal === 'condicionado' ? 'Uso de depósito/galpão condicionado ao porte e à atividade (Anexo F02); confirmar na consulta com o uso específico.' : 'Uso adequado ao zoneamento.'] });
  }
  // 8) Parcelamento
  if (zona.areaMinimaLote && zona.testadaMinima && aPar !== 'inadequado') {
    const porArea = Math.floor(areaUtil / zona.areaMinimaLote);
    const porTestada = Math.floor(dims.testada / zona.testadaMinima);
    const lotesDesm = Math.min(porArea, porTestada);
    const lotesCond = Math.floor((areaUtil * 0.65) / zona.areaMinimaLote);
    const tipo: Cenario['tipologia'] = areaUtil >= 10000 ? 'loteamento' : 'desmembramento';
    const lotes = tipo === 'loteamento' ? lotesCond : lotesDesm;
    const viavel = lotes >= 2;
    const areaLotes = viavel ? (tipo === 'loteamento' ? lotes * zona.areaMinimaLote : areaUtil) : 0;
    const fin = financeiro(ctx, { areaResPriv: 0, areaComPriv: 0, areaGalpao: 0, areaLotes, areaConstruida: 0, areaGaragem: 0, outorga: 0, unidades: lotes });
    cen.push({ id: 'parcelamento', nome: tipo === 'loteamento' ? `Loteamento / condomínio de lotes (${lotes} lotes)` : (viavel ? `Desmembramento em ${lotes} lotes` : 'Desmembramento – não atende mínimos'),
      tipologia: tipo, adequacao: viavel ? aPar : 'inadequado', incentivos: [], pavimentos: 0, alturaTotal: 0, afastamentoFrontal: 0, afastamentoLateralMax: 0,
      areaComputavel: 0, areaConstruidaTotal: 0, areaPrivativa: r2(areaLotes), caUtilizado: 0, taxaOcupacaoTerreo: 0, unidades: lotes, lotes,
      descricaoUnidades: viavel ? `${lotes} lotes de ~${Math.round(areaLotes / lotes)} m²` : `Mínimos: lote ${zona.areaMinimaLote} m² e testada ${zona.testadaMinima} m (testada atual ~${dims.testada.toFixed(1)} m)`,
      vagas: 0, niveis: [], outorga: calcularOutorga(0, areaRef, zona.caBasico, ctx.pgUrbRes, p.ieOutorga, false), financeiro: fin,
      observacoes: viavel ? ['Loteamento exige doação de áreas públicas (≈35%) e infraestrutura; condomínio de lotes limitado à área máxima do Anexo F01.'] : [`Com ${areaUtil.toFixed(0)} m² e testada de ${dims.testada.toFixed(1)} m não é possível gerar 2 lotes com ${zona.areaMinimaLote} m² e ${zona.testadaMinima} m de testada.`] });
  }

  // Tipos de obra escolhidos por quem faz o estudo (ausente/vazio = todos)
  const escolhidos = e.opcoes?.cenarios?.length ? new Set(e.opcoes.cenarios) : null;
  const naoGerados = escolhidos ? [...escolhidos].filter((id) => !cen.some((c) => c.id === id)) : [];
  if (escolhidos && cen.some((c) => escolhidos.has(c.id))) for (let i = cen.length - 1; i >= 0; i--) { if (!escolhidos.has(cen[i].id)) cen.splice(i, 1); }
  else if (escolhidos) alertas.push('Nenhum dos tipos de obra escolhidos se aplica a este terreno; o estudo mostra todas as alternativas.');
  if (naoGerados.length) alertas.push(`Tipos de obra escolhidos que não se aplicam a este terreno: ${naoGerados.map((id) => TIPOS_CENARIO.find((t) => t.id === id)?.nome || id).join(', ')}.`);

  // Com estudo de valores: maior lucro. Sem valores: maior aproveitamento (área privativa) entre os usos adequados.
  const comValores = e.opcoes?.incluirValores !== false;
  const elegiveis = cen.filter((c) => c.adequacao !== 'inadequado' && c.financeiro.vgv > 0);
  const porAproveitamento = cen.filter((c) => c.adequacao === 'adequado' && c.areaPrivativa > 0 && c.pavimentos > 0)
    .sort((a, b) => b.areaPrivativa - a.areaPrivativa);
  const recomendado = (comValores ? elegiveis.sort((a, b) => b.financeiro.lucro - a.financeiro.lucro)[0] : porAproveitamento[0] || elegiveis[0])?.id || cen[0]?.id;
  // ordem de exibição estável
  const ordem = ['casa', 'casas', 'multi_basico', 'multi_oodc', 'misto_incentivos', 'comercial', 'galpao', 'parcelamento'];
  cen.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));

  return {
    areaReferencia: r2(areaRef), areaUtil: r2(areaUtil), divergenciasArea: divergencias, alertasDocumentos: alertas, zonaPrincipal: zona,
    incentivosAplicaveis, pavimentosMaximosIncentivados: pavMaxIncentivado, cenarios: cen, recomendado, versaoRegras: VERSAO_REGRAS, criterioRecomendacao: comValores ? 'lucro' : 'aproveitamento',
    lote: { poligono: lote, frenteIndice: frente, frentes, testada: r2(dims.testada), profundidade: r2(dims.profundidade), origem }, entorno,
  };
}
