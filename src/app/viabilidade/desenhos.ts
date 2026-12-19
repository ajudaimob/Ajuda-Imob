// Desenhos 2D (canvas): implantação com cotas e corte esquemático. Usados na tela e no PDF.
import { afastamentoLateral } from './legislacao';
import { centroide, dist, recuarPoligono } from './geometria';
import type { Cenario, Ponto, ResultadoEstudo } from './tipos';

const COR = { lote: '#2e7d32', loteFill: '#e8f5e1', recuo: '#2563eb', proj: '#6d5bd0', tipo: '#c4b5fd', texto: '#111827', cota: '#374151', via: '#6b7280', limite: '#dc2626' };
const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function criarCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  return { c, ctx };
}

function cotaLinha(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, texto: string, desloc = 14) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * desloc, ny = dx / len * desloc;
  const A = { x: a.x + nx, y: a.y + ny }, B = { x: b.x + nx, y: b.y + ny };
  ctx.save();
  ctx.strokeStyle = COR.cota; ctx.fillStyle = COR.cota; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(A.x, A.y); ctx.moveTo(b.x, b.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  for (const [P, s] of [[A, 1], [B, -1]] as const) {
    ctx.beginPath(); ctx.moveTo(P.x, P.y);
    ctx.lineTo(P.x + s * (dx / len) * 7 + (dy / len) * 3, P.y + s * (dy / len) * 7 - (dx / len) * 3);
    ctx.lineTo(P.x + s * (dx / len) * 7 - (dy / len) * 3, P.y + s * (dy / len) * 7 + (dx / len) * 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.translate((A.x + B.x) / 2 + nx * 0.6, (A.y + B.y) / 2 + ny * 0.6);
  let ang = Math.atan2(dy, dx);
  if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
  ctx.rotate(ang);
  ctx.font = '600 15px Helvetica, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(texto).width + 8;
  ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, -10, w, 20);
  ctx.fillStyle = COR.cota; ctx.fillText(texto, 0, 0);
  ctx.restore();
}

/** Planta de implantação: lote, via, recuos, projeção do térreo e do pavimento tipo. */
export function desenhoImplantacao(res: ResultadoEstudo, cen: Cenario, W = 1400, H = 1000, nomeVia = 'Via'): string {
  const { c, ctx } = criarCanvas(W, H);
  const lote = res.lote.poligono, f = res.lote.frenteIndice;
  const a = lote[f], b = lote[(f + 1) % lote.length];
  // gira o desenho para a frente ficar embaixo
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const ct = centroide(lote);
  const rot = (p: Ponto): Ponto => { const x = p.x - ct.x, y = p.y - ct.y; return { x: x * Math.cos(-ang) - y * Math.sin(-ang), y: x * Math.sin(-ang) + y * Math.cos(-ang) }; };
  const L = lote.map(rot);
  const xs = L.map((p) => p.x), ys = L.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys) - 14, maxY = Math.max(...ys);
  const esc = Math.min((W - 260) / (maxX - minX), (H - 160) / (maxY - minY));
  const ox = W / 2 - ((minX + maxX) / 2) * esc, oy = H / 2 + ((minY + maxY) / 2) * esc + 10;
  const tela = (p: Ponto) => ({ x: ox + p.x * esc, y: oy - p.y * esc });
  const caminho = (pts: Ponto[]) => { ctx.beginPath(); pts.forEach((p, i) => { const q = tela(rot(p)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.closePath(); };

  // via
  const yFrente = Math.min(rot(a).y, rot(b).y);
  ctx.fillStyle = '#e5e7eb';
  const v1 = tela({ x: minX - 40, y: yFrente }), v2 = tela({ x: maxX + 40, y: yFrente - 12 });
  ctx.fillRect(Math.min(v1.x, v2.x), v1.y, Math.abs(v2.x - v1.x), v2.y - v1.y);
  ctx.fillStyle = COR.via; ctx.font = '600 18px Helvetica, Arial'; ctx.textAlign = 'center';
  ctx.fillText(nomeVia.toUpperCase(), W / 2, tela({ x: 0, y: yFrente - 8 }).y);

  // lote
  caminho(lote); ctx.fillStyle = COR.loteFill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = COR.lote; ctx.stroke();

  // área edificável do térreo (recuos mínimos)
  const edif = recuarPoligono(lote, lote.map((_, i) => (i === f ? cen.afastamentoFrontal : afastamentoLateral(3))));
  if (edif.length) { caminho(edif); ctx.setLineDash([10, 6]); ctx.lineWidth = 2; ctx.strokeStyle = COR.recuo; ctx.stroke(); ctx.setLineDash([]); }

  // projeções: térreo e pavimento tipo (maior pavimento residencial)
  const terreo = cen.niveis[0];
  const tipo = cen.niveis.filter((n) => n.uso === 'residencial' || n.uso === 'comercial').slice(-1)[0];
  if (terreo) { caminho(terreo.poligono); ctx.fillStyle = 'rgba(109,91,208,0.18)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = COR.proj; ctx.stroke(); }
  if (tipo && tipo !== terreo) { caminho(tipo.poligono); ctx.fillStyle = 'rgba(109,91,208,0.30)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#4c1d95'; ctx.stroke(); }

  // cotas do lote
  for (let i = 0; i < lote.length; i++) {
    const p = lote[i], q = lote[(i + 1) % lote.length];
    const P = tela(rot(p)), Q = tela(rot(q));
    const d = dist(p, q);
    if (d > 2) cotaLinha(ctx, Q, P, `${fmt(d)} m`, 26);
  }
  // cotas de afastamento
  if (terreo) {
    const tY = Math.min(...terreo.poligono.map((p) => rot(p).y));
    const xm = terreo.poligono.map((p) => rot(p).x).reduce((s, x) => s + x, 0) / terreo.poligono.length;
    cotaLinha(ctx, tela({ x: xm, y: yFrente }), tela({ x: xm, y: tY }), `recuo ${fmt(tY - yFrente)} m`, 0);
    const pr = tipo || terreo;
    const xMaxT = Math.max(...pr.poligono.map((p) => rot(p).x));
    const ym = (Math.min(...pr.poligono.map((p) => rot(p).y)) + Math.max(...pr.poligono.map((p) => rot(p).y))) / 2;
    cotaLinha(ctx, tela({ x: xMaxT, y: ym }), tela({ x: maxX, y: ym }), `${fmt(maxX - xMaxT)} m`, 0);
  }

  // legenda
  ctx.textAlign = 'left'; ctx.font = '15px Helvetica, Arial';
  const leg: [string, string, boolean][] = [[COR.lote, `Lote (${fmt(res.areaReferencia)} m²)`, false], [COR.recuo, 'Limite de recuos mínimos', true], [COR.proj, `Projeção do térreo${terreo ? ` (${fmt(terreo.areaPiso)} m²)` : ''}`, false], ['#4c1d95', `Pavimento tipo${tipo && tipo !== terreo ? ` (${fmt(tipo.areaPiso)} m²)` : ''}`, false]];
  leg.forEach(([cor, t, tr], i) => { ctx.strokeStyle = cor; ctx.lineWidth = 3; ctx.setLineDash(tr ? [8, 5] : []); ctx.beginPath(); ctx.moveTo(24, 34 + i * 26); ctx.lineTo(60, 34 + i * 26); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = COR.texto; ctx.fillText(t, 70, 39 + i * 26); });

  // norte
  const nAng = -ang; // norte do sistema local girado
  ctx.save(); ctx.translate(W - 70, 80); ctx.rotate(-nAng);
  ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(12, 12); ctx.lineTo(0, 4); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fill();
  ctx.font = '700 18px Helvetica'; ctx.textAlign = 'center'; ctx.fillText('N', 0, -42); ctx.restore();
  ctx.font = '13px Helvetica'; ctx.fillStyle = '#6b7280'; ctx.textAlign = 'right'; ctx.fillText('Esquema sem escala – medidas do cadastro/Geoportal', W - 20, H - 16);
  return c.toDataURL('image/png');
}

/** Corte esquemático: pavimentos, alturas, limite de fachada e afastamentos. */
export function desenhoCorte(res: ResultadoEstudo, cen: Cenario, W = 1400, H = 900): string {
  const { c, ctx } = criarCanvas(W, H);
  const prof = res.lote.profundidade;
  const hZona = res.zonaPrincipal.alturaFachada;
  const extra = Math.max(0, cen.pavimentos - res.zonaPrincipal.pavimentos) * 3.6;
  const hMax = Math.max(hZona + extra, cen.alturaTotal, 6) + 3;
  const esc = Math.min((W - 300) / (prof + 16), (H - 160) / hMax);
  const x0 = 170, y0 = H - 80;
  const X = (m: number) => x0 + m * esc, Y = (m: number) => y0 - m * esc;
  // terreno e via
  ctx.fillStyle = '#e8f5e1'; ctx.fillRect(X(0), y0, prof * esc, 22);
  ctx.fillStyle = '#d1d5db'; ctx.fillRect(X(-14), y0, 14 * esc, 22);
  ctx.fillStyle = '#6b7280'; ctx.font = '600 15px Helvetica'; ctx.textAlign = 'center'; ctx.fillText('VIA', X(-7), y0 + 42);
  ctx.strokeStyle = '#374151'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-14), y0); ctx.lineTo(X(prof + 2), y0); ctx.stroke();
  // divisas
  ctx.setLineDash([6, 6]); ctx.strokeStyle = COR.lote;
  for (const m of [0, prof]) { ctx.beginPath(); ctx.moveTo(X(m), y0); ctx.lineTo(X(m), Y(hMax - 1)); ctx.stroke(); }
  ctx.setLineDash([]);
  // pavimentos: largura proporcional à profundidade do pavimento
  const recuoF = cen.afastamentoFrontal;
  for (const n of cen.niveis) {
    const ys = n.poligono.map((p) => p.y), xs = n.poligono.map((p) => p.x);
    const lat = n.uso === 'garagem' || (n.nivel === 'Térreo' && n.areaPiso > 0.75 * res.areaUtil) ? 0 : afastamentoLateral(n.cotaBase + n.altura);
    const profPav = Math.min(prof - recuoF - lat, Math.max(Math.max(...ys) - Math.min(...ys), Math.max(...xs) - Math.min(...xs)));
    const cor = { garagem: '#9aa3ad', comercial: '#f59e0b', residencial: '#6d5bd0', casa: '#d9b48f', galpao: '#2f9e8f' }[n.uso] || '#9ca3af';
    ctx.fillStyle = cor; ctx.globalAlpha = 0.85;
    ctx.fillRect(X(recuoF), Y(n.cotaBase + n.altura - 0.15), profPav * esc, (n.altura - 0.15) * esc);
    ctx.globalAlpha = 1; ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1.2;
    ctx.strokeRect(X(recuoF), Y(n.cotaBase + n.altura - 0.15), profPav * esc, (n.altura - 0.15) * esc);
    ctx.fillStyle = '#fff'; ctx.font = '600 14px Helvetica'; ctx.textAlign = 'left';
    ctx.fillText(`${n.nivel} – ${n.uso}`, X(recuoF) + 8, Y(n.cotaBase + n.altura / 2) + 5);
    ctx.fillStyle = COR.texto; ctx.textAlign = 'right'; ctx.font = '13px Helvetica';
    ctx.fillText(`${fmt(n.cotaBase + n.altura)} m`, X(-15), Y(n.cotaBase + n.altura) + 4);
  }
  // limites de altura
  const linhaH = (h: number, txt: string, cor: string) => {
    ctx.strokeStyle = cor; ctx.setLineDash([12, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(-14), Y(h)); ctx.lineTo(X(prof + 2), Y(h)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = cor; ctx.textAlign = 'left'; ctx.font = '600 14px Helvetica'; ctx.fillText(`${txt}: ${fmt(h)} m`, X(prof + 3), Y(h) + 5);
  };
  linhaH(hZona, 'Altura máx. fachada (zona)', '#b45309');
  if (extra > 0) linhaH(hZona + extra, 'Com incentivos', COR.limite);
  // cota frontal
  cotaLinha(ctx, { x: X(0), y: y0 + 2 }, { x: X(recuoF), y: y0 + 2 }, `${fmt(recuoF)} m`, -34);
  ctx.fillStyle = '#6b7280'; ctx.font = '13px Helvetica'; ctx.textAlign = 'right';
  ctx.fillText(`Corte esquemático longitudinal – ${cen.nome}`, W - 20, H - 16);
  return c.toDataURL('image/png');
}
