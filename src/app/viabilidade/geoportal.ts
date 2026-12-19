// Núcleo da consulta ao Geoportal (usado pela função serverless). Localiza o lote no Geoportal de Florianópolis (GeoServer do GeoFloripa) pela inscrição imobiliária
// e cruza o polígono com zoneamento, sistema viário, ADI, incentivos, restrições ambientais, PGUrb e bairro.
import * as turf from '@turf/turf';
import type { DadosGeoportal, IncentivosMapa, ParametrosZona, RestricaoAmbiental } from './tipos.js';

const GEO = (typeof process !== 'undefined' && process.env?.GEOPORTAL_URL) || 'https://geofloripa.pmf.sc.gov.br/geoserver2';

type Feat = GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon | GeoJSON.LineString | GeoJSON.MultiLineString | GeoJSON.Point, Record<string, any>>;

async function getJSON(url: string, ms = 20000) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'AjudaImob-Viabilidade/1.0' } });
    const t = await r.text();
    return JSON.parse(t);
  } finally { clearTimeout(to); }
}

/** Garante coordenadas [lon, lat] (alguns endpoints devolvem lat/lon). */
function normalizarEixos<T extends Feat>(f: T): T {
  let primeiro: number[] | undefined;
  turf.coordEach(f as any, (c) => { if (!primeiro) primeiro = c; });
  if (primeiro && primeiro[0] > -40 && primeiro[1] < -40) turf.coordEach(f as any, (c) => { const x = c[0]; c[0] = c[1]; c[1] = x; });
  return f;
}

async function wfsPorFiltro(camada: string, cql: string): Promise<Feat[]> {
  const u = `${GEO}/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&count=5&typeNames=${camada}&CQL_FILTER=${encodeURIComponent(cql)}`;
  const j = await getJSON(u);
  return (j.features || []).map(normalizarEixos);
}

async function wfsPorBBox(camada: string, bbox: number[], max = 50): Promise<Feat[]> {
  const u = `${GEO}/wfs?service=WFS&version=1.1.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&maxFeatures=${max}&typeName=${camada}&bbox=${bbox.join(',')},EPSG:4326`;
  try { const j = await getJSON(u, 14000); return (j.features || []).map(normalizarEixos); } catch { return []; }
}

async function infoPonto(camada: string, lon: number, lat: number, buffer = 10): Promise<Record<string, any>[]> {
  const d = 0.0004;
  const u = `${GEO}/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=${camada}&query_layers=${camada}&styles=&srs=EPSG:4326&bbox=${[lon - d, lat - d, lon + d, lat + d].join(',')}&width=101&height=101&x=50&y=50&info_format=application/json&feature_count=3&buffer=${buffer}`;
  try { const j = await getJSON(u, 12000); return (j.features || []).map((f: any) => f.properties); } catch { return []; }
}

function areaIntersecao(lote: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>, f: Feat): number {
  if (!f.geometry || !/Polygon/.test(f.geometry.type)) return 0;
  try {
    const i = turf.intersect(turf.featureCollection([lote as any, f as any]));
    return i ? turf.area(i) : 0;
  } catch { return 0; }
}

const n = (v: any, def = 0) => { if (v === null || v === undefined || v === '') return def; const x = parseFloat(String(v).replace('%', '').replace(',', '.')); return Number.isFinite(x) ? x : def; };
const frac = (v: any, def = 0) => { const s = String(v ?? ''); const x = n(s, def); return s.includes('%') || x > 1 ? x / 100 : x; };

function zonaDeProps(p: Record<string, any>, percentual: number): ParametrosZona {
  return {
    nome: p.nome, descricao: p.descricao || '', macroarea: p.macroarea, percentualLote: Math.round(percentual * 10) / 10,
    pavimentos: n(p.pavimentos_padrao), pavimentosTDC: n(p.pavimentos_tdc), taxaOcupacao: frac(p.taxa_ocupacao), taxaImpermeabilizacao: frac(p.taxa_impermeabilizacao),
    alturaFachada: n(p.altura_fachada), alturaCumeeira: n(p.altura_cumeeira), caMinimo: n(p.aproveitamento_minimo), caBasico: n(p.aproveitamento_basico, 1),
    caOODC: n(p.aproveitamento_outorga), caTDC: n(p.aproveitamento_transferencia), caSubsolo: n(p.aproveitamento_subsolos), caMaximo: n(p.aproveitamento_total),
    areaMinimaLote: n(p.area_minima_lote) || undefined, testadaMinima: n(p.testada_minima) || undefined, densidadeLiquida: n(p.densidade_liquida) || undefined,
    areaMaximaCondominio: n(p.area_maxima_condominio) || undefined,
  };
}

const RESTRICOES: { camada: string; nome: string; tipo: RestricaoAmbiental['tipo'] }[] = [
  { camada: 'Geoportal:gvw_app_cursos_dagua_cartografia', nome: "APP de curso d'água", tipo: 'proibitiva' },
  { camada: 'Geoportal:buffer_lagoa_30m', nome: 'APP de 30 m de lagoa', tipo: 'proibitiva' },
  { camada: 'Geoportal:gvw_nascentes_app', nome: 'APP de 50 m de nascente', tipo: 'proibitiva' },
  { camada: 'Geoportal:dunas', nome: 'Dunas', tipo: 'proibitiva' },
  { camada: 'Geoportal:topo_morro_ptec1_ipuf_dicgp_2020', nome: 'APP de topo de morro', tipo: 'proibitiva' },
  { camada: 'Geoportal:ecossistema_manguezal', nome: 'Manguezal', tipo: 'proibitiva' },
  { camada: 'Geoportal:restingas_em_formacao', nome: 'Restinga em formação', tipo: 'proibitiva' },
  { camada: 'Geoportal:banhados', nome: 'Banhados', tipo: 'proibitiva' },
  { camada: 'Geoportal:costoes', nome: 'Costões', tipo: 'proibitiva' },
  { camada: 'Geoportal:gvw_unidades_conservacao', nome: 'Unidade de Conservação', tipo: 'proibitiva' },
  { camada: 'Geoportal:declividade_restritiva', nome: 'Declividade restritiva', tipo: 'condicionante' },
  { camada: 'Geoportal:vegetacao', nome: 'Cobertura vegetal (Mata Atlântica)', tipo: 'condicionante' },
  { camada: 'Geoportal:pmma_areas', nome: 'Plano Municipal da Mata Atlântica', tipo: 'condicionante' },
  { camada: 'Geoportal:ma_inundacao', nome: 'Área inundável', tipo: 'condicionante' },
  { camada: 'Geoportal:areas_risco_pmrr', nome: 'Área de risco (PMRR)', tipo: 'condicionante' },
  { camada: 'Geoportal:spu_terreno_marinha', nome: 'Terreno de marinha (SPU)', tipo: 'condicionante' },
  { camada: 'Geoportal:za_uc', nome: 'Zona de amortecimento de UC', tipo: 'condicionante' },
  { camada: 'Geoportal:iphan_sitios', nome: 'Sítio arqueológico', tipo: 'condicionante' },
  { camada: 'Geoportal:gvw_patrimonios_culturais_entorno', nome: 'Entorno de patrimônio cultural', tipo: 'condicionante' },
  { camada: 'Geoportal:patrimonio_cultural_apc', nome: 'Área de Proteção Cultural', tipo: 'condicionante' },
  { camada: 'Geoportal:aeroporto_zona_protecao_pista1', nome: 'Zona de proteção do aeroporto (pista 1)', tipo: 'informativa' },
  { camada: 'Geoportal:aeroporto_zona_protecao_pista2', nome: 'Zona de proteção do aeroporto (pista 2)', tipo: 'informativa' },
];

const INCENTIVOS: { camada: string; chave: keyof IncentivosMapa }[] = [
  { camada: 'Geoportal:gvw_inctv_adi_i', chave: 'adiI' }, { camada: 'Geoportal:gvw_inctv_adi_ii', chave: 'adiII' },
  { camada: 'Geoportal:gvw_inctv_uso_misto', chave: 'usoMisto' }, { camada: 'Geoportal:gvw_inctv_fruicao_publica', chave: 'fruicaoPublica' },
  { camada: 'Geoportal:gvw_inctv_desenv_economico', chave: 'desenvolvimentoEconomico' }, { camada: 'Geoportal:gvw_inctv_sustentabilidade', chave: 'sustentabilidade' },
  { camada: 'Geoportal:gvw_inctv_arte_publica', chave: 'artePublica' }, { camada: 'Geoportal:gvw_inctv_hbr', chave: 'hbr' },
  { camada: 'Geoportal:gvw_inctv_aeis', chave: 'aeis' }, { camada: 'Geoportal:gvw_instr_oodc', chave: 'oodc' },
];

const formatarInscricao = (bruta: string) => { const dig = bruta.replace(/\D/g, ''); return dig.length < 11 ? null : `${dig.slice(0, 2)}.${dig.slice(2, 4)}.${dig.slice(4, 7)}.${dig.slice(7, 11)}`; };

/**
 * Consulta um lote, ou vários lotes vizinhos tratados como um terreno só (remembramento).
 * Com mais de um lote, o polígono é a união; se os lotes não se tocarem o estudo não roda.
 */
export async function consultarGeoportal(inscricoesBrutas: string | string[], poligonos: Record<string, [number, number][][]> = {}): Promise<DadosGeoportal> {
  const lista = (Array.isArray(inscricoesBrutas) ? inscricoesBrutas : [inscricoesBrutas]).map(formatarInscricao);
  if (!lista.length || lista.some((x) => !x)) return { encontrado: false, avisos: ['Inscrição imobiliária incompleta.'] };
  const inscs = [...new Set(lista as string[])];
  const insc = inscs[0];
  // polígono já escolhido no mapa: não precisa procurar a inscrição no cadastro (a busca por LIKE é lenta)
  const doMapa = (i: string): Feat[] | null => {
    const k = Object.keys(poligonos).find((x) => formatarInscricao(x) === i);
    const aneis = k ? poligonos[k] : null;
    if (!aneis?.length) return null;
    const fechar = (a: [number, number][]) => (a.length && (a[0][0] !== a[a.length - 1][0] || a[0][1] !== a[a.length - 1][1]) ? [...a, a[0]] : a);
    const geometry = aneis.length > 1 ? { type: 'MultiPolygon', coordinates: aneis.map((a) => [fechar(a)]) } : { type: 'Polygon', coordinates: [fechar(aneis[0])] };
    return [{ type: 'Feature', properties: { inscricao_territorial: i }, geometry } as any];
  };
  const achados = await Promise.all(inscs.map((i) => doMapa(i) || wfsPorFiltro('Geoportal:gvw_territoriais_visualizacao_geo', `inscricao_territorial LIKE '${i}%'`)));
  const faltam = inscs.filter((_, k) => !achados[k].length);
  if (faltam.length) return { encontrado: false, inscricao: insc, avisos: [`Inscrição ${faltam.join(', ')} não encontrada no cadastro territorial do Geoportal.`] };
  const lotes = achados.map((a) => a[0]);
  let loteF = lotes[0] as GeoJSON.Feature<GeoJSON.MultiPolygon | GeoJSON.Polygon>;
  if (lotes.length > 1) {
    // pequena tolerância (5 cm) para vértices que não coincidem exatamente na divisa
    const u = turf.union(turf.featureCollection(lotes.map((l) => turf.buffer(turf.feature(l.geometry as any), 0.00005, { units: 'kilometers' })!) as any));
    const partes = u ? (u.geometry.type === 'MultiPolygon' ? u.geometry.coordinates.length : 1) : 0;
    if (!u || partes > 1) return { encontrado: false, inscricao: insc, inscricoes: inscs, avisos: ['Os lotes escolhidos não são vizinhos (não fazem divisa entre si). Para estudar como um terreno só, escolha lotes que se encostam.'] };
    loteF = { ...lotes[0], geometry: u.geometry } as any;
  }
  const lote = turf.feature(loteF.geometry) as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
  const areaLote = lotes.length > 1 ? lotes.reduce((t, l) => t + turf.area(l as any), 0) : turf.area(lote);
  const bbox = turf.bbox(turf.buffer(lote, 0.03, { units: 'kilometers' })!);
  const centro = turf.centroid(lote).geometry.coordinates;
  const anel = (loteF.geometry.type === 'MultiPolygon' ? loteF.geometry.coordinates[0][0] : loteF.geometry.coordinates[0]).map(([lon, lat]) => ({ lon, lat }));
  if (anel.length > 1 && anel[0].lon === anel[anel.length - 1].lon && anel[0].lat === anel[anel.length - 1].lat) anel.pop();
  const avisos: string[] = [];
  if (inscs.length > 1) avisos.push(`Terreno formado por ${inscs.length} lotes (${inscs.join(', ')}), estudado como remembramento: a unificação das matrículas é necessária antes da aprovação do projeto.`);

  const bboxEntorno = turf.bbox(turf.buffer(lote, 0.09, { units: 'kilometers' })!);
  const [zonasF, viasF, adiF, pgv, pgurb, bairro, lotesViz, edifViz, ...resto] = await Promise.all([
    wfsPorBBox('Geoportal:gvw_zonas', bbox),
    wfsPorBBox('Geoportal:gvw_vias', bbox),
    wfsPorBBox('Geoportal:adi', turf.bbox(turf.buffer(lote, 0.3, { units: 'kilometers' })!), 30),
    wfsPorFiltro('Geoportal:lotes_pgv_2023', `inscricao = '${insc}'`).catch(() => [] as Feat[]),
    infoPonto('Geoportal:pgurb_decret_25888_23_geoportal', centro[0], centro[1], 15),
    infoPonto('Geoportal:gvw_bairros', centro[0], centro[1], 2),
    wfsPorBBox('Geoportal:gvw_territoriais_visualizacao_geo', bboxEntorno, 250),
    wfsPorBBox('Geoportal:cad_edificacao', bboxEntorno, 250),
    ...RESTRICOES.map((r) => wfsPorBBox(r.camada, bbox, 100)),
    ...INCENTIVOS.map((i) => wfsPorBBox(i.camada, bbox, 20)),
  ]);
  const restricoesF = resto.slice(0, RESTRICOES.length);
  const incentivosF = resto.slice(RESTRICOES.length);

  // Zoneamento: área de cada zona dentro do lote
  const zonas: ParametrosZona[] = [];
  for (const z of zonasF) {
    const a = areaIntersecao(lote, z);
    if (a > 0.5) zonas.push(zonaDeProps(z.properties, (a / areaLote) * 100));
  }
  zonas.sort((a, b) => (b.percentualLote ?? 0) - (a.percentualLote ?? 0));
  if (zonas.length > 1) avisos.push(`Lote com ${zonas.length} zoneamentos: ${zonas.map((z) => `${z.nome} (${z.percentualLote}%)`).join(', ')}.`);

  // Sistema viário: via mais próxima e ponto de frente
  let via: DadosGeoportal['via'];
  let frentePonto: DadosGeoportal['frentePonto'];
  const frentesPontos: { lon: number; lat: number; via: string }[] = [];
  let melhor = Infinity;
  for (const v of viasF) {
    try {
      const linhaVia = /Polygon/.test(v.geometry.type) ? turf.polygonToLine(v as any) as any : v;
      const contornoVia = linhaVia.type === 'FeatureCollection' ? linhaVia.features : [linhaVia];
      // distância real lote–via: menor distância dos vértices do lote ao contorno da faixa viária
      let d = Infinity;
      turf.coordEach(lote as any, (c) => { for (const l of contornoVia) d = Math.min(d, turf.pointToLineDistance(turf.point(c), l, { units: 'meters' })); });
      const score = turf.booleanIntersects(lote as any, v as any) ? 0 : d;
      // esquina: toda via oficial encostada no lote (até 3 m) também é frente
      if (score <= 3) {
        try {
          const np2 = turf.nearestPointOnLine(contornoVia[0], turf.centroid(lote));
          const nome = String(v.properties?.logradouro || v.properties?.via_trecho || '');
          if (!frentesPontos.some((x) => x.via === nome)) frentesPontos.push({ lon: np2.geometry.coordinates[0], lat: np2.geometry.coordinates[1], via: nome });
        } catch { /* */ }
      }
      if (score < melhor) {
        melhor = score;
        const p = v.properties;
        via = { nome: String(p.logradouro || '').replace(/[()]/g, '').split('/').pop()?.trim() || p.via_trecho, hierarquia: `${p.via || ''} ${p.via_trecho || ''}`.trim(),
          faixaDominio: n(p.faixa_dominio_m), afastamentoEdificacaoEixo: n(p.alinhamento_edif_eixo_via), alinhamentoMuroEixo: n(p.alinhamento_muro_eixo_via), larguraPasseio: n(p.largura_passeio) };
        const np = turf.nearestPointOnLine(linhaVia.type === 'FeatureCollection' ? linhaVia.features[0] : linhaVia, turf.centroid(lote));
        frentePonto = { lon: np.geometry.coordinates[0], lat: np.geometry.coordinates[1] };
      }
    } catch { /* geometria inválida */ }
  }
  if (!via) avisos.push('Nenhuma via do sistema viário do Plano Diretor encontrada junto ao lote: confirmar acesso por via oficial.');

  // ADI-I pela faixa da via (camada "adi") e pelas camadas de incentivo
  const incentivos: IncentivosMapa = { adiI: false, adiII: false, usoMisto: false, fruicaoPublica: false, desenvolvimentoEconomico: false, sustentabilidade: false, artePublica: false, hbr: false, aeis: false, oodc: false };
  for (const a0 of adiF) {
    const buf = a0.properties?.geom_buffer;
    const a = (buf ? normalizarEixos(turf.feature(buf) as Feat) : a0) as Feat;
    if (areaIntersecao(lote, a) > 0.5 || (!buf && turf.booleanIntersects(lote as any, a as any))) { incentivos.adiI = true; incentivos.adiIdescricao = `${a0.properties.label} – ${a0.properties.hierarquia}, ${a0.properties.trecho}`; }
  }
  INCENTIVOS.forEach((inc, i) => { if (incentivosF[i].some((f) => /Polygon/.test(f.geometry?.type) ? areaIntersecao(lote, f) > 0.5 : turf.booleanIntersects(lote as any, f as any))) (incentivos as any)[inc.chave] = true; });

  // Restrições ambientais e condicionantes com área afetada
  const restricoes: RestricaoAmbiental[] = [];
  RESTRICOES.forEach((r, i) => {
    let area = 0; const classes = new Set<string>();
    const feats = restricoesF[i];
    if (!feats.length) return;
    try {
      const uniao = feats.filter((f) => /Polygon/.test(f.geometry?.type)).reduce<any>((acc, f) => {
        const a = areaIntersecao(lote, f);
        if (a > 0.5) { const c = f.properties.classe || f.properties.nm_classe || f.properties.nome || f.properties.tipo; if (c) classes.add(String(c)); }
        if (!acc) return a > 0.5 ? turf.intersect(turf.featureCollection([lote as any, f as any])) : acc;
        if (a <= 0.5) return acc;
        const parte = turf.intersect(turf.featureCollection([lote as any, f as any]));
        return parte ? turf.union(turf.featureCollection([acc, parte])) : acc;
      }, null);
      area = uniao ? turf.area(uniao) : 0;
    } catch { area = 0; }
    const pontoOuLinha = feats.some((f) => !/Polygon/.test(f.geometry?.type) && turf.booleanIntersects(lote as any, f as any));
    if (area > 0.5 || pontoOuLinha) {
      let tipo = r.tipo;
      if (r.camada.includes('declividade') && [...classes].some((c) => /APP|>\s*100/i.test(c))) tipo = 'proibitiva';
      restricoes.push({ camada: r.nome + (classes.size ? ` (${[...classes].slice(0, 3).join(', ')})` : ''), tipo, areaAfetada: Math.round(area * 100) / 100, percentual: area / areaLote, fonte: 'geoportal' });
    }
  });

  // área total com restrição proibitiva (união das camadas, sem contar sobreposições duas vezes)
  let areaRestritaTotal = 0;
  try {
    const partes: any[] = [];
    RESTRICOES.forEach((r, i) => { if (r.tipo !== 'proibitiva') return; for (const f of restricoesF[i]) { if (!/Polygon/.test(f.geometry?.type)) continue; const x = turf.intersect(turf.featureCollection([lote as any, f as any])); if (x) partes.push(x); } });
    if (partes.length) { const u = partes.length > 1 ? turf.union(turf.featureCollection(partes)) : partes[0]; areaRestritaTotal = u ? turf.area(u) : 0; }
  } catch { areaRestritaTotal = Math.max(0, ...restricoes.filter((r) => r.tipo === 'proibitiva').map((r) => r.areaAfetada || 0)); }

  const anelDe = (f: Feat): { lon: number; lat: number }[] => {
    const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const r = (g.type === 'MultiPolygon' ? g.coordinates[0][0] : g.coordinates[0]).map(([lon, lat]) => ({ lon, lat }));
    return r.slice(0, -1);
  };
  const entorno = {
    lotes: lotesViz.filter((f) => /Polygon/.test(f.geometry?.type) && !inscs.some((i) => String(f.properties.inscricao_territorial || '').startsWith(i))).map(anelDe),
    edificacoes: edifViz.filter((f) => /Polygon/.test(f.geometry?.type)).map((f) => ({ anel: anelDe(f), pavimentos: n(f.properties.nu_pv_edif) || undefined })),
  };

  const b = bairro[0];
  return {
    encontrado: true, inscricao: insc, inscricoes: inscs.length > 1 ? inscs : undefined,
    lotesUnidos: inscs.length > 1 ? lotes.map((l, k) => ({ inscricao: inscs[k], area: Math.round(turf.area(l as any) * 100) / 100 })) : undefined, endereco: `${lotes[0].properties.nome_logradouro || ''}, ${String(lotes[0].properties.numero_porta || 'S/N').trim()}`,
    bairro: lotes[0].properties.bairro, plusCode: lotes[0].properties.plus_code, poligono: anel, centroide: { lon: centro[0], lat: centro[1] },
    areaPoligono: Math.round(areaLote * 100) / 100, frentePonto, frentesPontos: frentesPontos.length > 1 ? frentesPontos : undefined, zonas, via, incentivos, restricoes, areaRestritaTotal: Math.round(areaRestritaTotal * 100) / 100, entorno,
    pgUrbResidencial: pgurb[0]?.pgurb_res_05, pgUrbNaoResidencial: pgurb[0]?.pgurb_nao_res_05,
    pgvTerritorialM2: pgv[0] ? n(String(pgv[0].properties.VL_M2_TERR_2023).replace(/[R$\s.]/g, '').replace(',', '.')) : undefined,
    bairroInfo: b ? { nome: b.nome, populacao: b.pop_estimada_2022, domicilios: b.dom_estimados_2022, mediaMoradores: b.media_moradores, densidade: b.densidade_pop_habkm2, regiao: b.regiao_administrativa } : undefined,
    avisos,
  };
}

