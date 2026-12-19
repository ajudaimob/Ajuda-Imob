// Volumetria 3D (Three.js): cena do lote + edificação por pavimento, interativa ou como imagem para o PDF.
// Renderização com iluminação de ambiente, sombras suaves e fachadas texturizadas por uso.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { centroide, recuarPoligono } from './geometria';
import type { Cenario, PavimentoCenario, Ponto, ResultadoEstudo } from './tipos';

export const CORES_USO: Record<string, number> = {
  garagem: 0x9aa3ad, comercial: 0xd99a3e, residencial: 0x6d5bd0, casa: 0xe8dcc8, galpao: 0x5b8f88,
};

// ---------------------------------------------------------------- texturas procedurais
const cacheTex = new Map<string, THREE.CanvasTexture>();
function texturaFachada(uso: string): THREE.CanvasTexture {
  if (cacheTex.has(uso)) return cacheTex.get(uso)!;
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const vidro = (x: number, y: number, w: number, h: number, tom = '#24344d') => {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#9fb8cf'); gr.addColorStop(0.45, tom); gr.addColorStop(1, '#5f7c99');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(x, y + h * 0.75); g.lineTo(x + w * 0.35, y); g.lineTo(x + w * 0.5, y); g.lineTo(x, y + h); g.fill();
  };
  if (uso === 'residencial') {
    g.fillStyle = '#efeae3'; g.fillRect(0, 0, W, H);                    // reboco claro
    g.fillStyle = '#d8d1c7'; g.fillRect(0, 0, W, 26);                   // laje / friso
    vidro(22, 70, 150, 150);                                            // janela/porta-janela
    g.fillStyle = '#e9e4dc'; g.fillRect(92, 70, 6, 150);                // caixilho
    g.strokeStyle = '#3b3f46'; g.lineWidth = 4; g.strokeRect(22, 70, 150, 150);
    g.fillStyle = 'rgba(40,44,52,0.85)'; g.fillRect(14, 150, 166, 5);   // guarda-corpo
    for (let x = 18; x < 180; x += 14) g.fillRect(x, 150, 2, 70);
    g.fillStyle = '#7d6a58'; g.fillRect(196, 26, 60, 230);              // painel madeira
    for (let y = 30; y < 256; y += 18) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(196, y, 60, 2); }
  } else if (uso === 'comercial') {
    g.fillStyle = '#2f3540'; g.fillRect(0, 0, W, H);
    vidro(10, 40, 236, 206, '#2a3a52');
    g.fillStyle = '#2f3540'; for (const x of [0, 122, 246]) g.fillRect(x, 40, 10, 216);
    g.fillStyle = '#c98b2e'; g.fillRect(0, 0, W, 34);                   // testeira
    g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillRect(30, 12, 80, 10);
  } else if (uso === 'garagem') {
    g.fillStyle = '#b9bec5'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d4d8dd'; g.fillRect(0, 0, W, 22);
    for (let x = 6; x < W; x += 12) { g.fillStyle = '#8f969f'; g.fillRect(x, 40, 6, 200); }  // brise/elementos vazados
  } else if (uso === 'galpao') {
    g.fillStyle = '#c9d1cf'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, 0, 3, H); }   // telha trapezoidal
    g.fillStyle = '#5b8f88'; g.fillRect(0, 0, W, 18);
    vidro(20, 30, 216, 26);
  } else { // casa
    g.fillStyle = '#f2ede6'; g.fillRect(0, 0, W, H);
    vidro(40, 60, 120, 150);
    g.strokeStyle = '#5a4a3a'; g.lineWidth = 6; g.strokeRect(40, 60, 120, 150);
    g.fillStyle = '#a98763'; g.fillRect(180, 0, 76, H);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  cacheTex.set(uso, t);
  return t;
}

function texturaCeu(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#9cc3e6'); gr.addColorStop(0.55, '#dbe8f3'); gr.addColorStop(1, '#f4f1ea');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function texturaGrama(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a9c98d'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() > 0.5 ? 'rgba(90,130,60,0.18)' : 'rgba(210,230,170,0.18)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.15, 0.15); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- geometria auxiliar
function forma(p: Ponto[]): THREE.Shape {
  const s = new THREE.Shape();
  p.forEach((q, i) => (i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)));
  s.closePath();
  return s;
}

function extrudar(p: Ponto[], altura: number, cota: number) {
  const g = new THREE.ExtrudeGeometry(forma(p), { depth: altura, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, cota, 0);
  return g;
}

function plano(p: Ponto[], y: number, mat: THREE.Material) {
  const g = new THREE.ShapeGeometry(forma(p));
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

function linhaPoligono(p: Ponto[], y: number, cor: number, tracejado = false, largura = 1) {
  const pts = [...p, p[0]].map((q) => new THREE.Vector3(q.x, y, -q.y));
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = tracejado ? new THREE.LineDashedMaterial({ color: cor, dashSize: 0.9, gapSize: 0.6, linewidth: largura }) : new THREE.LineBasicMaterial({ color: cor, linewidth: largura });
  const l = new THREE.Line(g, mat);
  if (tracejado) l.computeLineDistances();
  return l;
}

function pavimento(n: PavimentoCenario): THREE.Group {
  const grupo = new THREE.Group();
  const laje = 0.22;
  // laje (faixa clara) e corpo do pavimento com fachada texturizada
  const corpoAlt = Math.max(0.4, n.altura - laje);
  const g = extrudar(n.poligono, corpoAlt, n.cotaBase);
  const tex = texturaFachada(n.uso).clone();
  tex.needsUpdate = true;
  // UV lateral do ExtrudeGeometry: v = 1 - z (metros). Mapeia um módulo de fachada por pavimento.
  tex.repeat.set(1 / 3.2, -1 / corpoAlt);
  tex.offset.set(0, 1 / corpoAlt);
  const lateral = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.05 });
  const topo = new THREE.MeshStandardMaterial({ color: 0xd9d6d0, roughness: 0.9 });
  const m = new THREE.Mesh(g, [topo, lateral]);
  m.castShadow = true; m.receiveShadow = true;
  grupo.add(m);
  const lajeG = extrudar(recuarPoligono(n.poligono, n.poligono.map(() => -0.08)).length ? recuarPoligono(n.poligono, n.poligono.map(() => -0.08)) : n.poligono, laje, n.cotaBase + corpoAlt);
  const lajeM = new THREE.Mesh(lajeG, new THREE.MeshStandardMaterial({ color: 0xf7f5f1, roughness: 0.85 }));
  lajeM.castShadow = true; lajeM.receiveShadow = true;
  grupo.add(lajeM);
  return grupo;
}

// ---------------------------------------------------------------- estilo estrutural (maquete)
function dentro(p: Ponto[], q: Ponto) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Malha de pilares alinhada à maior aresta da projeção (vãos de ~5,5 m). */
function malhaPilares(p: Ponto[], vao = 5.5): Ponto[] {
  let melhor = 0, ang = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > melhor) { melhor = d; ang = Math.atan2(b.y - a.y, b.x - a.x); } }
  const c = centroide(p), cs = Math.cos(ang), sn = Math.sin(ang);
  const loc = p.map((q) => ({ x: (q.x - c.x) * cs + (q.y - c.y) * sn, y: -(q.x - c.x) * sn + (q.y - c.y) * cs }));
  const minX = Math.min(...loc.map((q) => q.x)) + 0.45, maxX = Math.max(...loc.map((q) => q.x)) - 0.45;
  const minY = Math.min(...loc.map((q) => q.y)) + 0.45, maxY = Math.max(...loc.map((q) => q.y)) - 0.45;
  const nx = Math.max(1, Math.round((maxX - minX) / vao)), ny = Math.max(1, Math.round((maxY - minY) / vao));
  const out: Ponto[] = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const lx = minX + ((maxX - minX) * i) / nx, ly = minY + ((maxY - minY) * j) / ny;
    const q = { x: c.x + lx * cs - ly * sn, y: c.y + lx * sn + ly * cs };
    if (dentro(p, q)) out.push(q);
  }
  return out;
}

const MAT_CONCRETO = () => new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.85 });
const MAT_PILAR = () => new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.8 });

function pavimentoEstrutural(n: PavimentoCenario, comNucleo: boolean): THREE.Group {
  const grupo = new THREE.Group();
  const esp = 0.25;
  // laje de piso
  const laje = new THREE.Mesh(extrudar(n.poligono, esp, n.cotaBase), MAT_CONCRETO());
  laje.castShadow = true; laje.receiveShadow = true;
  grupo.add(laje);
  grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(laje.geometry, 20), new THREE.LineBasicMaterial({ color: 0x8c8a85 })));
  // pilares
  const hP = n.altura - esp;
  const geoP = new THREE.BoxGeometry(0.4, hP, 0.4);
  for (const q of malhaPilares(n.poligono, n.uso === 'galpao' ? 7.5 : n.uso === 'casa' ? 4.2 : 5.5)) {
    const m = new THREE.Mesh(geoP, MAT_PILAR());
    m.position.set(q.x, n.cotaBase + esp + hP / 2, -q.y);
    m.castShadow = true;
    grupo.add(m);
  }
  // envelope translúcido com a cor do uso
  const env = extrudar(n.poligono, hP, n.cotaBase + esp);
  const vidro = new THREE.Mesh(env, new THREE.MeshStandardMaterial({ color: CORES_USO[n.uso] ?? 0x9ca3af, transparent: true, opacity: n.uso === 'garagem' ? 0.06 : 0.16, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide }));
  grupo.add(vidro);
  grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(env, 20), new THREE.LineBasicMaterial({ color: CORES_USO[n.uso] ?? 0x9ca3af, transparent: true, opacity: 0.85 })));
  // núcleo de circulação vertical (escada + elevador)
  if (comNucleo) {
    const c = centroide(n.poligono);
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(4.2, hP, 6.2), new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: 0.9 }));
    nucleo.position.set(c.x, n.cotaBase + esp + hP / 2, -c.y);
    nucleo.castShadow = true;
    grupo.add(nucleo);
  }
  return grupo;
}

/** Estrutura do telhado de duas águas (tesouras em linha) para casas. */
function telhadoEstrutural(p: Ponto[], cota: number) {
  const m = telhado(p, cota);
  const g = new THREE.Group();
  (m.material as THREE.MeshStandardMaterial).transparent = true;
  (m.material as THREE.MeshStandardMaterial).opacity = 0.18;
  (m.material as THREE.MeshStandardMaterial).color.set(0xb5651d);
  (m.material as THREE.MeshStandardMaterial).depthWrite = false;
  g.add(m, new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 10), new THREE.LineBasicMaterial({ color: 0x8c4a32 })));
  return g;
}

/** Telhado de duas águas sobre a projeção (casas). */
function telhado(p: Ponto[], cota: number): THREE.Mesh {
  // eixo principal = aresta mais longa
  let melhor = 0, ang = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > melhor) { melhor = d; ang = Math.atan2(b.y - a.y, b.x - a.x); } }
  const c = centroide(p), cs = Math.cos(-ang), sn = Math.sin(-ang);
  const loc = p.map((q) => ({ x: (q.x - c.x) * cs - (q.y - c.y) * sn, y: (q.x - c.x) * sn + (q.y - c.y) * cs }));
  const minX = Math.min(...loc.map((q) => q.x)) - 0.5, maxX = Math.max(...loc.map((q) => q.x)) + 0.5;
  const minY = Math.min(...loc.map((q) => q.y)) - 0.5, maxY = Math.max(...loc.map((q) => q.y)) + 0.5;
  const h = (maxY - minY) * 0.22;
  const volta = (x: number, y: number, z: number) => { const cc = Math.cos(ang), ss = Math.sin(ang); return [c.x + x * cc - y * ss, cota + z, -(c.y + x * ss + y * cc)]; };
  const v = [volta(minX, minY, 0), volta(maxX, minY, 0), volta(maxX, maxY, 0), volta(minX, maxY, 0), volta(minX, (minY + maxY) / 2, h), volta(maxX, (minY + maxY) / 2, h)];
  const idx = [0, 1, 5, 0, 5, 4, 3, 4, 5, 3, 5, 2, 0, 4, 3, 1, 2, 5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap((i) => v[i]), 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8c4a32, roughness: 0.8, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

function arvore(x: number, z: number, h: number, semente: number) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, h * 0.45, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }));
  tronco.position.set(x, h * 0.22, z); tronco.castShadow = true;
  g.add(tronco);
  const verdes = [0x4f8a3c, 0x5c9a46, 0x437a34];
  for (let i = 0; i < 3; i++) {
    const r = h * (0.26 - i * 0.03);
    const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: verdes[(i + semente) % 3], roughness: 0.95, flatShading: true }));
    copa.position.set(x + Math.sin(semente + i * 2.1) * r * 0.35, h * (0.58 + i * 0.12), z + Math.cos(semente + i * 1.7) * r * 0.35);
    copa.castShadow = true;
    g.add(copa);
  }
  return g;
}

function carro(x: number, z: number, ang: number, cor: number) {
  const g = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.75, 1.8), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, metalness: 0.4 }));
  corpo.position.y = 0.55; corpo.castShadow = true;
  const cabine = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.2, metalness: 0.6 }));
  cabine.position.set(-0.2, 1.2, 0); cabine.castShadow = true;
  g.add(corpo, cabine);
  g.position.set(x, 0, z); g.rotation.y = ang;
  return g;
}

// ---------------------------------------------------------------- cena
export type EstiloVolumetria = 'estrutural' | 'fachada';

export function criarCena(res: ResultadoEstudo, cen: Cenario, opts: { limiteAltura?: boolean; estilo?: EstiloVolumetria } = {}) {
  const estrutural = (opts.estilo ?? 'estrutural') === 'estrutural';
  const cena = new THREE.Scene();
  cena.background = texturaCeu();

  const lote = res.lote.poligono;
  const f = res.lote.frenteIndice;
  const a = lote[f], b = lote[(f + 1) % lote.length];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const fora = { x: uy, y: -ux };
  const c = centroide(lote);
  const raio = Math.max(...lote.map((q) => Math.hypot(q.x - c.x, q.y - c.y)));
  const alturaMax = cen.niveis.reduce((m, n) => Math.max(m, n.cotaBase + n.altura), 0);

  // luz
  cena.add(new THREE.HemisphereLight(0xffffff, 0xc9c2b4, 0.55));
  const sol = new THREE.DirectionalLight(0xfff3e0, 2.4);
  const dirSol = new THREE.Vector3(fora.x * 0.6 + ux * 0.8, 1.15, -(fora.y * 0.6 + uy * 0.8)).normalize();
  sol.position.set(c.x + dirSol.x * 120, dirSol.y * 120, -c.y + dirSol.z * 120);
  sol.target.position.set(c.x, 0, -c.y);
  sol.castShadow = true;
  const s = Math.max(raio, alturaMax) * 1.8 + 20;
  Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 400 });
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04; sol.shadow.radius = 4;
  cena.add(sol, sol.target);

  // chão do entorno
  const chao = new THREE.Mesh(new THREE.CircleGeometry(raio * 6 + 80, 64), new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 1 }));
  chao.rotateX(-Math.PI / 2); chao.position.set(c.x, -0.05, -c.y); chao.receiveShadow = true;
  cena.add(chao);
  cena.fog = new THREE.Fog(0xf4f1ea, raio * 4 + 60, raio * 7 + 140);

  // via, calçada, meio-fio e faixa central
  const L = Math.max(len * 6, raio * 8, 120);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const faixa = (d0: number, d1: number, l = L): Ponto[] => {
    const p = [
      { x: mid.x - ux * l / 2 + fora.x * d0, y: mid.y - uy * l / 2 + fora.y * d0 }, { x: mid.x + ux * l / 2 + fora.x * d0, y: mid.y + uy * l / 2 + fora.y * d0 },
      { x: mid.x + ux * l / 2 + fora.x * d1, y: mid.y + uy * l / 2 + fora.y * d1 }, { x: mid.x - ux * l / 2 + fora.x * d1, y: mid.y - uy * l / 2 + fora.y * d1 },
    ];
    let ar = 0; p.forEach((q, i) => { const r = p[(i + 1) % 4]; ar += q.x * r.y - r.x * q.y; });
    return ar < 0 ? p.reverse() : p;
  };
  const calc = new THREE.MeshStandardMaterial({ color: 0xd7d2c8, roughness: 0.95 });
  cena.add(plano(faixa(0, 3), 0.12, calc));
  cena.add(plano(faixa(14.6, 17.6), 0.12, calc));
  cena.add(plano(faixa(3, 14.6), 0.02, new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.9 })));
  for (let k = -8; k <= 8; k++) {
    const p0 = { x: mid.x + ux * k * 6, y: mid.y + uy * k * 6 };
    const tr: Ponto[] = [
      { x: p0.x + fora.x * 8.7, y: p0.y + fora.y * 8.7 }, { x: p0.x + ux * 3 + fora.x * 8.7, y: p0.y + uy * 3 + fora.y * 8.7 },
      { x: p0.x + ux * 3 + fora.x * 8.9, y: p0.y + uy * 3 + fora.y * 8.9 }, { x: p0.x + fora.x * 8.9, y: p0.y + fora.y * 8.9 },
    ];
    let ar = 0; tr.forEach((q, i) => { const r = tr[(i + 1) % 4]; ar += q.x * r.y - r.x * q.y; });
    cena.add(plano(ar < 0 ? tr.reverse() : tr, 0.03, new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })));
  }

  // entorno real (Geoportal): divisas dos lotes vizinhos e edificações do cadastro como volumes de maquete
  if (res.entorno) {
    const matLoteViz = new THREE.MeshStandardMaterial({ color: 0xe2e6da, roughness: 1 });
    for (const lv of res.entorno.lotes) {
      if (lv.length < 3) continue;
      let ar = 0; lv.forEach((q, i) => { const r = lv[(i + 1) % lv.length]; ar += q.x * r.y - r.x * q.y; });
      const pts = ar < 0 ? lv.slice().reverse() : lv;
      cena.add(plano(pts, 0.015, matLoteViz));
      cena.add(linhaPoligono(pts, 0.03, 0xb7bdae));
    }
    const matMaquete = new THREE.MeshStandardMaterial({ color: 0xfafaf7, roughness: 0.85 });
    for (const ed of res.entorno.edificacoes) {
      if (ed.poligono.length < 3) continue;
      let ar = 0; ed.poligono.forEach((q, i) => { const r = ed.poligono[(i + 1) % ed.poligono.length]; ar += q.x * r.y - r.x * q.y; });
      const pts = ar < 0 ? ed.poligono.slice().reverse() : ed.poligono;
      const m = new THREE.Mesh(extrudar(pts, ed.altura, 0), matMaquete);
      m.castShadow = true; m.receiveShadow = true;
      cena.add(m);
      cena.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), new THREE.LineBasicMaterial({ color: 0xb9b9b2 })));
    }
  }

  // lote (grama), contorno, área edificável
  cena.add(plano(lote, 0.06, new THREE.MeshStandardMaterial({ map: texturaGrama(), roughness: 1 })));
  cena.add(linhaPoligono(lote, 0.1, 0x2e6b2a));
  const edif = recuarPoligono(lote, lote.map((_, i) => (i === f ? cen.afastamentoFrontal || 4 : 1.5)));
  if (edif.length) cena.add(linhaPoligono(edif, 0.11, 0x2563eb, true));

  // edificação
  const ultimo = cen.niveis[cen.niveis.length - 1];
  if (estrutural) {
    const comNucleo = cen.pavimentos >= 3 && cen.tipologia !== 'galpao';
    for (const n of cen.niveis) cena.add(pavimentoEstrutural(n, comNucleo));
    if (ultimo) {
      // laje de cobertura
      const cob = new THREE.Mesh(extrudar(ultimo.poligono, 0.25, ultimo.cotaBase + ultimo.altura - 0.01), MAT_CONCRETO());
      cob.castShadow = true; cena.add(cob);
      cena.add(new THREE.LineSegments(new THREE.EdgesGeometry(cob.geometry, 20), new THREE.LineBasicMaterial({ color: 0x8c8a85 })));
      if (ultimo.uso === 'casa' || ultimo.uso === 'galpao') cena.add(telhadoEstrutural(ultimo.poligono, ultimo.cotaBase + ultimo.altura + 0.24));
    }
  } else for (const n of cen.niveis) cena.add(pavimento(n));
  if (!estrutural && ultimo && (ultimo.uso === 'casa')) cena.add(telhado(ultimo.poligono, ultimo.cotaBase + ultimo.altura));
  else if (!estrutural && ultimo && ultimo.uso === 'residencial' && cen.pavimentos >= 3) {
    // platibanda e casa de máquinas
    const cm = recuarPoligono(ultimo.poligono, ultimo.poligono.map(() => 0.5));
    if (cm.length) {
      const k = 0.18, cc = centroide(cm);
      const peq = cm.map((q) => ({ x: cc.x + (q.x - cc.x) * k, y: cc.y + (q.y - cc.y) * k * 2.2 }));
      const m = new THREE.Mesh(extrudar(peq, 2.6, ultimo.cotaBase + ultimo.altura), new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: 0.9 }));
      m.castShadow = true; cena.add(m);
    }
  }
  // limite de altura
  if (opts.limiteAltura && cen.pavimentos > 0 && res.zonaPrincipal.alturaFachada && edif.length) {
    const hMax = res.zonaPrincipal.alturaFachada + Math.max(0, cen.pavimentos - res.zonaPrincipal.pavimentos) * 3.6;
    cena.add(linhaPoligono(edif, hMax, 0xdc2626, true));
  }

  // arborização e carros
  for (let i = -4; i <= 4; i++) {
    const p = { x: mid.x + ux * i * 8.5 + fora.x * 1.6, y: mid.y + uy * i * 8.5 + fora.y * 1.6 };
    cena.add(arvore(p.x, -p.y, 5 + ((i + 9) % 3) * 0.8, i + 9));
    const q = { x: mid.x + ux * i * 8.5 + fora.x * 16.1, y: mid.y + uy * i * 8.5 + fora.y * 16.1 };
    cena.add(arvore(q.x, -q.y, 5.5 + ((i + 10) % 3) * 0.7, i + 4));
  }
  const angVia = Math.atan2(-uy, ux);
  cena.add(carro(mid.x - ux * 12 + fora.x * 6, -(mid.y - uy * 12 + fora.y * 6), angVia, 0xb8c4cf));
  cena.add(carro(mid.x + ux * 18 + fora.x * 11.5, -(mid.y + uy * 18 + fora.y * 11.5), angVia + Math.PI, 0x7a1f2b));

  return {
    cena, centro: new THREE.Vector3(c.x, alturaMax / 3, -c.y), raio: Math.max(raio, alturaMax * 0.8),
    frenteDir: new THREE.Vector3(fora.x, 0, -fora.y).normalize(), alturaMax,
  };
}

function renderizador(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

function aplicarAmbiente(r: THREE.WebGLRenderer, cena: THREE.Scene) {
  const pm = new THREE.PMREMGenerator(r);
  cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.55;
  pm.dispose();
}

export type VistaRender = 'iso' | 'topo' | 'perspectiva';

/** Renderiza uma imagem (dataURL JPEG) do cenário. */
export function imagemVolumetria(res: ResultadoEstudo, cen: Cenario, largura = 1600, altura = 1000, vista: VistaRender = 'iso', estilo: EstiloVolumetria = 'estrutural'): string {
  const { cena, centro, raio, frenteDir, alturaMax } = criarCena(res, cen, { limiteAltura: false, estilo });
  const canvas = document.createElement('canvas');
  canvas.width = largura; canvas.height = altura;
  const r = renderizador(canvas);
  r.setPixelRatio(1);
  r.setSize(largura, altura, false);
  aplicarAmbiente(r, cena);
  const asp = largura / altura;
  const lado = new THREE.Vector3(-frenteDir.z, 0, frenteDir.x);
  let cam: THREE.Camera;
  if (vista === 'topo') {
    const s = raio * 1.3;
    const o = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, -1000, 1000);
    o.position.set(centro.x, 300, centro.z); o.up.copy(frenteDir.clone().negate()); o.lookAt(centro.x, 0, centro.z);
    cam = o;
  } else if (vista === 'perspectiva') {
    const p = new THREE.PerspectiveCamera(34, asp, 0.5, 3000);
    const dist = Math.max(raio * 2.3, alturaMax * 2.4, 45);
    p.position.copy(centro.clone().add(frenteDir.clone().multiplyScalar(dist)).add(lado.clone().multiplyScalar(dist * 0.75)));
    p.position.y = Math.max(10, alturaMax * 0.95);
    p.lookAt(centro.x, alturaMax * 0.38, centro.z);
    cam = p;
  } else {
    const s = Math.max(raio * 0.98, alturaMax * 0.85);
    const alvo = centro.clone().add(frenteDir.clone().multiplyScalar(raio * 0.12));
    const o = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, -1000, 1000);
    o.position.copy(alvo.clone().add(frenteDir.clone().multiplyScalar(60)).add(lado.multiplyScalar(48)).add(new THREE.Vector3(0, 52, 0)));
    o.lookAt(alvo);
    cam = o;
  }
  r.render(cena, cam);
  const url = canvas.toDataURL('image/jpeg', 0.9);
  r.dispose();
  cena.traverse((o: any) => { o.geometry?.dispose?.(); });
  return url;
}

/** Visualizador interativo (girar, aproximar). Retorna função para destruir. */
export function montarVisualizador(el: HTMLElement, res: ResultadoEstudo, cen: Cenario, estilo: EstiloVolumetria = 'estrutural'): () => void {
  const { cena, centro, raio, frenteDir, alturaMax } = criarCena(res, cen, { estilo });
  const w = el.clientWidth || 800, h = el.clientHeight || 500;
  const r = renderizador();
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  r.setSize(w, h);
  aplicarAmbiente(r, cena);
  el.innerHTML = '';
  el.appendChild(r.domElement);
  const cam = new THREE.PerspectiveCamera(38, w / h, 0.5, 3000);
  const lado = new THREE.Vector3(-frenteDir.z, 0, frenteDir.x);
  const dist = Math.max(raio * 2.2, alturaMax * 2, 40);
  cam.position.copy(centro.clone().add(frenteDir.clone().multiplyScalar(dist)).add(lado.multiplyScalar(dist * 0.6)).add(new THREE.Vector3(0, dist * 0.55, 0)));
  const ctl = new OrbitControls(cam, r.domElement);
  ctl.target.copy(centro);
  ctl.enableDamping = true;
  ctl.maxPolarAngle = Math.PI / 2.05;
  let ativo = true;
  const loop = () => { if (!ativo) return; ctl.update(); r.render(cena, cam); requestAnimationFrame(loop); };
  loop();
  const onResize = () => { const W = el.clientWidth, H = el.clientHeight; cam.aspect = W / H; cam.updateProjectionMatrix(); r.setSize(W, H); };
  window.addEventListener('resize', onResize);
  return () => { ativo = false; window.removeEventListener('resize', onResize); ctl.dispose(); r.dispose(); el.innerHTML = ''; };
}
