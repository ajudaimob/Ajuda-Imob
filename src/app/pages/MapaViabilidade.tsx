// Mapa de lotes no estilo do Geoportal de Florianópolis: o usuário clica nos terrenos (um ou vários vizinhos)
// e segue para o estudo de viabilidade com eles já preenchidos.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { buffer, featureCollection, polygon, multiPolygon, union, booleanPointInPolygon, point } from '@turf/turf';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { ArrowRight, BadgeDollarSign, Layers, Loader2, MapPin, MousePointerClick, Search, Trash2, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import * as svc from '../viabilidade/servico';
import type { LoteMapa } from '../viabilidade/mapaLotes';

const GEO_WMS = 'https://geofloripa.pmf.sc.gov.br/geoserver2/wms';
const MAX_LOTES = 8;
const CENTRO_FLORIPA: L.LatLngTuple = [-27.5954, -48.548];

type Zona = Awaited<ReturnType<typeof svc.zonaNoPonto>>;

const geoLote = (l: LoteMapa) => (l.aneis.length > 1 ? multiPolygon(l.aneis.map((a) => [fechar(a)])) : polygon([fechar(l.aneis[0])]));
function fechar(a: [number, number][]) { const f = a[0], u = a[a.length - 1]; return f[0] === u[0] && f[1] === u[1] ? a : [...a, f]; }

/** true se os lotes formam um terreno contínuo (se encostam uns nos outros). */
function saoVizinhos(lotes: LoteMapa[]) {
  if (lotes.length < 2) return true;
  try {
    const u = union(featureCollection(lotes.map((l) => buffer(geoLote(l), 0.0003, { units: 'kilometers' })!) as any));
    return !!u && u.geometry.type === 'Polygon';
  } catch { return false; }
}

const fmtArea = (m2: number) => `${m2.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²`;

export function MapaViabilidade() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const paraAvaliacao = params.get('para') === 'avaliacao';
  const avaliacaoRef = useRef(paraAvaliacao); avaliacaoRef.current = paraAvaliacao;
  const ultimoClique = useRef<{ lon: number; lat: number } | null>(null);
  const elMapa = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const camadaSel = useRef<L.GeoJSON | null>(null);
  const zonas = useRef<L.TileLayer.WMS | null>(null);
  const [selecionados, setSelecionados] = useState<LoteMapa[]>([]);
  const selRef = useRef<LoteMapa[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [zona, setZona] = useState<Zona>(null);
  const [verZonas, setVerZonas] = useState(false);
  const [satelite, setSatelite] = useState(false);
  const bases = useRef<{ mapa: L.TileLayer; sat: L.TileLayer } | null>(null);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<LoteMapa[] | null>(null);
  const [buscando, setBuscando] = useState(false);

  // cria o mapa uma vez
  useEffect(() => {
    if (!elMapa.current || mapa.current) return;
    const m = L.map(elMapa.current, { zoomControl: false, maxZoom: 21 }).setView(CENTRO_FLORIPA, 12);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(m);
    const base = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 19, attribution: 'Imagens © Esri' });
    bases.current = { mapa: base, sat };
    zonas.current = L.tileLayer.wms(GEO_WMS, { layers: 'Geoportal:gvw_zonas', format: 'image/png', transparent: true, opacity: 0.45, maxZoom: 21, attribution: 'Geoportal PMF' } as any);
    L.tileLayer.wms(GEO_WMS, { layers: 'Geoportal:gvw_territoriais_visualizacao_geo', format: 'image/png', transparent: true, minZoom: 15, maxZoom: 21, attribution: 'Cadastro territorial © Prefeitura de Florianópolis' } as any).addTo(m);
    camadaSel.current = L.geoJSON(undefined, { style: { color: '#6d28d9', weight: 3, fillColor: '#8b5cf6', fillOpacity: 0.35 } }).addTo(m);
    m.on('click', (ev: L.LeafletMouseEvent) => clicar(ev.latlng.lng, ev.latlng.lat));
    mapa.current = m;
    if ((import.meta as any).env?.DEV) (window as any).__mapaViabilidade = m; // usado nos testes automáticos
    return () => { m.remove(); mapa.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // camadas ligáveis
  useEffect(() => { const m = mapa.current, z = zonas.current; if (!m || !z) return; if (verZonas) z.addTo(m); else z.remove(); }, [verZonas]);
  useEffect(() => {
    const m = mapa.current, b = bases.current; if (!m || !b) return;
    if (satelite) { b.mapa.remove(); b.sat.addTo(m).bringToBack(); } else { b.sat.remove(); b.mapa.addTo(m).bringToBack(); }
  }, [satelite]);

  // redesenha os lotes escolhidos
  useEffect(() => {
    selRef.current = selecionados;
    const c = camadaSel.current; if (!c) return;
    c.clearLayers();
    selecionados.forEach((l, i) => {
      c.addData({ ...geoLote(l), properties: { i } } as any);
    });
    c.eachLayer((ly: any) => ly.bindTooltip(String(ly.feature.properties.i + 1), { permanent: true, direction: 'center', className: 'rotulo-lote' }));
  }, [selecionados]);

  const alternar = (l: LoteMapa) => {
    const atual = selRef.current;
    if (atual.some((x) => x.inscricao === l.inscricao)) { setSelecionados(atual.filter((x) => x.inscricao !== l.inscricao)); return; }
    if (avaliacaoRef.current) { setSelecionados([l]); return; }   // avaliação: um imóvel só
    if (atual.length >= MAX_LOTES) { setAviso(`Escolha no máximo ${MAX_LOTES} lotes por estudo.`); return; }
    setSelecionados([...atual, l]);
  };

  async function clicar(lon: number, lat: number) {
    const m = mapa.current; if (!m) return;
    if (m.getZoom() < 16) { m.setView([lat, lon], 18); setAviso('Aproximamos o mapa: agora clique no terreno.'); return; }
    // clique dentro de um lote já escolhido: tira da seleção sem consultar de novo
    const ja = selRef.current.find((l) => booleanPointInPolygon(point([lon, lat]), geoLote(l) as any));
    if (ja) { alternar(ja); return; }
    setCarregando(true); setAviso(null);
    ultimoClique.current = { lon, lat };
    try {
      const [lote, z] = await Promise.all([svc.loteNoPonto(lon, lat), svc.zonaNoPonto(lon, lat).catch(() => null)]);
      if (!lote) { setAviso('Nenhum lote do cadastro da Prefeitura neste ponto (pode ser rua, área pública ou lote sem cadastro).'); return; }
      setZona(z);
      alternar(lote);
    } catch (e: any) {
      setAviso(`Não foi possível consultar o Geoportal: ${e.message}`);
    } finally { setCarregando(false); }
  }

  const buscar = async () => {
    if (busca.trim().length < 4) return;
    setBuscando(true); setResultados(null);
    try { setResultados(await svc.buscarLotes(busca)); } catch (e: any) { setAviso(`Busca indisponível: ${e.message}`); } finally { setBuscando(false); }
  };

  const irPara = (l: LoteMapa) => {
    const b = L.geoJSON(geoLote(l) as any).getBounds();
    mapa.current?.fitBounds(b, { maxZoom: 19, padding: [80, 80] });
    if (!selRef.current.some((x) => x.inscricao === l.inscricao)) alternar(l);
    setResultados(null);
  };

  const areaTotal = useMemo(() => selecionados.reduce((t, l) => t + l.area, 0), [selecionados]);
  const vizinhos = useMemo(() => saoVizinhos(selecionados), [selecionados]);

  const solicitar = () => {
    const lotes = selecionados.map(({ inscricao, endereco, bairro, area }) => ({ inscricao, endereco, bairro, area }));
    sessionStorage.setItem('viabilidade-lotes', JSON.stringify(lotes));
    navigate('/dashboard/nova-viabilidade', { state: { lotes } });
  };

  const avaliar = () => {
    const l = selecionados[0]; if (!l) return;
    const anel = l.aneis[0] || [];
    const centro = anel.length ? { lon: anel.reduce((s, p) => s + p[0], 0) / anel.length, lat: anel.reduce((s, p) => s + p[1], 0) / anel.length } : null;
    const c = ultimoClique.current;
    const dentro = c && booleanPointInPolygon(point([c.lon, c.lat]), geoLote(l) as any);
    const lote = { inscricao: l.inscricao, endereco: l.endereco, bairro: l.bairro, area: l.area, aneis: l.aneis, ponto: dentro ? c : centro };
    sessionStorage.setItem('avaliacao-lote', JSON.stringify(lote));
    navigate('/dashboard/nova-avaliacao', { state: { lote } });
  };

  return (
    <div className="space-y-4">
      <style>{`.rotulo-lote{background:#6d28d9;color:#fff;border:2px solid #fff;border-radius:999px;font-weight:700;font-size:12px;width:24px;height:24px;padding:0;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.3)}.rotulo-lote:before{display:none}.leaflet-container{font-family:inherit}`}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{paraAvaliacao ? 'Onde fica o imóvel?' : 'Mapa de terrenos'}</h1>
          <p className="text-gray-500 mt-1">{paraAvaliacao ? 'Florianópolis · aproxime o mapa e clique no lote do imóvel (para apartamento ou sala, clique no prédio).' : 'Florianópolis · clique no terreno para escolher. Para juntar terrenos vizinhos, clique em cada um deles.'}</p>
        </div>
        {!paraAvaliacao && <Button variant="outline" onClick={() => navigate('/dashboard/nova-viabilidade')}>Prefiro informar sem o mapa</Button>}
      </div>

      <div className="relative rounded-2xl overflow-hidden border shadow-sm" style={{ height: 'calc(100vh - 220px)', minHeight: 520 }}>
        <div ref={elMapa} className="absolute inset-0 z-0" />

        {/* busca */}
        <div className="absolute top-3 left-3 z-[500] w-[min(420px,calc(100%-24px))]">
          <div className="flex gap-2 bg-white rounded-xl shadow-md p-2">
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && buscar()} placeholder="Inscrição (24.42.044.0178) ou endereço (Rua Luiz Elias Daux 1421)" className="border-0 shadow-none focus-visible:ring-0" />
            <Button size="icon" onClick={buscar} disabled={buscando} aria-label="Buscar">{buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}</Button>
          </div>
          {resultados && (
            <div className="mt-2 bg-white rounded-xl shadow-md max-h-72 overflow-auto">
              <div className="flex items-center justify-between px-3 py-2 text-xs text-gray-500 border-b"><span>{resultados.length ? `${resultados.length} resultado(s)` : 'Nada encontrado'}</span><button onClick={() => setResultados(null)} aria-label="Fechar"><X className="w-4 h-4" /></button></div>
              {resultados.map((r) => (
                <button key={r.inscricao} onClick={() => irPara(r)} className="w-full text-left px-3 py-2 hover:bg-purple-50 border-b last:border-0">
                  <p className="text-sm font-medium">{r.endereco}</p>
                  <p className="text-xs text-gray-500">{r.inscricao} · {r.bairro || ''} · {fmtArea(r.area)}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* camadas */}
        <div className="absolute top-3 right-3 z-[500] bg-white rounded-xl shadow-md p-3 space-y-2 text-sm">
          <p className="flex items-center gap-1.5 font-medium"><Layers className="w-4 h-4" />Camadas</p>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={satelite} onChange={(e) => setSatelite(e.target.checked)} />Satélite</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={verZonas} onChange={(e) => setVerZonas(e.target.checked)} />Zoneamento</label>
          <p className="text-[11px] text-gray-400">Lotes da Prefeitura a partir do zoom 15</p>
        </div>

        {/* aviso / carregando */}
        {(carregando || aviso) && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[500] bg-white rounded-full shadow-md px-4 py-2 text-sm flex items-center gap-2 max-w-[90%]">
            {carregando ? <><Loader2 className="w-4 h-4 animate-spin text-purple-600" />Consultando o lote no Geoportal…</> : <><MapPin className="w-4 h-4 text-amber-500" />{aviso}<button onClick={() => setAviso(null)} aria-label="Fechar aviso"><X className="w-4 h-4 text-gray-400" /></button></>}
          </div>
        )}

        {/* painel da seleção */}
        <Card className="absolute bottom-3 left-3 z-[500] w-[min(400px,calc(100%-24px))] shadow-lg">
          <CardContent className="p-4 space-y-3">
            {!selecionados.length ? (
              <div className="flex items-start gap-3 text-sm text-gray-600"><MousePointerClick className="w-5 h-5 text-purple-600 shrink-0" /><span>{paraAvaliacao ? 'Aproxime o mapa e clique no lote do imóvel que vai ser avaliado.' : 'Aproxime o mapa e clique no terreno. Clique em outros terrenos vizinhos para estudar todos juntos (remembramento). Clique de novo para tirar.'}</span></div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{selecionados.length === 1 ? '1 terreno escolhido' : `${selecionados.length} terrenos escolhidos`}</p>
                  <button onClick={() => setSelecionados([])} className="text-xs text-gray-500 flex items-center gap-1 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" />Limpar</button>
                </div>
                <div className="max-h-40 overflow-auto space-y-1.5">
                  {selecionados.map((l, i) => (
                    <div key={l.inscricao} className="flex items-start gap-2 text-sm">
                      <span className="mt-0.5 w-5 h-5 rounded-full bg-purple-600 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                      <div className="flex-1 min-w-0"><p className="font-medium truncate">{l.endereco}</p><p className="text-xs text-gray-500">{l.inscricao} · {fmtArea(l.area)}</p></div>
                      <button onClick={() => alternar(l)} aria-label={`Tirar ${l.inscricao}`}><X className="w-4 h-4 text-gray-400 hover:text-red-600" /></button>
                    </div>
                  ))}
                </div>
                {zona && <p className="text-xs text-gray-600"><Badge variant="secondary" className="mr-1">{zona.nome}</Badge>{zona.pavimentos ? `${zona.pavimentos} pav. padrão` : ''}{zona.taxaOcupacao ? ` · TO ${zona.taxaOcupacao}` : ''}{zona.caMaximo ? ` · CA máx. ${zona.caMaximo}` : ''}</p>}
                <div className="flex items-center justify-between text-sm border-t pt-2"><span className="text-gray-500">Área total (cadastro)</span><span className="font-semibold">{fmtArea(areaTotal)}</span></div>
                {selecionados.length > 1 && (vizinhos
                  ? <p className="text-xs text-green-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" />Lotes vizinhos: serão estudados como um terreno só.</p>
                  : <p className="text-xs text-red-600 flex items-center gap-1"><AlertTriangle className="w-4 h-4" />Os lotes não se encostam. Escolha só terrenos vizinhos.</p>)}
                {!paraAvaliacao && <Button className="w-full gap-2 bg-gradient-to-r from-purple-600 to-blue-600" disabled={!vizinhos} onClick={solicitar}>
                  Solicitar viabilidade <ArrowRight className="w-4 h-4" />
                </Button>}
                {selecionados.length === 1 && <Button variant={paraAvaliacao ? 'default' : 'outline'} className={`w-full gap-2 ${paraAvaliacao ? 'bg-gradient-to-r from-purple-600 to-blue-600' : ''}`} onClick={avaliar}>
                  <BadgeDollarSign className="w-4 h-4" />Avaliar este imóvel {paraAvaliacao && <ArrowRight className="w-4 h-4" />}
                </Button>}
                <p className="text-[11px] text-gray-500">{paraAvaliacao ? 'Na próxima tela, envie a matrícula e informe as características do imóvel.' : `Na próxima tela, envie matrícula, consulta de viabilidade e consulta ambiental de ${selecionados.length === 1 ? 'este terreno' : 'cada terreno'}.`}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
