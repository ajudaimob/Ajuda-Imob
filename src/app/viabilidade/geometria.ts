import type { LonLat, Ponto } from './tipos.js';

const R = 6378137;

/** Converte um anel WGS84 em metros num plano local centrado no centróide. */
export function projetarLocal(anel: LonLat[]): { pontos: Ponto[]; origem: LonLat } {
  const n = anel.length;
  const origem = { lon: anel.reduce((s, p) => s + p.lon, 0) / n, lat: anel.reduce((s, p) => s + p.lat, 0) / n };
  const k = Math.cos((origem.lat * Math.PI) / 180);
  const pontos = anel.map((p) => ({
    x: ((p.lon - origem.lon) * Math.PI / 180) * R * k,
    y: ((p.lat - origem.lat) * Math.PI / 180) * R,
  }));
  return { pontos, origem };
}

export function projetarPonto(origem: LonLat, p: LonLat): Ponto {
  const k = Math.cos((origem.lat * Math.PI) / 180);
  return { x: ((p.lon - origem.lon) * Math.PI / 180) * R * k, y: ((p.lat - origem.lat) * Math.PI / 180) * R };
}

export function area(p: Ponto[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2; // positiva = anti-horário
}

export function areaAbs(p: Ponto[]) { return Math.abs(area(p)); }

export function dist(a: Ponto, b: Ponto) { return Math.hypot(a.x - b.x, a.y - b.y); }

/** Remove ponto de fechamento repetido, arestas muito curtas e vértices quase colineares. */
export function simplificar(p: Ponto[], minAresta = 0.8, minAnguloGraus = 6): Ponto[] {
  let pts = p.slice();
  if (pts.length > 1 && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts.pop();
  let mudou = true;
  while (mudou && pts.length > 3) {
    mudou = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      const ab = dist(a, b), bc = dist(b, c);
      const ang = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x));
      const desvio = Math.min(ang, 2 * Math.PI - ang) * 180 / Math.PI;
      if (ab < minAresta || desvio < minAnguloGraus) {
        pts.splice(i, 1);
        mudou = true;
        break;
      }
      void bc;
    }
  }
  if (area(pts) < 0) pts.reverse();
  return pts;
}

function intersecao(p1: Ponto, d1: Ponto, p2: Ponto, d2: Ponto): Ponto | null {
  const det = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / det;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}

/**
 * Recua cada aresta do polígono (anti-horário) para dentro pela distância indicada.
 * Retorna o polígono edificável ou [] se não sobrar área.
 */
export function recuarPoligono(p: Ponto[], recuos: number[]): Ponto[] {
  const n = p.length;
  const linhas = p.map((a, i) => {
    const b = p[(i + 1) % n];
    const len = dist(a, b) || 1;
    const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const normal = { x: -d.y, y: d.x }; // para dentro em polígono anti-horário
    return { p: { x: a.x + normal.x * recuos[i], y: a.y + normal.y * recuos[i] }, d };
  });
  const out: Ponto[] = [];
  for (let i = 0; i < n; i++) {
    const anterior = linhas[(i - 1 + n) % n], atual = linhas[i];
    const q = intersecao(anterior.p, anterior.d, atual.p, atual.d);
    if (q) out.push(q);
  }
  if (out.length < 3 || area(out) <= 1) return [];
  // se o recuo "virou" o polígono (arestas invertidas), descarta
  for (let i = 0; i < n; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    const dOrig = linhas[i].d;
    if (b && (b.x - a.x) * dOrig.x + (b.y - a.y) * dOrig.y < -1e-6) return [];
  }
  return out;
}

/** Escala um polígono em torno do centróide para atingir a área alvo (usado para limitar pela TO). */
export function escalarParaArea(p: Ponto[], alvo: number): Ponto[] {
  const a = areaAbs(p);
  if (a <= alvo || a === 0) return p;
  const c = centroide(p);
  const k = Math.sqrt(alvo / a);
  return p.map((q) => ({ x: c.x + (q.x - c.x) * k, y: c.y + (q.y - c.y) * k }));
}

/** Corta o polígono pela frente (retângulo alinhado à testada), mantendo a área alvo a partir do fundo/meio. */
export function centroide(p: Ponto[]): Ponto {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length];
    const f = q.x * r.y - r.x * q.y;
    cx += (q.x + r.x) * f; cy += (q.y + r.y) * f; a += f;
  }
  if (Math.abs(a) < 1e-9) return p[0];
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

/** Testada e profundidade média a partir da aresta de frente. */
/**
 * Arestas que formam a testada: a aresta principal mais as vizinhas quase alinhadas com ela
 * (lotes unidos ou divisas com pequenas quebras costumam ter a frente em vários segmentos).
 */
export function arestasFrente(p: Ponto[], frente: number, tolGraus = 15): number[] {
  const n = p.length;
  const dir = (i: number) => { const a = p[i], b = p[(i + 1) % n]; return Math.atan2(b.y - a.y, b.x - a.x); };
  const alinhada = (i: number) => { let d = Math.abs(dir(i) - dir(frente)) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return d <= (tolGraus * Math.PI) / 180; };
  const r = [frente];
  for (let k = 1; k < n - 2; k++) { const i = (frente + k) % n; if (!alinhada(i)) break; r.push(i); }
  for (let k = 1; k < n - 2 - (r.length - 1); k++) { const i = (frente - k + n) % n; if (!alinhada(i)) break; r.unshift(i); }
  return r;
}

export function dimensoesLote(p: Ponto[], frente: number, frentes: number[] = [frente]) {
  const testada = frentes.reduce((t, i) => t + dist(p[i], p[(i + 1) % p.length]), 0);
  const profundidade = testada > 0 ? areaAbs(p) / testada : 0;
  return { testada, profundidade };
}

/** Escolhe a aresta mais próxima de um ponto (ex.: um ponto da via). */
export function arestaMaisProxima(p: Ponto[], alvo: Ponto): number {
  let melhor = 0, dMin = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const d = dist(m, alvo);
    if (d < dMin) { dMin = d; melhor = i; }
  }
  return melhor;
}

/** Converte vértices UTM (SIRGAS 2000 / UTM 22S) da matrícula em lon/lat. */
export function utm22sParaLonLat(e: number, n: number): LonLat {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const x = e - 500000, y = n - 10000000;
  const lon0 = (-51 * Math.PI) / 180;
  const M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1) ** 2);
  const T1 = Math.tan(phi1) ** 2, C1 = ep2 * Math.cos(phi1) ** 2;
  const R1 = a * (1 - e2) / (1 - e2 * Math.sin(phi1) ** 2) ** 1.5;
  const D = x / (N1 * k0);
  const lat = phi1 - (N1 * Math.tan(phi1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / Math.cos(phi1);
  return { lon: (lon * 180) / Math.PI, lat: (lat * 180) / Math.PI };
}

export function haversineKm(a: LonLat, b: LonLat): number {
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Lote retangular genérico quando não há polígono (área e testada conhecidas). */
export function loteRetangular(areaM2: number, testada?: number): Ponto[] {
  const t = testada && testada > 0 ? testada : Math.sqrt(areaM2 / 2);
  const prof = areaM2 / t;
  return [{ x: -t / 2, y: -prof / 2 }, { x: t / 2, y: -prof / 2 }, { x: t / 2, y: prof / 2 }, { x: -t / 2, y: prof / 2 }];
}
