// Volumetria 3D (Three.js): cena do lote + edificação por pavimento, interativa ou como imagem para o PDF.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { centroide, recuarPoligono } from './geometria';
import type { Cenario, Ponto, ResultadoEstudo } from './tipos';

export const CORES_USO: Record<string, number> = {
  garagem: 0x9aa3ad, comercial: 0xf59e0b, residencial: 0x6d5bd0, casa: 0xd9b48f, galpao: 0x2f9e8f,
};

function forma(p: Ponto[]): THREE.Shape {
  const s = new THREE.Shape();
  p.forEach((q, i) => (i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)));
  s.closePath();
  return s;
}

function laje(p: Ponto[], altura: number, cota: number, cor: number, opacidade = 1) {
  const g = new THREE.ExtrudeGeometry(forma(p), { depth: altura, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, cota, 0);
  const m = new THREE.MeshLambertMaterial({ color: cor, transparent: opacidade < 1, opacity: opacidade });
  const mesh = new THREE.Mesh(g, m);
  const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), new THREE.LineBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.55 }));
  const grupo = new THREE.Group();
  grupo.add(mesh, arestas);
  return grupo;
}

function plano(p: Ponto[], y: number, cor: number, opacidade = 1) {
  const g = new THREE.ShapeGeometry(forma(p));
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: cor, transparent: opacidade < 1, opacity: opacidade, side: THREE.DoubleSide }));
}

function contorno(p: Ponto[], y: number, cor: number, tracejado = false) {
  const pts = [...p, p[0]].map((q) => new THREE.Vector3(q.x, y, -q.y));
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = tracejado ? new THREE.LineDashedMaterial({ color: cor, dashSize: 0.8, gapSize: 0.5 }) : new THREE.LineBasicMaterial({ color: cor });
  const l = new THREE.Line(g, mat);
  if (tracejado) l.computeLineDistances();
  return l;
}

function arvore(x: number, z: number, h = 5) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, h * 0.45, 6), new THREE.MeshLambertMaterial({ color: 0x8b5a2b }));
  tronco.position.set(x, h * 0.22, z);
  const copa = new THREE.Mesh(new THREE.SphereGeometry(h * 0.32, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4caf50 }));
  copa.position.set(x, h * 0.62, z);
  g.add(tronco, copa);
  return g;
}

/** Monta a cena completa do cenário. */
export function criarCena(res: ResultadoEstudo, cen: Cenario): { cena: THREE.Scene; centro: THREE.Vector3; raio: number; frenteDir: THREE.Vector3 } {
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0xf4f6fb);
  cena.add(new THREE.HemisphereLight(0xffffff, 0xb7c0cc, 1.15));
  const sol = new THREE.DirectionalLight(0xffffff, 1.35);
  sol.position.set(40, 80, 30);
  cena.add(sol);

  const lote = res.lote.poligono;
  const f = res.lote.frenteIndice;
  const a = lote[f], b = lote[(f + 1) % lote.length];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const fora = { x: uy, y: -ux }; // normal externa da frente (polígono anti-horário)

  // terreno do entorno
  const c = centroide(lote);
  const raio = Math.max(...lote.map((q) => Math.hypot(q.x - c.x, q.y - c.y)));
  const entorno = new THREE.Mesh(new THREE.CircleGeometry(raio * 2.4, 48), new THREE.MeshLambertMaterial({ color: 0xe5ebe1 }));
  entorno.rotateX(-Math.PI / 2);
  entorno.position.set(c.x, -0.06, -c.y);
  cena.add(entorno);

  // via: faixa de 12 m à frente do lote, com calçada
  const L = Math.max(len * 3, raio * 4);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const faixa = (d0: number, d1: number): Ponto[] => [
    { x: mid.x - ux * L / 2 + fora.x * d0, y: mid.y - uy * L / 2 + fora.y * d0 },
    { x: mid.x + ux * L / 2 + fora.x * d0, y: mid.y + uy * L / 2 + fora.y * d0 },
    { x: mid.x + ux * L / 2 + fora.x * d1, y: mid.y + uy * L / 2 + fora.y * d1 },
    { x: mid.x - ux * L / 2 + fora.x * d1, y: mid.y - uy * L / 2 + fora.y * d1 },
  ];
  const ordenar = (p: Ponto[]) => { let s = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; s += q.x * r.y - r.x * q.y; }); return s < 0 ? p.slice().reverse() : p; };
  cena.add(plano(ordenar(faixa(0, 3)), 0.02, 0xd6d3cd));
  cena.add(plano(ordenar(faixa(3, 13)), 0.01, 0x4b5563));
  const linhaCentral = faixa(7.9, 8.1);
  cena.add(plano(ordenar(linhaCentral), 0.03, 0xfacc15));

  // lote e área edificável (recuos do térreo)
  cena.add(plano(lote, 0.04, 0xb9dfa8));
  cena.add(contorno(lote, 0.08, 0x2e7d32));
  const edif = recuarPoligono(lote, lote.map((_, i) => (i === f ? cen.afastamentoFrontal || 4 : 1.5)));
  if (edif.length) cena.add(contorno(edif, 0.1, 0x2563eb, true));

  // edificação
  for (const n of cen.niveis) {
    const cor = CORES_USO[n.uso] ?? 0x9ca3af;
    const g = laje(n.poligono, Math.max(0.3, n.altura - 0.12), n.cotaBase, cor);
    cena.add(g);
    // faixa de janelas (residencial/comercial)
    if (n.uso === 'residencial' || n.uso === 'comercial' || n.uso === 'casa') {
      const fora2 = recuarPoligono(n.poligono, n.poligono.map(() => -0.06));
      if (fora2.length) cena.add(laje(fora2, 1.1, n.cotaBase + 0.9, 0xbfdbfe, 0.6));
    }
  }
  // limite de altura (plano translúcido)
  if (cen.pavimentos > 0 && res.zonaPrincipal.alturaFachada) {
    const hMax = res.zonaPrincipal.alturaFachada + Math.max(0, cen.pavimentos - res.zonaPrincipal.pavimentos) * 3.6;
    if (edif.length) cena.add(contorno(edif, hMax, 0xdc2626, true));
  }

  // árvores na calçada
  for (let i = -2; i <= 2; i++) {
    const p = { x: mid.x + ux * i * 9 + fora.x * 1.5, y: mid.y + uy * i * 9 + fora.y * 1.5 };
    cena.add(arvore(p.x, -p.y, 5));
  }

  const alturaMax = cen.niveis.reduce((m, n) => Math.max(m, n.cotaBase + n.altura), 0);
  return {
    cena, centro: new THREE.Vector3(c.x, alturaMax / 3, -c.y), raio: Math.max(raio, alturaMax * 0.8),
    frenteDir: new THREE.Vector3(fora.x, 0, -fora.y).normalize(),
  };
}

function cameraIso(centro: THREE.Vector3, raio: number, frente: THREE.Vector3, aspecto: number) {
  const s = raio * 1.35;
  const cam = new THREE.OrthographicCamera(-s * aspecto, s * aspecto, s, -s, -1000, 1000);
  const lado = new THREE.Vector3(-frente.z, 0, frente.x);
  const pos = centro.clone().add(frente.clone().multiplyScalar(60)).add(lado.multiplyScalar(45)).add(new THREE.Vector3(0, 55, 0));
  cam.position.copy(pos);
  cam.lookAt(centro);
  return cam;
}

/** Renderiza uma imagem PNG (dataURL) do cenário em vista isométrica ou superior. */
export function imagemVolumetria(res: ResultadoEstudo, cen: Cenario, largura = 1400, altura = 1000, vista: 'iso' | 'topo' = 'iso'): string {
  const { cena, centro, raio, frenteDir } = criarCena(res, cen);
  const canvas = document.createElement('canvas');
  canvas.width = largura; canvas.height = altura;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.setSize(largura, altura, false);
  let cam: THREE.Camera;
  if (vista === 'topo') {
    const s = raio * 1.25, asp = largura / altura;
    const o = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, -1000, 1000);
    o.position.set(centro.x, 200, centro.z); o.up.set(0, 0, -1); o.lookAt(centro.x, 0, centro.z);
    cam = o;
  } else cam = cameraIso(centro, raio, frenteDir, largura / altura);
  r.render(cena, cam);
  const url = canvas.toDataURL('image/png');
  r.dispose();
  return url;
}

/** Visualizador interativo (girar, aproximar). Retorna função para destruir. */
export function montarVisualizador(el: HTMLElement, res: ResultadoEstudo, cen: Cenario): () => void {
  const { cena, centro, raio, frenteDir } = criarCena(res, cen);
  const w = el.clientWidth || 800, h = el.clientHeight || 500;
  const r = new THREE.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  r.setSize(w, h);
  el.innerHTML = '';
  el.appendChild(r.domElement);
  const cam = new THREE.PerspectiveCamera(40, w / h, 0.5, 2000);
  const lado = new THREE.Vector3(-frenteDir.z, 0, frenteDir.x);
  cam.position.copy(centro.clone().add(frenteDir.clone().multiplyScalar(raio * 2.2)).add(lado.multiplyScalar(raio * 1.4)).add(new THREE.Vector3(0, raio * 1.6, 0)));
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
