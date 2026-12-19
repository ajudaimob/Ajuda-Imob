// Desenhos 2D em padrão de prancha técnica (canvas): implantação e corte esquemático.
import { afastamentoLateral } from './legislacao';
import { centroide, dist, recuarPoligono } from './geometria';
import type { Cenario, Ponto, ResultadoEstudo } from './tipos';
import { fotoDoEstudo } from './satelite';

const FONTE = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const TINTA = '#1f2430';
const CINZA = '#8a909c';
const COR_USO: Record<string, string> = { garagem: '#c9cdd3', comercial: '#f1c27d', residencial: '#c8bff2', casa: '#efe2cc', galpao: '#b8d6d1', lazer: '#bfe5cf', tecnico: '#d5d7db' };
const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

function criarCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  return { c, ctx };
}

function padraoHachura(ctx: CanvasRenderingContext2D, cor: string, passo = 10, largura = 1, fundo?: string) {
  const p = document.createElement('canvas'); p.width = p.height = passo;
  const g = p.getContext('2d')!;
  if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, passo, passo); }
  g.strokeStyle = cor; g.lineWidth = largura;
  g.beginPath(); g.moveTo(0, passo); g.lineTo(passo, 0); g.moveTo(-passo / 2, passo / 2); g.lineTo(passo / 2, -passo / 2); g.moveTo(passo / 2, passo * 1.5); g.lineTo(passo * 1.5, passo / 2); g.stroke();
  return ctx.createPattern(p, 'repeat')!;
}

function texto(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, tam = 15, peso = 400, cor = TINTA, alinhar: CanvasTextAlign = 'left') {
  ctx.font = `${peso} ${tam}px ${FONTE}`; ctx.fillStyle = cor; ctx.textAlign = alinhar; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

/** Cota técnica com linhas de chamada e marcas oblíquas (padrão de desenho arquitetônico). */
function cota(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, rotulo: string, desloc = 22) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * desloc, ny = (dx / len) * desloc;
  const A = { x: a.x + nx, y: a.y + ny }, B = { x: b.x + nx, y: b.y + ny };
  ctx.save();
  ctx.strokeStyle = '#5b6170'; ctx.lineWidth = 1;
  const ext = 6 / Math.max(1, Math.abs(desloc));
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 0.15, a.y + ny * 0.15); ctx.lineTo(A.x + nx * ext, A.y + ny * ext);
  ctx.moveTo(b.x + nx * 0.15, b.y + ny * 0.15); ctx.lineTo(B.x + nx * ext, B.y + ny * ext);
  ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  ctx.lineWidth = 2;
  for (const P of [A, B]) { ctx.beginPath(); ctx.moveTo(P.x - 5, P.y + 5); ctx.lineTo(P.x + 5, P.y - 5); ctx.stroke(); }
  ctx.translate((A.x + B.x) / 2, (A.y + B.y) / 2);
  let ang = Math.atan2(dy, dx);
  if (ang > Math.PI / 2 || ang <= -Math.PI / 2) ang += Math.PI;
  ctx.rotate(ang);
  ctx.font = `500 14px ${FONTE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  const w = ctx.measureText(rotulo).width + 6;
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(-w / 2, -19, w, 16);
  ctx.fillStyle = '#3a3f4b'; ctx.fillText(rotulo, 0, -4);
  ctx.restore();
}

function carimbo(ctx: CanvasRenderingContext2D, W: number, H: number, titulo: string, subtitulo: string) {
  const h = 54;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - h, W, h);
  ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(24, H - h); ctx.lineTo(W - 24, H - h); ctx.stroke();
  texto(ctx, titulo.toUpperCase(), 24, H - h / 2 - 8, 16, 700);
  texto(ctx, subtitulo, 24, H - h / 2 + 12, 13, 400, CINZA);
  texto(ctx, 'AJUDA IMOB VIABILIDADES', W - 24, H - h / 2, 12, 600, CINZA, 'right');
}

function escalaGrafica(ctx: CanvasRenderingContext2D, x: number, y: number, pxPorMetro: number) {
  const opcoes = [5, 10, 20, 25, 50];
  const metros = opcoes.find((m) => m * pxPorMetro >= 140) || 50;
  const seg = (metros / 5) * pxPorMetro;
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : TINTA; ctx.fillRect(x + i * seg, y, seg, 7); }
  ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.strokeRect(x, y, seg * 5, 7);
  texto(ctx, '0', x, y + 20, 12, 500, TINTA, 'center');
  texto(ctx, `${metros} m`, x + seg * 5, y + 20, 12, 500, TINTA, 'center');
}

function norte(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.closePath(); ctx.fillStyle = TINTA; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(-9, 10); ctx.lineTo(0, 4); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
  texto(ctx, 'N', 0, -38, 15, 700, TINTA, 'center');
  ctx.restore();
}

/** Planta de implantação: entorno, via, lote, recuos, projeções e cotas. */
export function desenhoImplantacao(res: ResultadoEstudo, cen: Cenario, W = 1600, H = 1100, nomeVia = 'Via'): string {
  const { c, ctx } = criarCanvas(W, H);
  const lote = res.lote.poligono, f = res.lote.frenteIndice;
  const a = lote[f], b = lote[(f + 1) % lote.length];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const ct = centroide(lote);
  const rot = (p: Ponto): Ponto => { const x = p.x - ct.x, y = p.y - ct.y; return { x: x * Math.cos(-ang) - y * Math.sin(-ang), y: x * Math.sin(-ang) + y * Math.cos(-ang) }; };
  const L = lote.map(rot);
  const xs = L.map((p) => p.x), ys = L.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys);
  const yFrente = Math.min(rot(a).y, rot(b).y);
  const legendaL = 330, margem = 70, baseCarimbo = 54;
  const areaW = W - legendaL - margem * 2, areaH = H - baseCarimbo - margem * 2;
  const minYv = yFrente - 18;
  const esc = Math.min(areaW / (maxX - minX + 24), areaH / (maxY - minYv + 8));
  const ox = margem + areaW / 2 - ((minX + maxX) / 2) * esc;
  const oy = margem + areaH / 2 + ((minYv + maxY) / 2) * esc;
  const tela = (p: Ponto) => ({ x: ox + p.x * esc, y: oy - p.y * esc });
  const caminho = (pts: Ponto[]) => { ctx.beginPath(); pts.forEach((p, i) => { const q = tela(rot(p)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.closePath(); };

  ctx.save();
  ctx.beginPath(); ctx.rect(margem - 40, 30, areaW + 80, H - baseCarimbo - 40); ctx.clip();
  // foto de satélite do local (quando o lote veio do mapa): imagem norte-acima, posta no mesmo giro do desenho
  const foto = fotoDoEstudo(res);
  if (foto) {
    const lado = foto.imagem.width, sPx = (2 * foto.meiaLargura) / lado, th = -ang;
    const cs = Math.cos(th), sn = Math.sin(th);
    const p0 = tela(rot({ x: -foto.meiaLargura, y: foto.meiaLargura }));
    ctx.save();
    ctx.setTransform(esc * sPx * cs, -esc * sPx * sn, esc * sPx * sn, esc * sPx * cs, p0.x, p0.y);
    ctx.drawImage(foto.imagem, 0, 0);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, 0, W, H);
  }
  // entorno: lotes vizinhos e edificações
  if (res.entorno && foto) {
    for (const lv of res.entorno.lotes) { caminho(lv); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; ctx.stroke(); }
  } else if (res.entorno) {
    for (const lv of res.entorno.lotes) { caminho(lv); ctx.fillStyle = '#f6f6f2'; ctx.fill(); ctx.strokeStyle = '#c9ccd2'; ctx.lineWidth = 1; ctx.stroke(); }
    for (const ed of res.entorno.edificacoes) { caminho(ed.poligono); ctx.fillStyle = padraoHachura(ctx, '#b3b7bf', 7, 1, '#eceef1'); ctx.fill(); ctx.strokeStyle = '#8f949c'; ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  // via com calçadas, meio-fio e eixo
  const faixaY = (y0: number, y1: number, cor: string) => { const p = tela({ x: minX - 200, y: y0 }), q = tela({ x: maxX + 200, y: y1 }); ctx.fillStyle = cor; ctx.fillRect(p.x, p.y, q.x - p.x, q.y - p.y); };
  if (!foto) {
    faixaY(yFrente, yFrente - 3, '#eeebe5');
    faixaY(yFrente - 3, yFrente - 14.6, '#d9dbe0');
    faixaY(yFrente - 14.6, yFrente - 17.6, '#eeebe5');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([18, 14]);
    const e1 = tela({ x: minX - 200, y: yFrente - 8.8 }), e2 = tela({ x: maxX + 200, y: yFrente - 8.8 });
    ctx.beginPath(); ctx.moveTo(e1.x, e1.y); ctx.lineTo(e2.x, e2.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#9aa0aa'; ctx.lineWidth = 1.2;
    for (const yy of [yFrente - 3, yFrente - 14.6]) { const p = tela({ x: minX - 200, y: yy }), q = tela({ x: maxX + 200, y: yy }); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
  }
  texto(ctx, nomeVia.toUpperCase(), tela({ x: (minX + maxX) / 2, y: 0 }).x, tela({ x: 0, y: yFrente - 5.6 }).y, 16, 700, foto ? '#ffffff' : '#5a606c', 'center');
  ctx.restore();

  // lote
  const fundoLote = foto ? 'rgba(243,248,238,0.5)' : '#f3f8ee';
  caminho(lote); ctx.fillStyle = fundoLote; ctx.fill();
  // faixa de recuo hachurada
  const edif = recuarPoligono(lote, lote.map((_, i) => ((res.lote.frentes ?? [f]).includes(i) ? cen.afastamentoFrontal : afastamentoLateral(3))));
  if (edif.length) {
    if (foto) {
      // só a faixa entre a divisa e o recuo (par-ímpar), para a foto continuar visível na área edificável
      ctx.save(); ctx.beginPath();
      for (const anel of [lote, edif]) anel.forEach((p, i) => { const q = tela(rot(p)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
      ctx.fillStyle = padraoHachura(ctx, '#9cc2e8', 12, 1.4); ctx.fill('evenodd'); ctx.restore();
    } else {
      ctx.save(); caminho(lote); ctx.clip();
      ctx.fillStyle = padraoHachura(ctx, '#9cc2e8', 12, 1); ctx.fill();
      caminho(edif); ctx.fillStyle = fundoLote; ctx.fill();
      ctx.restore();
    }
    caminho(edif); ctx.setLineDash([10, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = '#2f6fd6'; ctx.stroke(); ctx.setLineDash([]);
  }
  // projeções
  const terreo = cen.niveis[0];
  const tipo = cen.niveis.filter((n) => n.uso === 'residencial' || n.uso === 'comercial' || n.uso === 'casa').slice(-1)[0];
  if (terreo) { caminho(terreo.poligono); ctx.fillStyle = COR_USO[terreo.uso] ? COR_USO[terreo.uso] + '99' : '#ddd'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#555b66'; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]); }
  if (tipo) { caminho(tipo.poligono); ctx.fillStyle = padraoHachura(ctx, '#7b6fd0', 9, 1.2, '#ece9fb'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = TINTA; ctx.stroke(); }
  // divisa do lote (traço forte, traço-ponto)
  caminho(lote); ctx.lineWidth = 3; ctx.strokeStyle = '#1e5a1a'; ctx.setLineDash([22, 6, 4, 6]); ctx.stroke(); ctx.setLineDash([]);

  // cotas do lote
  for (let i = 0; i < lote.length; i++) {
    const p = lote[i], q = lote[(i + 1) % lote.length];
    const d = dist(p, q);
    if (d > 2) cota(ctx, tela(rot(q)), tela(rot(p)), `${fmt(d)} m`, 34);
  }
  // cotas de afastamento
  const proj = tipo || terreo;
  if (proj) {
    const pr = proj.poligono.map(rot);
    const tY = Math.min(...terreo!.poligono.map((p) => rot(p).y));
    const xm = (Math.min(...pr.map((p) => p.x)) + Math.max(...pr.map((p) => p.x))) / 2;
    cota(ctx, tela({ x: xm, y: tY }), tela({ x: xm, y: yFrente }), `recuo ${fmt(tY - yFrente)} m`, 0);
    const xMaxT = Math.max(...pr.map((p) => p.x));
    const ym = (Math.min(...pr.map((p) => p.y)) + Math.max(...pr.map((p) => p.y))) / 2;
    cota(ctx, tela({ x: xMaxT, y: ym }), tela({ x: maxX, y: ym }), `${fmt(maxX - xMaxT)} m`, 0);
    const yMaxT = Math.max(...pr.map((p) => p.y));
    const xq = (Math.min(...pr.map((p) => p.x)) + xMaxT) / 2;
    cota(ctx, tela({ x: xq, y: yMaxT }), tela({ x: xq, y: maxY }), `${fmt(maxY - yMaxT)} m`, 0);
  }

  // painel lateral: norte, legenda, quadro de áreas, escala
  const px = W - legendaL + 10;
  ctx.strokeStyle = '#e1e3e8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - 20, 40); ctx.lineTo(px - 20, H - baseCarimbo - 20); ctx.stroke();
  norte(ctx, W - 80, 100, -(-ang + Math.PI / 2) + Math.PI / 2);
  let y = 180;
  texto(ctx, 'LEGENDA', px, y, 13, 700, CINZA); y += 30;
  const itens: [string, (x: number, y: number) => void][] = [
    ['Divisa do lote', (x, yy) => { ctx.strokeStyle = '#1e5a1a'; ctx.lineWidth = 3; ctx.setLineDash([16, 5, 3, 5]); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 40, yy); ctx.stroke(); ctx.setLineDash([]); }],
    ['Faixa de recuos mínimos', (x, yy) => { ctx.fillStyle = padraoHachura(ctx, '#9cc2e8', 8, 1); ctx.fillRect(x, yy - 8, 40, 16); ctx.strokeStyle = '#2f6fd6'; ctx.setLineDash([6, 4]); ctx.strokeRect(x, yy - 8, 40, 16); ctx.setLineDash([]); }],
    ['Projeção do térreo', (x, yy) => { ctx.fillStyle = (COR_USO[terreo?.uso || 'garagem'] || '#ddd') + '99'; ctx.fillRect(x, yy - 8, 40, 16); ctx.strokeStyle = '#555b66'; ctx.setLineDash([5, 3]); ctx.strokeRect(x, yy - 8, 40, 16); ctx.setLineDash([]); }],
    ['Pavimento tipo', (x, yy) => { ctx.fillStyle = padraoHachura(ctx, '#7b6fd0', 8, 1.2, '#ece9fb'); ctx.fillRect(x, yy - 8, 40, 16); ctx.strokeStyle = TINTA; ctx.lineWidth = 2.5; ctx.strokeRect(x, yy - 8, 40, 16); }],
    ['Edificação vizinha (cadastro)', (x, yy) => { ctx.fillStyle = padraoHachura(ctx, '#b3b7bf', 7, 1, '#eceef1'); ctx.fillRect(x, yy - 8, 40, 16); ctx.strokeStyle = '#8f949c'; ctx.lineWidth = 1; ctx.strokeRect(x, yy - 8, 40, 16); }],
  ];
  for (const [rot2, des] of itens) { des(px, y); texto(ctx, rot2, px + 54, y, 14); y += 34; }
  y += 18;
  texto(ctx, 'QUADRO DE ÁREAS', px, y, 13, 700, CINZA); y += 30;
  const quadro: [string, string][] = [
    ['Terreno', `${fmt(res.areaReferencia)} m²`], ['Projeção térreo', terreo ? `${fmt(terreo.areaPiso)} m²` : '-'],
    ['Pavimento tipo', tipo ? `${fmt(tipo.areaPiso)} m²` : '-'], ['TO térreo', `${fmt(cen.taxaOcupacaoTerreo * 100, 1)}%`],
    ['Área construída', `${fmt(cen.areaConstruidaTotal)} m²`], ['CA utilizado', fmt(cen.caUtilizado)],
  ];
  for (const [k, v] of quadro) { texto(ctx, k, px, y, 14, 400, '#4b5160'); texto(ctx, v, W - 30, y, 14, 600, TINTA, 'right'); ctx.strokeStyle = '#eceef2'; ctx.beginPath(); ctx.moveTo(px, y + 14); ctx.lineTo(W - 30, y + 14); ctx.stroke(); y += 30; }
  escalaGrafica(ctx, px, H - baseCarimbo - 70, esc);

  carimbo(ctx, W, H, `Implantação – ${cen.nome}`, foto ? 'Esquemático sobre foto de satélite (Esri World Imagery). Lote e entorno do Geoportal de Florianópolis.' : 'Esquemático, sem escala de impressão. Lote e entorno do Geoportal de Florianópolis.');
  return c.toDataURL('image/png');
}

/** Corte esquemático longitudinal: pavimentos, níveis, limites de altura e afastamentos. */
export function desenhoCorte(res: ResultadoEstudo, cen: Cenario, W = 1600, H = 1000): string {
  const { c, ctx } = criarCanvas(W, H);
  const prof = res.lote.profundidade;
  const hZona = res.zonaPrincipal.alturaFachada;
  const hCum = res.zonaPrincipal.alturaCumeeira;
  const extra = Math.max(0, cen.pavimentos - res.zonaPrincipal.pavimentos) * 3.6;
  const hMax = Math.max(hZona + extra, cen.alturaTotal, hCum, 6) + 4;
  const baseCarimbo = 54;
  const esqM = 16, dirM = 14;                       // metros à esquerda (via) e à direita (níveis)
  const areaW = W - 140, areaH = H - baseCarimbo - 150;
  const esc = Math.min(areaW / (prof + esqM + dirM), areaH / hMax);
  const x0 = 70 + (areaW - (prof + esqM + dirM) * esc) / 2 + esqM * esc;
  const y0 = H - baseCarimbo - 70 - (areaH - hMax * esc) / 2;
  const X = (m: number) => x0 + m * esc, Y = (m: number) => y0 - m * esc;

  // solo hachurado
  ctx.fillStyle = padraoHachura(ctx, '#c7b79a', 10, 1, '#f3eee4');
  ctx.fillRect(X(-16), y0, (prof + 26) * esc, 34);
  ctx.strokeStyle = TINTA; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(-16), y0); ctx.lineTo(X(prof + 10), y0); ctx.stroke();
  // via e calçada
  ctx.fillStyle = '#d9dbe0'; ctx.fillRect(X(-16), y0 - 3, 13 * esc, 3);
  ctx.fillStyle = '#eeebe5'; ctx.fillRect(X(-3), y0 - 5, 3 * esc, 5);
  texto(ctx, 'VIA', X(-9.5), y0 + 54, 13, 700, CINZA, 'center');
  texto(ctx, 'CALÇADA', X(-1.5), y0 + 54, 11, 600, CINZA, 'center');
  // divisas
  ctx.strokeStyle = '#1e5a1a'; ctx.lineWidth = 1.5; ctx.setLineDash([16, 5, 3, 5]);
  for (const m of [0, prof]) { ctx.beginPath(); ctx.moveTo(X(m), y0 + 30); ctx.lineTo(X(m), Y(hMax - 1)); ctx.stroke(); }
  ctx.setLineDash([]);
  texto(ctx, 'DIVISA', X(0), Y(hMax - 0.2), 11, 700, '#1e5a1a', 'center');
  texto(ctx, 'DIVISA', X(prof), Y(hMax - 0.2), 11, 700, '#1e5a1a', 'center');

  // pavimentos
  const recuoF = cen.afastamentoFrontal;
  let topo = 0;
  for (const n of cen.niveis) {
    const ys = n.poligono.map((p) => p.y), xs = n.poligono.map((p) => p.x);
    const emb = n.uso === 'garagem' || (n.nivel === 'Térreo' && n.areaPiso > 0.75 * res.areaUtil);
    const lat = emb ? 0 : afastamentoLateral(n.cotaBase + n.altura);
    const profPav = Math.min(prof - recuoF - lat, Math.max(Math.max(...ys) - Math.min(...ys), Math.max(...xs) - Math.min(...xs)));
    const xa = X(recuoF), xb = X(recuoF + profPav), ya = Y(n.cotaBase), yb = Y(n.cotaBase + n.altura);
    ctx.fillStyle = COR_USO[n.uso] || '#ddd'; ctx.fillRect(xa, yb, xb - xa, ya - yb);
    // janelas
    if (n.uso === 'residencial' || n.uso === 'comercial' || n.uso === 'casa') {
      ctx.fillStyle = 'rgba(60,90,130,0.35)';
      ctx.fillRect(xa + 2, yb + (ya - yb) * 0.3, 6, (ya - yb) * 0.55);
      ctx.fillRect(xb - 8, yb + (ya - yb) * 0.3, 6, (ya - yb) * 0.55);
    }
    // laje
    ctx.fillStyle = TINTA; ctx.fillRect(xa - 3, yb - 2, xb - xa + 6, 5);
    ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5; ctx.strokeRect(xa, yb, xb - xa, ya - yb);
    texto(ctx, `${n.nivel} · ${n.uso}`, (xa + xb) / 2, (ya + yb) / 2, Math.min(16, Math.max(11, (ya - yb) * 0.32)), 600, '#2b2f3a', 'center');
    // nível
    const nv = n.cotaBase + n.altura;
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.moveTo(X(prof) + 22, yb); ctx.lineTo(X(prof) + 32, yb - 9); ctx.lineTo(X(prof) + 12, yb - 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9aa0aa'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(xb + 4, yb); ctx.lineTo(X(prof) + 12, yb); ctx.stroke(); ctx.setLineDash([]);
    texto(ctx, `+${fmt(nv)}`, X(prof) + 38, yb - 4, 13, 600, TINTA);
    topo = Math.max(topo, nv);
  }
  ctx.fillStyle = TINTA; ctx.beginPath(); ctx.moveTo(X(prof) + 22, y0); ctx.lineTo(X(prof) + 32, y0 - 9); ctx.lineTo(X(prof) + 12, y0 - 9); ctx.closePath(); ctx.fill();
  texto(ctx, '±0,00', X(prof) + 38, y0 - 4, 13, 600, TINTA);

  // limites de altura
  const linha = (h: number, txt: string, cor: string) => {
    ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.setLineDash([14, 7]);
    ctx.beginPath(); ctx.moveTo(X(-16), Y(h)); ctx.lineTo(X(prof + 2), Y(h)); ctx.stroke(); ctx.setLineDash([]);
    texto(ctx, `${txt} ${fmt(h)} m`, X(-16), Y(h) - 12, 13, 700, cor);
  };
  linha(hZona, 'ALTURA MÁX. DE FACHADA (ZONA)', '#b45309');
  if (extra > 0) linha(hZona + extra, 'ALTURA MÁX. COM INCENTIVOS', '#c62828');

  // cotas: recuo frontal e altura total
  cota(ctx, { x: X(0), y: y0 }, { x: X(recuoF), y: y0 }, `${fmt(recuoF)} m`, -40);
  if (topo > 0) cota(ctx, { x: X(-16) + 40, y: y0 }, { x: X(-16) + 40, y: Y(topo) }, `${fmt(topo)} m`, 30);

  carimbo(ctx, W, H, `Corte esquemático – ${cen.nome}`, `${cen.pavimentos} pavimento(s) · altura ${fmt(cen.alturaTotal, 1)} m · afastamento lateral máx. ${fmt(cen.afastamentoLateralMax)} m`);
  return c.toDataURL('image/png');
}
