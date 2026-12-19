import { Checkbox } from '../components/ui/checkbox';
import { TIPOS_CENARIO } from './motor';

/** Escolha dos tipos de obra que entram no estudo. Lista vazia = todos. */
export function SeletorTipos({ valor, onChange }: { valor?: string[]; onChange: (v: string[] | undefined) => void }) {
  const todos = !valor || valor.length === 0;
  const marcado = (id: string) => todos || valor!.includes(id);
  const alternar = (id: string, on: boolean) => {
    const atual = todos ? TIPOS_CENARIO.map((t) => t.id) : valor!;
    const novo = on ? [...new Set([...atual, id])] : atual.filter((x) => x !== id);
    if (novo.length === 0) return; // pelo menos um tipo
    onChange(novo.length === TIPOS_CENARIO.length ? undefined : novo);
  };
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm font-medium"><Checkbox checked={todos} onCheckedChange={(b) => onChange(b ? undefined : [TIPOS_CENARIO[0].id])} />Todos os tipos de obra</label>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pl-1">
        {TIPOS_CENARIO.map((t) => (
          <label key={t.id} className="flex items-center gap-2 text-sm text-gray-700"><Checkbox checked={marcado(t.id)} onCheckedChange={(b) => alternar(t.id, !!b)} />{t.nome}</label>
        ))}
      </div>
    </div>
  );
}
