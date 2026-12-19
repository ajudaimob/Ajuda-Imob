// A ideia de quem pede o estudo ("quero studios de 25 m²", "apartamentos de 2 dormitórios com lojas embaixo"...)
// vira premissas do motor (tamanho das unidades, vagas) e escolhe o cenário que atende o pedido.
import type { Cenario, EstudoViabilidade, PremissasEstudo, ResultadoEstudo } from './tipos.js';

export interface IdeiaProjeto {
  texto: string;
  tipos?: string[];            // ids de cenário que atendem a ideia (casa, casas, multi_basico, multi_oodc, misto_incentivos, comercial, galpao, parcelamento)
  areaUnidade?: number;        // m² privativos por unidade
  dormitorios?: number;        // 0 = studio
  unidades?: number;           // quantidade de unidades desejada
  pavimentos?: number;         // pavimentos desejados
  comercioTerreo?: boolean;
  vagasPorUnidade?: number;
  padrao?: string;             // baixo, medio, medio_alto, alto, altissimo
  observacoes?: string[];      // pedidos que o estudo não calcula (piscina, rooftop...) para o parecer comentar
  resumo?: string;             // como o sistema entendeu, em uma frase
  origem?: 'ia' | 'regras';
  // preenchido depois do cálculo
  cenarioAtende?: string;
  atendimento?: string;
}

export const EXEMPLOS_IDEIA = [
  'Quero apartamentos de 2 dormitórios',
  'Studios de 25 m² para aluguel',
  'Prédio com lojas no térreo e apartamentos em cima',
  'Casas geminadas de 3 dormitórios',
  'Salas comerciais',
  'Galpão',
];

/** Área privativa típica por número de dormitórios (m²). */
export const AREA_POR_DORMITORIOS: Record<number, number> = { 0: 28, 1: 45, 2: 65, 3: 90, 4: 130 };

const RESIDENCIAL_VERTICAL = ['multi_basico', 'multi_oodc', 'misto_incentivos'];
const num = (s: string) => Number(s.replace(',', '.'));

/** Leitura por regras (sem IA): reconhece os pedidos mais comuns. */
export function interpretarIdeiaRegras(texto: string): IdeiaProjeto {
  const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ideia: IdeiaProjeto = { texto: texto.trim(), origem: 'regras' };
  const tipos = new Set<string>();
  const tem = (re: RegExp) => re.test(t);

  if (tem(/studio|estudio|kitnet|kitinete|loft|quitinete/)) { ideia.dormitorios = 0; RESIDENCIAL_VERTICAL.forEach((x) => tipos.add(x)); }
  const dorm = t.match(/(\d)\s*(?:dorm|quarto|suite)/);
  if (dorm) ideia.dormitorios = Number(dorm[1]);
  else if (tem(/\b(um|uma)\s+(dorm|quarto|suite)/)) ideia.dormitorios = 1;
  else if (tem(/\bdois\s+(dorm|quarto)|\bduas\s+suite/)) ideia.dormitorios = 2;
  else if (tem(/\btres\s+(dorm|quarto|suite)/)) ideia.dormitorios = 3;

  const area = t.match(/(\d{2,3}(?:[.,]\d+)?)\s*(?:m2|m²|m\b|metros)/);
  if (area && num(area[1]) >= 15 && num(area[1]) <= 400) ideia.areaUnidade = num(area[1]);

  const qtd = t.match(/(\d{1,3})\s*(?:unidades|apartamentos|aptos|apts|studios|casas|salas|lojas)/);
  if (qtd && Number(qtd[1]) > 1) ideia.unidades = Number(qtd[1]);
  const pav = t.match(/(\d{1,2})\s*(?:pavimentos|andares|pav\b)/);
  if (pav) ideia.pavimentos = Number(pav[1]);

  if (tem(/apartamento|apto|predio|edificio|residencial multi|multifamiliar/)) RESIDENCIAL_VERTICAL.forEach((x) => tipos.add(x));
  if (tem(/loja|comercio|terreo comercial|uso misto|misto/)) { ideia.comercioTerreo = true; tipos.add('misto_incentivos'); }
  if (tem(/sala(s)? comercia|escritorio|consultorio|comercial\b/) && !tem(/apartamento|studio|residencial/)) tipos.add('comercial');
  if (tem(/casa|sobrado|geminad|townhouse/)) { tipos.add(tem(/casas|geminad|condominio|sobrados/) ? 'casas' : 'casa'); if (tem(/casas|geminad|condominio/)) tipos.add('casas'); }
  if (tem(/galpao|deposito|armazem|logistic/)) tipos.add('galpao');
  if (tem(/lotes|loteamento|desmembr/)) tipos.add('parcelamento');

  const vaga = t.match(/(\d)\s*vagas?/);
  if (vaga) ideia.vagasPorUnidade = Number(vaga[1]);
  else if (tem(/sem vaga|sem garagem|poucas vagas|pouca vaga|menos vagas/)) ideia.vagasPorUnidade = 0;

  if (tem(/altissimo|luxo/)) ideia.padrao = 'altissimo';
  else if (tem(/alto padrao|padrao alto/)) ideia.padrao = 'alto';
  else if (tem(/medio\/?alto|medio alto/)) ideia.padrao = 'medio_alto';
  else if (tem(/economic|popular|baixo custo|minha casa/)) ideia.padrao = 'baixo';

  if (ideia.dormitorios !== undefined && !ideia.areaUnidade) ideia.areaUnidade = AREA_POR_DORMITORIOS[Math.min(ideia.dormitorios, 4)];
  if (tipos.size) ideia.tipos = [...tipos];
  ideia.resumo = resumoIdeia(ideia);
  return ideia;
}

const NOME_TIPO: Record<string, string> = {
  casa: 'casa', casas: 'casas em condomínio', multi_basico: 'prédio residencial', multi_oodc: 'prédio residencial',
  misto_incentivos: 'uso misto', comercial: 'comercial', galpao: 'galpão', parcelamento: 'desmembramento/lotes',
};

export function resumoIdeia(i: IdeiaProjeto): string {
  const partes: string[] = [];
  if (i.tipos?.length) partes.push([...new Set(i.tipos.map((x) => NOME_TIPO[x] || x))].join(' ou '));
  if (i.dormitorios === 0) partes.push('studios');
  else if (i.dormitorios) partes.push(`${i.dormitorios} dormitório${i.dormitorios > 1 ? 's' : ''}`);
  if (i.areaUnidade) partes.push(`unidades de ~${i.areaUnidade} m² privativos`);
  if (i.unidades) partes.push(`cerca de ${i.unidades} unidades`);
  if (i.pavimentos) partes.push(`${i.pavimentos} pavimentos`);
  if (i.comercioTerreo) partes.push('comércio no térreo');
  if (i.vagasPorUnidade !== undefined) partes.push(i.vagasPorUnidade === 0 ? 'sem vagas' : `${i.vagasPorUnidade} vaga(s) por unidade`);
  if (i.padrao) partes.push(`padrão ${i.padrao.replace('_', '/')}`);
  return partes.length ? `Entendemos: ${partes.join(', ')}.` : 'Não identificamos um tipo de obra no texto; o estudo mostra todas as opções.';
}

/** Ajusta as premissas do motor conforme a ideia (só o que a pessoa pediu). */
export function aplicarIdeiaPremissas(p: PremissasEstudo, i?: IdeiaProjeto): PremissasEstudo {
  if (!i) return p;
  const q = { ...p };
  if (i.areaUnidade && i.areaUnidade >= 15 && i.areaUnidade <= 400) q.areaUnidade = Math.round(i.areaUnidade);
  // unidades pequenas: planta-tipo mais eficiente (projeto aprovado com studios: privativa ≈ 89% da área computável do andar)
  if (q.areaUnidade <= 40) q.eficienciaPrivativa = Math.max(q.eficienciaPrivativa, 0.89);
  if (i.vagasPorUnidade !== undefined && i.vagasPorUnidade >= 0 && i.vagasPorUnidade <= 4) q.vagasPorUnidade = i.vagasPorUnidade;
  else if (i.dormitorios === 0 || (q.areaUnidade <= 35)) q.vagasPorUnidade = 0; // studios: vaga de carro opcional (projeto aprovado: 42 studios, poucas vagas, 1 bicicleta por unidade)
  return q;
}

const unidadesDe = (c: Cenario) => Number(c.descricaoUnidades.match(/(\d+)\s+(?:unidades|casas|salas|lotes)/)?.[1] || 0);

/** Depois do cálculo: escolhe o cenário que atende a ideia e escreve a resposta. */
export function atenderIdeia(r: ResultadoEstudo, i: IdeiaProjeto): { recomendado?: string; ideia: IdeiaProjeto } {
  const elegivel = (c: Cenario) => c.adequacao !== 'inadequado' && c.pavimentos > 0;
  const candidatos = r.cenarios.filter((c) => elegivel(c) && (!i.tipos?.length || i.tipos.includes(c.id)));
  const preferidos = i.comercioTerreo ? candidatos.filter((c) => c.id === 'misto_incentivos') : candidatos;
  const lista = (preferidos.length ? preferidos : candidatos).sort((a, b) => (b.financeiro.lucro || 0) - (a.financeiro.lucro || 0) || b.areaConstruidaTotal - a.areaConstruidaTotal);
  const c = lista[0];
  if (!c) {
    const pedidos = i.tipos?.map((x) => NOME_TIPO[x] || x).join(' ou ') || 'o que foi pedido';
    return { ideia: { ...i, atendimento: `Pelas regras deste terreno, ${pedidos} não é permitido ou não é viável. Veja abaixo as opções que o Plano Diretor permite.` } };
  }
  const n = unidadesDe(c);
  const tipoUn = i.dormitorios === 0 ? 'studios' : i.dormitorios ? `unidades de ${i.dormitorios} dormitório${i.dormitorios > 1 ? 's' : ''}` : 'unidades';
  let txt = `A sua ideia cabe no cenário "${c.nome}": ${c.descricaoUnidades}, em ${c.pavimentos} pavimento(s) e ${Math.round(c.areaConstruidaTotal).toLocaleString('pt-BR')} m² construídos.`;
  if (n && i.areaUnidade && /unidades/.test(c.descricaoUnidades)) txt = `Cabem cerca de ${n} ${tipoUn} de ~${i.areaUnidade} m² privativos no cenário "${c.nome}" (${c.pavimentos} pavimentos, ${Math.round(c.areaConstruidaTotal).toLocaleString('pt-BR')} m² construídos).`;
  if (i.unidades && n) txt += n >= i.unidades ? ` Dá para fazer as ${i.unidades} unidades que você pensou.` : ` Você pensou em ${i.unidades} unidades; o terreno comporta cerca de ${n}.`;
  if (i.pavimentos && i.pavimentos > r.pavimentosMaximosIncentivados) txt += ` Você pensou em ${i.pavimentos} pavimentos, mas o máximo aqui, com incentivos, é ${r.pavimentosMaximosIncentivados}.`;
  if (i.comercioTerreo && c.id !== 'misto_incentivos') txt += ' O uso misto (lojas no térreo) não é viável neste terreno; o cenário mostrado é só residencial.';
  if (!i.comercioTerreo && c.id === 'misto_incentivos') {
    const soRes = lista.find((x) => x.id === 'multi_oodc' || x.id === 'multi_basico');
    txt += ' Esse cenário tem lojas no térreo, que é o que libera os pavimentos extras do incentivo de uso misto.';
    if (soRes) { const m = unidadesDe(soRes); txt += ` Só residencial, o melhor é "${soRes.nome}"${m ? `, com cerca de ${m} ${tipoUn}` : ''}.`; }
  }
  if (i.observacoes?.length) txt += ` Itens que o estudo não calcula e devem entrar no projeto: ${i.observacoes.join('; ')}.`;
  return { recomendado: c.id, ideia: { ...i, cenarioAtende: c.id, atendimento: txt } };
}

/** Aplica no estudo já calculado: o cenário recomendado passa a ser o que atende a ideia. */
export function aplicarIdeiaResultado(e: EstudoViabilidade): EstudoViabilidade {
  if (!e.ideia?.texto || !e.resultado) return e;
  const { recomendado, ideia } = atenderIdeia(e.resultado, e.ideia);
  return { ...e, ideia, resultado: recomendado ? { ...e.resultado, recomendado, criterioRecomendacao: 'ideia' } : e.resultado };
}
