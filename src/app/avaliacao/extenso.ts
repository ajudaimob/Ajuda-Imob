// Valor por extenso em reais (ex.: 850.000 → "oitocentos e cinquenta mil reais").
const UN = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEM = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function ate999(n: number): string {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, d = Math.floor(r / 10), u = r % 10;
  const p: string[] = [];
  if (c) p.push(CEM[c]);
  if (r) p.push(r < 20 ? UN[r] : [DEZ[d], u ? UN[u] : ''].filter(Boolean).join(' e '));
  return p.join(' e ');
}

export function porExtenso(valor: number): string {
  const n = Math.round(valor);
  if (!n) return 'zero real';
  const grupos: [number, string, string][] = [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']];
  const partes: string[] = [];
  let resto = n;
  for (const [div, s, pl] of grupos) {
    const q = Math.floor(resto / div);
    if (q) { partes.push(div === 1e3 && q === 1 ? 'mil' : `${ate999(q)} ${q === 1 ? s : pl}`); resto %= div; }
  }
  if (resto) partes.push(ate999(resto));
  // "e" antes do último grupo quando ele é < 100 ou centena redonda
  let txt = partes.length > 1 && (resto < 100 || resto % 100 === 0) && resto ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes.join(', ');
  const milhoesRedondos = n % 1e6 === 0 && n >= 1e6;
  txt += milhoesRedondos ? ' de reais' : n === 1 ? ' real' : ' reais';
  return txt;
}
