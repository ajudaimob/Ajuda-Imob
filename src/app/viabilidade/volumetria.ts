// Volumetria 3D (Three.js): cena do lote + edificação por pavimento, interativa ou como imagem para o PDF.
// Renderização com iluminação de ambiente, sombras suaves e fachadas texturizadas por uso.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { centroide, recuarPoligono } from './geometria';
import type { Cenario, PavimentoCenario, Ponto, ResultadoEstudo } from './tipos';
import { fotoDoEstudo } from './satelite';

export const CORES_USO: Record<string, number> = {
  garagem: 0x9aa3ad, comercial: 0xd99a3e, residencial: 0x6d5bd0, casa: 0xe8dcc8, galpao: 0x5b8f88, lazer: 0x2f9e6e, tecnico: 0x8b8f97,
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
const MAT_PILAR = () => new THREE.MeshStandardMaterial({ color: 0xb9b5ad, roughness: 0.8 });

function pavimentoEstrutural(n: PavimentoCenario, comNucleo: boolean): THREE.Group {
  const grupo = new THREE.Group();
  const esp = 0.25;
  // laje de piso
  const laje = new THREE.Mesh(extrudar(n.poligono, esp, n.cotaBase), MAT_CONCRETO());
  laje.castShadow = true; laje.receiveShadow = true;
  grupo.add(laje);
  grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(laje.geometry, 20), new THREE.LineBasicMaterial({ color: 0x55534f })));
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
  const vidro = new THREE.Mesh(env, new THREE.MeshStandardMaterial({ color: CORES_USO[n.uso] ?? 0x9ca3af, transparent: true, opacity: n.uso === 'garagem' ? 0.10 : 0.32, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide }));
  grupo.add(vidro);
  grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(env, 20), new THREE.LineBasicMaterial({ color: CORES_USO[n.uso] ?? 0x9ca3af, transparent: true, opacity: 0.85 })));
  // núcleo de circulação vertical (escada + elevador)
  if (comNucleo) {
    const c = centroide(n.poligono);
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(4.2, hP, 6.2), new THREE.MeshStandardMaterial({ color: 0x9d998f, roughness: 0.9 }));
    nucleo.position.set(c.x, n.cotaBase + esp + hP / 2, -c.y);
    nucleo.castShadow = true;
    grupo.add(nucleo);
  }
  return grupo;
}

// ---------------------------------------------------------------- estilo arquitetônico (apresentação)
// Edifício com estrutura aparente (lajes e pilares) e fachada real por uso: pele de vidro com caixilhos e
// brises de madeira (residencial), vitrine com marquise (comercial), brises horizontais (garagem).
const VIDRO = () => new THREE.MeshPhysicalMaterial({ color: 0x8fa6b8, metalness: 0.15, roughness: 0.06, transparent: true, opacity: 0.55, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false });
const VIDRO_LOJA = () => new THREE.MeshPhysicalMaterial({ color: 0xb7c6cf, emissive: 0x6b4a1c, emissiveIntensity: 0.22, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.5, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false });
const CAIXILHO = () => new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.45, metalness: 0.6 });
const MADEIRA = () => new THREE.MeshStandardMaterial({ color: 0xa27a52, roughness: 0.7 });
const BRISE_GAR = () => new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.6, metalness: 0.2 });
const LAJE_ARQ = () => new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.8 });

function sentidoAntiHorario(p: Ponto[]) { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q.x * r.y - r.x * q.y; }); return a > 0 ? p : p.slice().reverse(); }

/** Percorre as arestas com direção e normal externa (plano x,y do estudo). */
function arestas(p: Ponto[]) {
  const q = sentidoAntiHorario(p);
  return q.map((a, i) => {
    const b = q[(i + 1) % q.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    return { a, b, len, u, n: { x: u.y, y: -u.x }, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }).filter((e) => e.len > 0.6);
}

/** Instancia caixas (largura ao longo da aresta, altura, profundidade na normal). */
class Caixas {
  private itens: { x: number; y: number; z: number; ang: number; w: number; h: number; d: number }[] = [];
  constructor(private mat: THREE.Material, private sombra = true) {}
  add(px: number, py: number, cota: number, ang: number, w: number, h: number, d: number) { this.itens.push({ x: px, y: cota + h / 2, z: -py, ang, w, h, d }); }
  malha() {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mat, Math.max(1, this.itens.length));
    const o = new THREE.Object3D();
    this.itens.forEach((it, i) => { o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.ang, 0); o.scale.set(it.w, it.h, it.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.count = this.itens.length;
    m.castShadow = this.sombra; m.receiveShadow = true;
    return m;
  }
}

function painelVidro(e: ReturnType<typeof arestas>[number], cota: number, h: number, recuo: number, mat: THREE.Material) {
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(e.len, h), mat);
  const cx = (e.a.x + e.b.x) / 2 - e.n.x * recuo, cy = (e.a.y + e.b.y) / 2 - e.n.y * recuo;
  pl.position.set(cx, cota + h / 2, -cy);
  pl.rotation.y = e.ang;
  return pl;
}

function pavimentoArquitetonico(n: PavimentoCenario, opts: { comNucleo: boolean; frente: { x: number; y: number }; ultimo: boolean; primeiro: boolean }): THREE.Group {
  const grupo = new THREE.Group();
  const esp = 0.3;
  const hP = n.altura - esp;
  const base = n.cotaBase + esp;
  // laje com borda saliente (friso branco que marca cada pavimento)
  const borda = recuarPoligono(n.poligono, n.poligono.map(() => -0.12));
  const laje = new THREE.Mesh(extrudar(borda.length ? borda : n.poligono, esp, n.cotaBase), LAJE_ARQ());
  laje.castShadow = true; laje.receiveShadow = true;
  grupo.add(laje);
  grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(laje.geometry, 25), new THREE.LineBasicMaterial({ color: 0x9a968e })));
  // pilares (estrutura aparente atrás do vidro)
  const pil = new Caixas(MAT_PILAR());
  for (const q of malhaPilares(n.poligono, n.uso === 'galpao' ? 7.5 : 5.5)) pil.add(q.x, q.y, base, 0, 0.4, hP, 0.4);
  grupo.add(pil.malha());
  // miolo escuro para dar profundidade ao vidro
  const miolo = recuarPoligono(n.poligono, n.poligono.map(() => 1.2));
  if (miolo.length && n.uso !== 'garagem') {
    const m = new THREE.Mesh(extrudar(miolo, 0.02, base), new THREE.MeshStandardMaterial({ color: n.uso === 'comercial' ? 0xd9c7a8 : 0xcfcac2, roughness: 1 }));
    m.receiveShadow = true; grupo.add(m);
  }
  if (opts.comNucleo) {
    const c = centroide(n.poligono);
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(4.2, hP, 6.2), new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.9 }));
    nucleo.position.set(c.x, base + hP / 2, -c.y); nucleo.castShadow = true; nucleo.receiveShadow = true;
    grupo.add(nucleo);
  }
  const ars = arestas(n.poligono);
  const caix = new Caixas(CAIXILHO(), false), mad = new Caixas(MADEIRA()), brise = new Caixas(BRISE_GAR()), branco = new Caixas(LAJE_ARQ());
  for (const e of ars) {
    const mod = n.uso === 'comercial' ? 3 : 1.6;
    const nMod = Math.max(1, Math.round(e.len / mod));
    const at = (t: number, off: number) => ({ x: e.a.x + e.u.x * t + e.n.x * off, y: e.a.y + e.u.y * t + e.n.y * off });
    const voltadaFrente = e.n.x * opts.frente.x + e.n.y * opts.frente.y > 0.55;
    if (n.uso === 'garagem') {
      grupo.add(painelVidro(e, base, hP, 0.6, new THREE.MeshStandardMaterial({ color: 0x6a6d72, roughness: 1, side: THREE.DoubleSide })));
      for (let y = 0.15; y < hP - 0.05; y += 0.3) { const c = at(e.len / 2, -0.02); brise.add(c.x, c.y, base + y, e.ang, e.len, 0.07, 0.22); }
      continue;
    }
    // pele de vidro e caixilhos
    grupo.add(painelVidro(e, base, hP, 0.1, n.uso === 'comercial' ? VIDRO_LOJA() : VIDRO()));
    for (let k = 0; k <= nMod; k++) { const c = at((e.len * k) / nMod, -0.08); caix.add(c.x, c.y, base, e.ang, 0.07, hP, 0.12); }
    const cm = at(e.len / 2, -0.08);
    caix.add(cm.x, cm.y, base + hP - 0.06, e.ang, e.len, 0.06, 0.1);
    if (n.uso === 'residencial') {
      caix.add(cm.x, cm.y, base + 1.05, e.ang, e.len, 0.05, 0.1); // guarda-corpo
      // brises verticais de madeira em ritmo de 3,2 m (só em fachadas com mais de 6 m)
      if (e.len > 6) for (let t = 1.6; t < e.len - 0.8; t += 3.2) { const c = at(t, 0.2); mad.add(c.x, c.y, base, e.ang, 0.14, hP, 0.45); }
    }
    if (n.uso === 'comercial' && opts.primeiro && voltadaFrente) {
      // marquise sobre as vitrines
      const c = at(e.len / 2, 0.9);
      branco.add(c.x, c.y, base + Math.min(3.4, hP - 0.4), e.ang, e.len + 0.4, 0.18, 1.8);
    }
  }
  for (const c of [caix, mad, brise, branco]) grupo.add(c.malha());
  // cobertura: platibanda e casa de máquinas
  if (opts.ultimo && n.uso !== 'casa' && n.uso !== 'galpao') {
    const topo = n.cotaBase + n.altura;
    const cob = new THREE.Mesh(extrudar(borda.length ? borda : n.poligono, esp, topo), LAJE_ARQ());
    cob.castShadow = true; cob.receiveShadow = true; grupo.add(cob);
    const ext = borda.length ? borda : n.poligono, int = recuarPoligono(ext, ext.map(() => 0.2));
    if (int.length) {
      const s = forma(sentidoAntiHorario(ext)); s.holes.push(new THREE.Path(sentidoAntiHorario(int).slice().reverse().map((q) => new THREE.Vector2(q.x, q.y))));
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, topo + esp, 0);
      const pl = new THREE.Mesh(g, LAJE_ARQ()); pl.castShadow = true; pl.receiveShadow = true; grupo.add(pl);
      grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x9a968e })));
    }
    if (opts.comNucleo) {
      const c = centroide(n.poligono);
      const cm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3, 6.6), LAJE_ARQ());
      cm.position.set(c.x, topo + esp + 1.5, -c.y); cm.castShadow = true; cm.receiveShadow = true; grupo.add(cm);
      const eq = new Caixas(new THREE.MeshStandardMaterial({ color: 0xbdbab3, roughness: 0.6, metalness: 0.3 }));
      for (const [dx, dy] of [[5, 2], [5, -2], [-5.2, 1.5]]) if (dentro(int.length ? int : n.poligono, { x: c.x + dx, y: c.y + dy })) eq.add(c.x + dx, c.y + dy, topo + esp, 0, 1.6, 1.1, 1.2);
      grupo.add(eq.malha());
    }
  }
  return grupo;
}

function texturaCeu() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#c9dbea'); gr.addColorStop(0.55, '#e9eff3'); gr.addColorStop(1, '#f7f4ee');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
function telhado(p: Ponto[], cota: number, inclinacao = 0.22, cor = 0x8c4a32, metal = 0): THREE.Mesh {
  // eixo principal = aresta mais longa
  let melhor = 0, ang = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > melhor) { melhor = d; ang = Math.atan2(b.y - a.y, b.x - a.x); } }
  const c = centroide(p), cs = Math.cos(-ang), sn = Math.sin(-ang);
  const loc = p.map((q) => ({ x: (q.x - c.x) * cs - (q.y - c.y) * sn, y: (q.x - c.x) * sn + (q.y - c.y) * cs }));
  const minX = Math.min(...loc.map((q) => q.x)) - 0.5, maxX = Math.max(...loc.map((q) => q.x)) + 0.5;
  const minY = Math.min(...loc.map((q) => q.y)) - 0.5, maxY = Math.max(...loc.map((q) => q.y)) + 0.5;
  const h = (maxY - minY) * inclinacao;
  const volta = (x: number, y: number, z: number) => { const cc = Math.cos(ang), ss = Math.sin(ang); return [c.x + x * cc - y * ss, cota + z, -(c.y + x * ss + y * cc)]; };
  const v = [volta(minX, minY, 0), volta(maxX, minY, 0), volta(maxX, maxY, 0), volta(minX, maxY, 0), volta(minX, (minY + maxY) / 2, h), volta(maxX, (minY + maxY) / 2, h)];
  const idx = [0, 1, 5, 0, 5, 4, 3, 4, 5, 3, 5, 2, 0, 4, 3, 1, 2, 5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap((i) => v[i]), 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: cor, roughness: metal ? 0.35 : 0.8, metalness: metal, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

export type EstiloVolumetria = 'estrutural' | 'fachada';

/** Árvore abstrata de maquete (copa branca), padrão de diagramas de arquitetura. */
function arvoreMaquete(x: number, z: number, h: number) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h * 0.5, 6), new THREE.MeshStandardMaterial({ color: 0xbfbcb5, roughness: 1 }));
  tronco.position.set(x, h * 0.25, z); tronco.castShadow = true;
  const copa = new THREE.Mesh(new THREE.SphereGeometry(h * 0.3, 28, 20), new THREE.MeshStandardMaterial({ color: 0xe3eadb, roughness: 0.95 }));
  copa.position.set(x, h * 0.66, z); copa.castShadow = true; copa.receiveShadow = true;
  g.add(tronco, copa);
  return g;
}

function ccw(p: Ponto[]) { let ar = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; ar += q.x * r.y - r.x * q.y; }); return ar < 0 ? p.slice().reverse() : p; }

export function criarCena(res: ResultadoEstudo, cen: Cenario, opts: { limiteAltura?: boolean; estilo?: EstiloVolumetria; envelope?: boolean } = {}) {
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
  const hEnvelope = cen.pavimentos > 0 ? res.zonaPrincipal.alturaFachada + Math.max(0, cen.pavimentos - res.zonaPrincipal.pavimentos) * 3.6 : 0;

  // luz suave de estúdio + sol para sombras
  cena.add(new THREE.HemisphereLight(0xe8f0ff, 0xd8cfc0, 0.6));
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.6);
  const dirSol = new THREE.Vector3(fora.x * 0.5 + ux * 0.9, 1.25, -(fora.y * 0.5 + uy * 0.9)).normalize();
  sol.position.set(c.x + dirSol.x * 140, dirSol.y * 140, -c.y + dirSol.z * 140);
  sol.target.position.set(c.x, 0, -c.y);
  sol.castShadow = true;
  const s = Math.max(raio, alturaMax, hEnvelope) * 2 + 30;
  Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 500 });
  sol.shadow.mapSize.set(4096, 4096);
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.03; sol.shadow.radius = 6;
  cena.add(sol, sol.target);

  // base de maquete (com foto de satélite do local, quando o lote veio do mapa)
  const foto = fotoDoEstudo(res);
  const chao = new THREE.Mesh(new THREE.CircleGeometry(raio * 7 + 120, 72), new THREE.MeshStandardMaterial({ color: foto ? 0xd9dbd4 : 0xefeeea, roughness: 1 }));
  chao.rotateX(-Math.PI / 2); chao.position.set(c.x, -0.08, -c.y); chao.receiveShadow = true;
  cena.add(chao);
  if (foto) {
    const tex = new THREE.CanvasTexture(foto.imagem);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ladoFoto = foto.meiaLargura * 2;
    const solo = new THREE.Mesh(new THREE.PlaneGeometry(ladoFoto, ladoFoto), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    solo.rotateX(-Math.PI / 2); solo.position.set(0, -0.04, 0); solo.receiveShadow = true;
    cena.add(solo);
  }
  cena.fog = new THREE.Fog(0xf6f6f4, raio * 4 + 70, raio * 7 + 150);

  // via em tom neutro, calçadas elevadas, faixa central tracejada
  const L = Math.max(len * 7, raio * 9, 140);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const faixa = (d0: number, d1: number, l = L): Ponto[] => ccw([
    { x: mid.x - ux * l / 2 + fora.x * d0, y: mid.y - uy * l / 2 + fora.y * d0 }, { x: mid.x + ux * l / 2 + fora.x * d0, y: mid.y + uy * l / 2 + fora.y * d0 },
    { x: mid.x + ux * l / 2 + fora.x * d1, y: mid.y + uy * l / 2 + fora.y * d1 }, { x: mid.x - ux * l / 2 + fora.x * d1, y: mid.y - uy * l / 2 + fora.y * d1 },
  ]);
  const calcada = new THREE.MeshStandardMaterial({ color: 0xfbfbf9, roughness: 1 });
  if (!foto) for (const [d0, d1] of [[0, 3], [14.6, 17.6]] as const) {
    const m = new THREE.Mesh(extrudar(faixa(d0, d1), 0.15, 0), calcada); m.receiveShadow = true; cena.add(m);
  }
  if (!foto) cena.add(plano(faixa(3, 14.6), 0.01, new THREE.MeshStandardMaterial({ color: 0xc4c4c0, roughness: 1 })));
  if (!foto) for (let k = -10; k <= 10; k++) {
    const p0 = { x: mid.x + ux * k * 6, y: mid.y + uy * k * 6 };
    cena.add(plano(ccw([
      { x: p0.x + fora.x * 8.72, y: p0.y + fora.y * 8.72 }, { x: p0.x + ux * 3 + fora.x * 8.72, y: p0.y + uy * 3 + fora.y * 8.72 },
      { x: p0.x + ux * 3 + fora.x * 8.88, y: p0.y + uy * 3 + fora.y * 8.88 }, { x: p0.x + fora.x * 8.88, y: p0.y + fora.y * 8.88 },
    ]), 0.02, new THREE.MeshBasicMaterial({ color: 0xffffff })));
  }

  // entorno real (Geoportal) em branco
  if (res.entorno) {
    const matLoteViz = new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 1 });
    for (const lv of res.entorno.lotes) {
      if (lv.length < 3) continue;
      const pts = ccw(lv);
      if (!foto) cena.add(plano(pts, 0.015, matLoteViz));
      cena.add(linhaPoligono(pts, 0.03, foto ? 0xffffff : 0xc9c7c0));
    }
    const matMaquete = foto ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    for (const ed of res.entorno.edificacoes) {
      if (ed.poligono.length < 3) continue;
      const m = new THREE.Mesh(extrudar(ccw(ed.poligono), ed.altura, 0), matMaquete);
      m.castShadow = true; m.receiveShadow = true;
      cena.add(m);
      cena.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), new THREE.LineBasicMaterial({ color: 0xa8a6a0 })));
    }
  }

  // lote: base levemente elevada, verde-acinzentado discreto, divisa marcada
  const base = new THREE.Mesh(extrudar(lote, 0.12, 0), foto ? new THREE.MeshStandardMaterial({ color: 0xdfe6d3, roughness: 1, transparent: true, opacity: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xdfe6d3, roughness: 1 }));
  base.receiveShadow = true; cena.add(base);
  cena.add(linhaPoligono(lote, 0.14, foto ? 0xfacc15 : 0x3f6b35));
  const edif = recuarPoligono(lote, lote.map((_, i) => ((res.lote.frentes ?? [f]).includes(i) ? cen.afastamentoFrontal || 4 : 1.5)));
  if (edif.length) cena.add(linhaPoligono(edif, 0.15, 0x2563eb, true));

  // envelope legal máximo (recuos + altura com incentivos)
  if (opts.envelope !== false && hEnvelope > 0 && cen.pavimentos >= 2) {
    const latSup = Math.max(3, hEnvelope / 7);
    const env = recuarPoligono(lote, lote.map((_, i) => ((res.lote.frentes ?? [f]).includes(i) ? cen.afastamentoFrontal || 4 : latSup)));
    if (env.length) {
      const g = extrudar(env, hEnvelope, 0.12);
      cena.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide })));
      const ar = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), new THREE.LineDashedMaterial({ color: 0x2563eb, dashSize: 0.8, gapSize: 0.5, transparent: true, opacity: 0.7 }));
      ar.computeLineDistances(); cena.add(ar);
    }
  }

  // edificação
  const ultimo = cen.niveis[cen.niveis.length - 1];
  if (estrutural) {
    const comNucleo = cen.pavimentos >= 3 && cen.tipologia !== 'galpao';
    const frente2d = { x: fora.x, y: fora.y };
    const vertical = cen.niveis.length >= 2 && !['casa', 'galpao'].includes(ultimo?.uso || '');
    cen.niveis.forEach((n, i) => cena.add(n.uso === 'casa' || n.uso === 'galpao' ? pavimento(n)
      : vertical || n.uso !== 'residencial' ? pavimentoArquitetonico(n, { comNucleo, frente: frente2d, primeiro: i === 0, ultimo: i === cen.niveis.length - 1 })
      : pavimentoEstrutural(n, comNucleo)));
    if (ultimo && !(vertical || ultimo.uso !== 'residencial') || ultimo?.uso === 'casa' || ultimo?.uso === 'galpao') {
      const cob = new THREE.Mesh(extrudar(ultimo.poligono, 0.25, ultimo.cotaBase + ultimo.altura - 0.01), MAT_CONCRETO());
      cob.castShadow = true; cob.receiveShadow = true; cena.add(cob);
      cena.add(new THREE.LineSegments(new THREE.EdgesGeometry(cob.geometry, 20), new THREE.LineBasicMaterial({ color: 0x55534f })));
      if (ultimo.uso === 'casa' || ultimo.uso === 'galpao') {
        const tel = ultimo.uso === 'casa' ? telhado(ultimo.poligono, ultimo.cotaBase + ultimo.altura + 0.24, 0.2, 0xb4643c) : telhado(ultimo.poligono, ultimo.cotaBase + ultimo.altura + 0.24, 0.08, 0xd2d6d9, 0.45);
        tel.receiveShadow = true; cena.add(tel, new THREE.LineSegments(new THREE.EdgesGeometry(tel.geometry, 10), new THREE.LineBasicMaterial({ color: ultimo.uso === 'casa' ? 0x7a3f24 : 0x8f959a })));
      }
    }
  } else for (const n of cen.niveis) cena.add(pavimento(n));
  if (!estrutural && ultimo && (ultimo.uso === 'casa')) cena.add(telhado(ultimo.poligono, ultimo.cotaBase + ultimo.altura));

  // arborização abstrata nas calçadas
  for (let i = -5; i <= 5; i++) {
    const p = { x: mid.x + ux * i * 9 + fora.x * 1.5, y: mid.y + uy * i * 9 + fora.y * 1.5 };
    cena.add(arvoreMaquete(p.x, -p.y, 4.2 + ((i * 7 + 11) % 5) * 0.35));
    const q = { x: mid.x + ux * (i * 9 + 4.5) + fora.x * 16.1, y: mid.y + uy * (i * 9 + 4.5) + fora.y * 16.1 };
    cena.add(arvoreMaquete(q.x, -q.y, 4.0 + ((i * 3 + 5) % 5) * 0.35));
  }

  return {
    cena, centro: new THREE.Vector3(c.x, alturaMax / 3, -c.y), raio: Math.max(raio, alturaMax * 0.8),
    frenteDir: new THREE.Vector3(fora.x, 0, -fora.y).normalize(), alturaMax, hEnvelope,
  };
}

function renderizador(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.92;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

function aplicarAmbiente(r: THREE.WebGLRenderer, cena: THREE.Scene) {
  const pm = new THREE.PMREMGenerator(r);
  cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.35;
  pm.dispose();
}

export type VistaRender = 'iso' | 'topo' | 'perspectiva';

/** Agrupa pavimentos consecutivos de mesmo uso e área para as anotações. */
function gruposPavimentos(cen: Cenario) {
  const g: { de: number; ate: number; uso: string; area: number; cotaMeio: number; nivel: PavimentoCenario }[] = [];
  cen.niveis.forEach((n, i) => {
    const ult = g[g.length - 1];
    if (ult && ult.uso === n.uso && Math.abs(ult.area - n.areaPiso) < 1) { ult.ate = i; ult.cotaMeio = (cen.niveis[ult.de].cotaBase + n.cotaBase + n.altura) / 2; }
    else g.push({ de: i, ate: i, uso: n.uso, area: n.areaPiso, cotaMeio: n.cotaBase + n.altura / 2, nivel: n });
  });
  return g;
}
const NOME_USO: Record<string, string> = { garagem: 'Garagem', comercial: 'Comercial', residencial: 'Residencial', casa: 'Residencial', galpao: 'Galpão', lazer: 'Lazer (cobertura)', tecnico: 'Barrilete e caixa d’água' };
const corCss = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Renderiza uma imagem (dataURL JPEG) do cenário, com oclusão ambiente e anotações técnicas. */
export function imagemVolumetria(res: ResultadoEstudo, cen: Cenario, largura = 1600, altura = 1000, vista: VistaRender = 'iso', estilo: EstiloVolumetria = 'estrutural', anotar = vista === 'iso'): string {
  const { cena, centro, raio, frenteDir, alturaMax, hEnvelope } = criarCena(res, cen, { limiteAltura: false, estilo, envelope: vista !== 'perspectiva' });
  const canvas = document.createElement('canvas');
  canvas.width = largura; canvas.height = altura;
  const r = renderizador(canvas);
  r.setPixelRatio(1);
  r.setSize(largura, altura, false);
  aplicarAmbiente(r, cena);
  const asp = largura / altura;
  const lado = new THREE.Vector3(-frenteDir.z, 0, frenteDir.x);
  // reserva a faixa direita da imagem para as anotações
    let cam: THREE.Camera;
  if (vista === 'topo') {
    const s = raio * 1.3;
    const o = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, -1000, 1000);
    o.position.set(centro.x, 300, centro.z); o.up.copy(frenteDir.clone().negate()); o.lookAt(centro.x, 0, centro.z);
    cam = o;
  } else if (vista === 'perspectiva') {
    const p = new THREE.PerspectiveCamera(32, asp, 0.5, 3000);
    const dist = Math.max(raio * 2.4, alturaMax * 2.5, 48);
    p.position.copy(centro.clone().add(frenteDir.clone().multiplyScalar(dist)).add(lado.clone().multiplyScalar(dist * 0.75)));
    p.position.y = Math.max(12, alturaMax * 1.1);
    p.lookAt(centro.x, alturaMax * 0.36, centro.z);
    cam = p;
  } else {
    const h = Math.max(alturaMax, hEnvelope);
    const s = Math.max(raio * 0.95, h * 0.95);
    const alvo = centro.clone().add(frenteDir.clone().multiplyScalar(raio * 0.1));
    const o = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, -1000, 1000);
    o.position.copy(alvo.clone().add(frenteDir.clone().multiplyScalar(60)).add(lado.clone().multiplyScalar(48)).add(new THREE.Vector3(0, 55, 0)));
    o.lookAt(alvo);
    o.updateMatrixWorld();
    // enquadramento automático: lote + volume + envelope, com faixa à direita para as anotações
    const pts: THREE.Vector3[] = [];
    for (const q of res.lote.poligono) for (const y of [0, h]) pts.push(new THREE.Vector3(q.x, y, -q.y).applyMatrix4(o.matrixWorldInverse));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const v of pts) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const fracL = anotar ? 0.66 : 0.9;   // fração da largura ocupada pelo modelo
    let w = (x1 - x0) / fracL, hh = (y1 - y0) / 0.8;
    if (w / hh > asp) hh = w / asp; else w = hh * asp;
    const cx = anotar ? x0 - w * 0.05 : (x0 + x1) / 2 - w / 2, cy = (y0 + y1) / 2;
    o.left = cx; o.right = o.left + w; o.top = cy + hh / 2; o.bottom = cy - hh / 2;
    o.updateProjectionMatrix();
    cam = o;
  }
  // pós-processamento: oclusão ambiente (GTAO) para profundidade nos encontros de lajes e pilares
  try {
    // alvo com MSAA: o pós-processamento sem isso perde o antisserrilhado das arestas
    const comp = new EffectComposer(r, new THREE.WebGLRenderTarget(largura, altura, { samples: 4, type: THREE.HalfFloatType }));
    comp.setSize(largura, altura);
    comp.addPass(new RenderPass(cena, cam));
    const ao = new GTAOPass(cena, cam, largura, altura);
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1 });
    ao.blendIntensity = 1.0;
    comp.addPass(ao);
    comp.addPass(new OutputPass());
    comp.render();
  } catch { r.render(cena, cam); }

  let url: string;
  if (anotar && cen.niveis.length) {
    const c2 = document.createElement('canvas'); c2.width = largura; c2.height = altura;
    const g = c2.getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    const proj = (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * largura, y: (1 - v.y) / 2 * altura }; };
    const fonte = (t: number, p = 500) => `${p} ${t}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    const k = Math.max(largura / 1600, altura / 760);
    // rótulos dos grupos de pavimentos, com linha de chamada até a borda direita do volume
    const grupos = gruposPavimentos(cen).reverse();
    const xCol = largura * 0.735;
    const posY: number[] = [];
    grupos.forEach((gr) => {
      const pts = gr.nivel.poligono.map((q) => proj(q.x, gr.cotaMeio, -q.y));
      const ancora = pts.reduce((m, q) => (q.x > m.x ? q : m), pts[0]);
      let y = ancora.y;
      for (const py of posY) if (Math.abs(y - py) < 60 * k) y = py + 60 * k;
      posY.push(y);
      g.strokeStyle = '#3c4150'; g.lineWidth = 1.4 * k;
      g.beginPath(); g.arc(ancora.x, ancora.y, 3.5 * k, 0, Math.PI * 2); g.fillStyle = '#3c4150'; g.fill();
      g.beginPath(); g.moveTo(ancora.x, ancora.y); g.lineTo(xCol - 18 * k, y); g.lineTo(xCol - 6 * k, y); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(xCol - 4 * k, y - 26 * k, largura - xCol - 16 * k, 52 * k);
      g.fillStyle = corCss(CORES_USO[gr.uso] ?? 0x9ca3af); g.fillRect(xCol, y - 18 * k, 8 * k, 36 * k);
      const n = gr.ate - gr.de + 1;
      const faixa = n > 1 ? `${cen.niveis[gr.de].nivel.replace(' pavimento', '')} ao ${cen.niveis[gr.ate].nivel.replace(' pavimento', '')} pav.` : cen.niveis[gr.de].nivel;
      g.fillStyle = '#1b2333'; g.font = fonte(20 * k, 700); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText(`${NOME_USO[gr.uso] || gr.uso}${n > 1 ? ` · ${n} pav.` : ''}`, xCol + 18 * k, y - 2 * k);
      g.fillStyle = '#6b7080'; g.font = fonte(16 * k);
      g.fillText(`${faixa} · ${gr.area.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²/pav.`, xCol + 18 * k, y + 18 * k);
    });
    // cota de altura total na aresta mais à esquerda
    const ultimo = cen.niveis[cen.niveis.length - 1];
    const topo = ultimo.cotaBase + ultimo.altura;
    const base0 = cen.niveis[0].poligono.map((q) => ({ q, p: proj(q.x, 0.12, -q.y) }));
    const esq = base0.reduce((m, o) => (o.p.x < m.p.x ? o : m), base0[0]);
    const pTopo = proj(esq.q.x, topo, -esq.q.y), pBase = esq.p;
    const dxCota = -38 * k;
    g.strokeStyle = '#1b2333'; g.lineWidth = 1.3 * k;
    g.beginPath(); g.moveTo(pBase.x - 6 * k, pBase.y); g.lineTo(pBase.x + dxCota - 8 * k, pBase.y); g.moveTo(pTopo.x - 6 * k, pTopo.y); g.lineTo(pTopo.x + dxCota - 8 * k, pTopo.y);
    g.moveTo(pBase.x + dxCota, pBase.y); g.lineTo(pTopo.x + dxCota, pTopo.y); g.stroke();
    for (const P of [pBase, pTopo]) { g.beginPath(); g.moveTo(P.x + dxCota - 6 * k, P.y + 6 * k); g.lineTo(P.x + dxCota + 6 * k, P.y - 6 * k); g.lineWidth = 2.2 * k; g.stroke(); }
    g.save(); g.translate(pBase.x + dxCota - 12 * k, (pBase.y + pTopo.y) / 2); g.rotate(-Math.PI / 2);
    g.font = fonte(18 * k, 700); g.fillStyle = '#1b2333'; g.textAlign = 'center';
    g.fillText(`${topo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`, 0, 0); g.restore();
    // legenda
    const leg: [string, string, boolean][] = [['#2563eb', `Envelope máximo permitido${hEnvelope ? ` (${hEnvelope.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m)` : ''}`, true], ['#3f6b35', 'Divisa do lote', false], ['#2563eb', 'Recuos mínimos', true]];
    let ly = altura - 30 * k - leg.length * 28 * k;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(24 * k, ly - 26 * k, 330 * k, leg.length * 28 * k + 22 * k);
    for (const [cor, txt, tr] of leg) {
      g.strokeStyle = cor; g.lineWidth = 2.2 * k; g.setLineDash(tr ? [8 * k, 5 * k] : []);
      g.beginPath(); g.moveTo(40 * k, ly); g.lineTo(82 * k, ly); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#3c4150'; g.font = fonte(16 * k); g.textBaseline = 'middle'; g.fillText(txt, 94 * k, ly); ly += 28 * k;
    }
    url = c2.toDataURL('image/jpeg', 0.92);
  } else url = canvas.toDataURL('image/jpeg', 0.92);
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
