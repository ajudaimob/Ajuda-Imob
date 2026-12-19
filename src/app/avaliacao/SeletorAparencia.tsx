// Escolha do modelo visual (Clássico, Moderno, Executivo) e da paleta de cores do PDF da avaliação.
import { Check } from 'lucide-react';
import { MODELOS_VISUAIS, PALETAS } from './pdfAvaliacao';
import type { Aparencia } from './tipos';

const rgb = (c: number[]) => `rgb(${c.join(',')})`;
export const APARENCIA_PADRAO: Aparencia = { modelo: 'classico', paleta: 'marinho' };

/** Miniatura da capa de cada modelo, nas cores da paleta escolhida. */
function Miniatura({ modelo, p }: { modelo: Aparencia['modelo']; p: (typeof PALETAS)[number] }) {
  const pri = rgb(p.principal), dest = rgb(p.destaque), claro = rgb(p.claro);
  if (modelo === 'moderno') return (
    <div className="w-full aspect-[210/297] bg-white rounded shadow-sm overflow-hidden flex flex-col">
      <div className="h-[48%] bg-gradient-to-br from-gray-300 to-gray-400 relative"><div className="absolute top-2 left-2 w-8 h-3 bg-white rounded-sm" /></div>
      <div className="h-[1.5%]" style={{ background: dest }} />
      <div className="flex-1 p-2 space-y-1" style={{ background: pri }}>
        <div className="h-1.5 w-1/3 rounded" style={{ background: dest }} />
        <div className="h-2 w-4/5 rounded bg-white/90" /><div className="h-2 w-3/5 rounded bg-white/90" />
        <div className="mt-2 h-5 rounded border" style={{ borderColor: dest }} />
      </div>
    </div>
  );
  if (modelo === 'executivo') return (
    <div className="w-full aspect-[210/297] bg-white rounded shadow-sm overflow-hidden flex">
      <div className="w-[30%] p-1.5 space-y-1.5" style={{ background: pri, borderRight: `2px solid ${dest}` }}>
        <div className="h-4 bg-white rounded-sm" />
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-1 rounded bg-white/60" />)}
      </div>
      <div className="flex-1 p-2 space-y-1.5">
        <div className="h-2 w-4/5 rounded" style={{ background: pri }} /><div className="h-2 w-3/5 rounded" style={{ background: pri }} />
        <div className="h-0.5 w-1/4" style={{ background: dest }} />
        <div className="h-[38%] rounded-sm bg-gradient-to-br from-gray-300 to-gray-400" />
        <div className="h-5 rounded-sm" style={{ background: claro, borderLeft: `2px solid ${dest}` }} />
      </div>
    </div>
  );
  return (
    <div className="w-full aspect-[210/297] bg-white rounded shadow-sm p-1">
      <div className="w-full h-full border p-1.5 flex flex-col items-center gap-1" style={{ borderColor: dest }}>
        <div className="h-2.5 w-1/3 rounded-sm" style={{ background: pri }} />
        <div className="h-px w-2/3" style={{ background: dest }} />
        <div className="h-1.5 w-3/4 rounded" style={{ background: pri }} /><div className="h-1.5 w-2/3 rounded" style={{ background: pri }} />
        <div className="h-[34%] w-4/5 rounded-sm bg-gradient-to-br from-gray-300 to-gray-400" />
        <div className="h-5 w-4/5 rounded-sm" style={{ background: claro, borderTop: `1px solid ${dest}`, borderBottom: `1px solid ${dest}` }} />
      </div>
    </div>
  );
}

export function SeletorAparencia({ valor, onChange, compacto = false }: { valor: Aparencia; onChange: (a: Aparencia) => void; compacto?: boolean }) {
  const p = PALETAS.find((x) => x.id === valor.paleta) || PALETAS[0];
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium mb-2">Modelo do documento</p>
        <div className={`grid grid-cols-3 gap-3 ${compacto ? 'max-w-md' : 'max-w-xl'}`}>
          {MODELOS_VISUAIS.map((m) => {
            const on = valor.modelo === m.id;
            return (
              <button key={m.id} type="button" onClick={() => onChange({ ...valor, modelo: m.id })} className={`rounded-xl border p-2 text-left transition ${on ? 'border-purple-600 ring-2 ring-purple-200 bg-purple-50/40' : 'hover:bg-gray-50'}`}>
                <Miniatura modelo={m.id} p={p} />
                <p className="mt-2 text-sm font-semibold flex items-center gap-1">{on && <Check className="w-3.5 h-3.5 text-purple-600" />}{m.nome}</p>
                {!compacto && <p className="text-[11px] text-gray-500 leading-snug">{m.descricao}</p>}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="text-sm font-medium mb-2">Cores</p>
        <div className="flex flex-wrap gap-2">
          {PALETAS.map((x) => {
            const on = valor.paleta === x.id;
            return (
              <button key={x.id} type="button" onClick={() => onChange({ ...valor, paleta: x.id })} className={`flex items-center gap-2 rounded-full border pl-1.5 pr-3 py-1.5 text-sm ${on ? 'border-purple-600 ring-2 ring-purple-200' : 'hover:bg-gray-50'}`}>
                <span className="flex"><span className="w-5 h-5 rounded-full border-2 border-white shadow" style={{ background: rgb(x.principal) }} /><span className="-ml-2 w-5 h-5 rounded-full border-2 border-white shadow" style={{ background: rgb(x.destaque) }} /></span>
                {x.nome}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
