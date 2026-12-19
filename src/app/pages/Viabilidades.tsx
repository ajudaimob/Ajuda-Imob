import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Building2, Plus } from 'lucide-react';
import * as svc from '../viabilidade/servico';

const R$ = (n?: number) => (n ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function Viabilidades() {
  const [linhas, setLinhas] = useState<svc.LinhaViabilidade[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  useEffect(() => { svc.listar().then(setLinhas).catch((e) => setErro(e.message)).finally(() => setCarregando(false)); }, []);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold text-gray-900">Estudos de viabilidade</h1><p className="text-gray-500 mt-1">Florianópolis · todos os estudos numerados pelo sistema</p></div>
        <Link to="/dashboard/nova-viabilidade"><Button className="gap-2"><Plus className="w-4 h-4" />Novo estudo</Button></Link>
      </div>
      <Card>
        <CardHeader><CardTitle>Estudos</CardTitle></CardHeader>
        <CardContent>
          {carregando ? <p className="text-sm text-gray-500">Carregando…</p> : erro ? <p className="text-sm text-red-600">{erro}</p> : linhas.length === 0 ? (
            <div className="text-center py-10"><Building2 className="w-10 h-10 mx-auto text-gray-300" /><p className="text-gray-500 mt-2">Nenhum estudo ainda.</p></div>
          ) : (
            <table className="w-full text-sm"><thead><tr className="text-left text-gray-500"><th>Nº</th><th>Estudo</th><th>Solicitante</th><th>Zona</th><th>Recomendado</th><th>VGV</th><th>Data</th></tr></thead><tbody>
              {linhas.map((l) => { const r = l.dados?.resultado; const rec = r?.cenarios.find((c) => c.id === r.recomendado); return (
                <tr key={l.id} className="border-t hover:bg-gray-50">
                  <td className="py-2 font-mono text-purple-700"><Link to={`/dashboard/viabilidade/${l.id}`}>{l.codigo}</Link></td>
                  <td><Link to={`/dashboard/viabilidade/${l.id}`} className="font-medium hover:underline">{l.nome_estudo}</Link><p className="text-xs text-gray-500">{l.endereco}</p></td>
                  <td>{l.solicitante} {l.perfil === 'profissional' && <Badge variant="secondary">Pro</Badge>}</td>
                  <td>{r?.zonaPrincipal.nome}</td><td className="text-xs">{rec?.nome}</td><td>{l.dados?.opcoes?.incluirValores === false ? '-' : R$(rec?.financeiro.vgv)}</td>
                  <td className="text-gray-500">{new Date(l.created_at).toLocaleDateString('pt-BR')}</td>
                </tr>); })}
            </tbody></table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
