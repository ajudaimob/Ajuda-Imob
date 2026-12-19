// Núcleo do mapa de lotes (usado pela função serverless /api/viabilidade/mapa).
// Lê o cadastro territorial do Geoportal de Florianópolis para desenhar os lotes clicáveis, buscar por
// inscrição ou endereço e mostrar o zoneamento do ponto clicado.
import * as turf from '@turf/turf';

const GEO = (typeof process !== 'undefined' && process.env?.GEOPORTAL_URL) || 'https://geofloripa.pmf.sc.gov.br/geoserver2';
const CAMADA_LOTES = 'Geoportal:gvw_territoriais_visualizacao_geo';

export interface LoteMapa {
  inscricao: string;
  endereco: string;
  bairro?: string;
  area: number;
  /** anéis [lon, lat] (só o contorno externo de cada parte) */
  aneis: [number, number][][];
}

async function getJSON(url: string, ms = 20000) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'AjudaImob-Viabilidade/1.0' } });
    return JSON.parse(await r.text());
  } finally { clearTimeout(to); }
}

const arred = (c: number[]): [number, number] => [Math.round(c[0] * 1e7) / 1e7, Math.round(c[1] * 1e7) / 1e7];

function paraLote(f: any): LoteMapa | null {
  const g = f?.geometry;
  if (!g || !/Polygon/.test(g.type)) return null;
  const partes: number[][][][] = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  const p = f.properties || {};
  const bruto = String(p.numero_porta || '').trim();
  const num = /^S\s*\/?\s*N?$/i.test(bruto) ? '' : bruto.split('/')[0].trim();
  return {
    inscricao: String(p.inscricao_territorial || '').trim(),
    endereco: [p.nome_logradouro, num || 'S/N'].filter(Boolean).join(', '),
    bairro: p.bairro || undefined,
    area: Math.round(turf.area(f) * 100) / 100,
    aneis: partes.map((pt) => pt[0].map(arred)),
  };
}

/** Lote sob o ponto clicado no mapa. */
export async function loteNoPonto(lon: number, lat: number): Promise<LoteMapa | null> {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) throw new Error('Ponto inválido.');
  const d = 0.00025;
  const u = `${GEO}/wfs?service=WFS&version=1.1.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&maxFeatures=40&typeName=${CAMADA_LOTES}&bbox=${[lon - d, lat - d, lon + d, lat + d].join(',')},EPSG:4326`;
  const j = await getJSON(u);
  const pt = turf.point([lon, lat]);
  const f = (j.features || []).find((x: any) => x.geometry && /Polygon/.test(x.geometry.type) && turf.booleanPointInPolygon(pt, x));
  return f ? paraLote(f) : null;
}

/** Busca por inscrição (24.42.044.0178) ou por endereço ("Rua Luiz Elias Daux 1421"). */
export async function buscarLotes(texto: string): Promise<LoteMapa[]> {
  const t = texto.trim().toUpperCase().replace(/'/g, '');
  if (t.length < 4) return [];
  let cql: string;
  const dig = t.replace(/\D/g, '');
  if (/^[\d.\s-]+$/.test(t) && dig.length >= 6) {
    const partes = [dig.slice(0, 2), dig.slice(2, 4), dig.slice(4, 7), dig.slice(7, 11)].filter(Boolean);
    cql = `inscricao_territorial LIKE '${partes.join('.')}%'`;
  } else {
    const m = t.match(/^(.*?)[,\s]+(\d+)\s*$/);
    const rua = (m ? m[1] : t).replace(/^(RUA|R\.|AV\.|AVENIDA|SERVIDAO|SERVIDÃO|RODOVIA|ROD\.|ESTRADA|TRAVESSA)\s+/, '').trim();
    cql = `nome_logradouro ILIKE '%${rua.replace(/\s+/g, '%')}%'` + (m ? ` AND numero_porta LIKE '${m[2]}%'` : '');
  }
  const u = `${GEO}/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&count=12&typeNames=${CAMADA_LOTES}&CQL_FILTER=${encodeURIComponent(cql)}`;
  const j = await getJSON(u);
  return ((j.features || []).map(paraLote).filter(Boolean) as LoteMapa[]);
}

/** Zoneamento no ponto (nome, gabarito e taxa) para o painel do mapa. */
export async function zonaNoPonto(lon: number, lat: number) {
  const d = 0.0004;
  const u = `${GEO}/wms?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=Geoportal:gvw_zonas&query_layers=Geoportal:gvw_zonas&styles=&srs=EPSG:4326&bbox=${[lon - d, lat - d, lon + d, lat + d].join(',')}&width=101&height=101&x=50&y=50&info_format=application/json&feature_count=1`;
  const j = await getJSON(u);
  const p = j.features?.[0]?.properties;
  if (!p) return null;
  return { nome: p.nome as string, descricao: p.descricao as string | undefined, pavimentos: p.pavimentos_padrao, taxaOcupacao: p.taxa_ocupacao, caBasico: p.aproveitamento_basico, caMaximo: p.aproveitamento_total };
}
