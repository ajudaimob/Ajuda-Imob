// Foto de satélite do entorno do terreno (Esri World Imagery), recortada no mesmo plano local em metros
// usado pelo motor (origem = centróide do lote, x = leste, y = norte). Serve de chão para a volumetria
// e de fundo para a implantação.
import type { LonLat, ResultadoEstudo } from './tipos.js';

export interface FotoSatelite { url: string; meiaLargura: number; imagem: HTMLCanvasElement }

const TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
const cache = new Map<string, FotoSatelite>();
const pendentes = new Map<string, Promise<FotoSatelite | null>>();
const chave = (o: LonLat, raio: number) => `${o.lon.toFixed(6)},${o.lat.toFixed(6)},${Math.round(raio)}`;

/** Foto já carregada (para quem desenha de forma síncrona). */
export function fotoPronta(o?: LonLat, raio?: number): FotoSatelite | null {
  if (!o || !raio) return null;
  return cache.get(chave(o, raio)) || null;
}

/** Raio (m) da foto para um lote: cobre o entorno usado na volumetria. */
export const raioFoto = (raioLote: number) => Math.min(260, Math.max(70, Math.round(raioLote * 4 + 40)));

const carregarImg = (src: string) => new Promise<HTMLImageElement>((ok, erro) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => erro(new Error('tile')); i.src = src;
});

/** Baixa os tiles e monta um quadrado de 2×raio metros, norte para cima. Devolve null se não conseguir. */
export function carregarSatelite(origem: LonLat, raio: number, px = 2048): Promise<FotoSatelite | null> {
  const k = chave(origem, raio);
  if (cache.has(k)) return Promise.resolve(cache.get(k)!);
  if (pendentes.has(k)) return pendentes.get(k)!;
  const p = (async () => {
    try {
      const latR = (origem.lat * Math.PI) / 180;
      // zoom em que cada pixel tem ~ (2·raio/px) metros, limitado a 19
      const mppAlvo = (2 * raio) / px;
      const z = Math.min(19, Math.max(14, Math.floor(Math.log2((156543.03392 * Math.cos(latR)) / mppAlvo))));
      const escala = 256 * 2 ** z;
      const mpp = (156543.03392 * Math.cos(latR)) / 2 ** z;
      const cx = ((origem.lon + 180) / 360) * escala;
      const cy = ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * escala;
      const meia = raio / mpp; // pixels do zoom z
      const x0 = cx - meia, y0 = cy - meia, x1 = cx + meia, y1 = cy + meia;
      const tx0 = Math.floor(x0 / 256), ty0 = Math.floor(y0 / 256), tx1 = Math.floor(x1 / 256), ty1 = Math.floor(y1 / 256);
      if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 120) return null;
      const lado = Math.min(px, Math.round(2 * meia));
      const out = document.createElement('canvas'); out.width = lado; out.height = lado;
      const g = out.getContext('2d')!;
      g.fillStyle = '#8a8f86'; g.fillRect(0, 0, lado, lado);
      const f = lado / (2 * meia);
      const tarefas: Promise<void>[] = [];
      for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
        tarefas.push(carregarImg(`${TILE}/${z}/${ty}/${tx}`).then((img) => {
          g.drawImage(img, (tx * 256 - x0) * f, (ty * 256 - y0) * f, 256 * f + 0.6, 256 * f + 0.6);
        }).catch(() => undefined));
      }
      await Promise.all(tarefas);
      const foto: FotoSatelite = { url: out.toDataURL('image/jpeg', 0.86), meiaLargura: raio, imagem: out };
      cache.set(k, foto);
      return foto;
    } catch { return null; } finally { pendentes.delete(k); }
  })();
  pendentes.set(k, p);
  return p;
}

const raioDoLote = (r: ResultadoEstudo) => Math.max(10, ...r.lote.poligono.map((q) => Math.hypot(q.x, q.y)));
/** Foto já carregada para este estudo (null se o lote não veio do mapa ou ainda não carregou). */
export const fotoDoEstudo = (r?: ResultadoEstudo | null) => (r?.lote.origem ? fotoPronta(r.lote.origem, raioFoto(raioDoLote(r))) : null);
/** Carrega a foto do estudo (sem erro se não der). */
export const prepararFoto = (r?: ResultadoEstudo | null) => (r?.lote.origem ? carregarSatelite(r.lote.origem, raioFoto(raioDoLote(r))) : Promise.resolve(null));
