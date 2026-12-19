// Situação do acesso e pagamento via PIX (fica informativo enquanto a cobrança estiver desligada).
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { CheckCircle2, Copy, HardHat, Loader2, QrCode, User } from 'lucide-react';
import { formatarReais, recarregarAcesso, useAcesso } from '../acesso/acesso';

interface Plano { id: string; nome: string; descricao?: string; publico: string; valor_centavos: number; dias_acesso: number; creditos_estudos: number }
interface Cobranca { id: string; plano_id: string; valor_centavos: number; status: string; pix_copia_cola?: string; pix_qr_base64?: string; expira_em?: string }

export function MeuPlano() {
  const { acesso } = useAcesso();
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [cob, setCob] = useState<Cobranca | null>(null);
  const [gerando, setGerando] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<number>();

  useEffect(() => {
    supabase.from('planos').select('*').eq('ativo', true).order('ordem').then(({ data }) => setPlanos((data as Plano[]) || []));
    return () => window.clearInterval(timer.current);
  }, []);

  const pagar = async (p: Plano) => {
    setErro(''); setGerando(p.id);
    try {
      const { data: s } = await supabase.auth.getSession();
      const r = await fetch('/api/pix/criar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token}` }, body: JSON.stringify({ planoId: p.id }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`);
      setCob(j.cobranca);
      // acompanha o pagamento (o webhook do Mercado Pago confirma)
      window.clearInterval(timer.current);
      timer.current = window.setInterval(async () => {
        const { data } = await supabase.from('cobrancas').select('status').eq('id', j.cobranca.id).maybeSingle();
        if (data?.status && data.status !== 'pendente') { window.clearInterval(timer.current); setCob((c) => (c ? { ...c, status: data.status } : c)); recarregarAcesso(); }
      }, 5000);
    } catch (e: any) { setErro(e.message); } finally { setGerando(null); }
  };

  if (!acesso) return null;
  const meus = planos.filter((p) => p.publico === 'todos' || p.publico === acesso.tipo_acesso);
  const ate = acesso.acesso_ate ? new Date(acesso.acesso_ate) : null;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Meu plano</h1>
        <p className="text-gray-500 mt-1">Situação do seu acesso e pagamentos.</p>
      </div>

      <Card>
        <CardContent className="p-5 flex flex-wrap items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-purple-100 flex items-center justify-center">{acesso.tipo_acesso === 'profissional' ? <HardHat className="w-5 h-5 text-purple-700" /> : <User className="w-5 h-5 text-purple-700" />}</div>
          <div className="flex-1">
            <p className="font-semibold">{acesso.tipo_acesso === 'profissional' ? 'Acesso profissional (arquiteto/engenheiro)' : 'Acesso comum'}</p>
            <p className="text-sm text-gray-500">
              {!acesso.cobranca_pix_ativa ? 'Período de validação: o acesso está liberado sem cobrança.'
                : acesso.is_admin ? 'Administrador: acesso sem cobrança.'
                : ate && ate > new Date() ? `Assinatura em dia até ${ate.toLocaleDateString('pt-BR')}.`
                : acesso.creditos_estudos > 0 ? `${acesso.creditos_estudos} estudo(s) avulso(s) disponível(is).` : 'Sem pagamento em dia: escolha um plano abaixo para fazer novos estudos.'}
            </p>
          </div>
          <Badge variant={acesso.pagamento_em_dia ? 'default' : 'destructive'}>{acesso.pagamento_em_dia ? 'Liberado' : 'Pagamento pendente'}</Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Planos</CardTitle><CardDescription>{acesso.cobranca_pix_ativa ? 'Pague com PIX: o acesso é liberado assim que o pagamento é confirmado.' : 'A cobrança via PIX será ativada em breve. Os valores abaixo são de referência.'}</CardDescription></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
          {meus.map((p) => (
            <div key={p.id} className="rounded-xl border p-4 flex flex-col gap-2">
              <p className="font-semibold">{p.nome}</p>
              <p className="text-2xl font-bold">{formatarReais(p.valor_centavos)}<span className="text-sm font-normal text-gray-500">{p.dias_acesso ? ` / ${p.dias_acesso} dias` : ''}</span></p>
              <p className="text-sm text-gray-500 flex-1">{p.descricao}</p>
              <Button disabled={!acesso.cobranca_pix_ativa || !!gerando} onClick={() => pagar(p)} className="gap-2">{gerando === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}Pagar com PIX</Button>
            </div>
          ))}
          {!meus.length && <p className="text-sm text-gray-500">Nenhum plano cadastrado ainda.</p>}
        </CardContent>
      </Card>

      {erro && <p className="text-sm text-red-600">{erro}</p>}

      {cob && (
        <Card>
          <CardHeader><CardTitle>{cob.status === 'pago' ? 'Pagamento confirmado' : `PIX de ${formatarReais(cob.valor_centavos)}`}</CardTitle>
            <CardDescription>{cob.status === 'pago' ? 'Seu acesso foi atualizado.' : `Escaneie o QR Code ou copie o código. Válido até ${cob.expira_em ? new Date(cob.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}.`}</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap gap-6 items-center">
            {cob.status === 'pago' ? <CheckCircle2 className="w-14 h-14 text-green-600" /> : <>
              {cob.pix_qr_base64 && <img alt="QR Code PIX" className="w-48 h-48 border rounded-lg" src={`data:image/png;base64,${cob.pix_qr_base64}`} />}
              <div className="flex-1 min-w-[240px] space-y-2">
                <textarea readOnly className="w-full h-24 text-xs border rounded-lg p-2 font-mono" value={cob.pix_copia_cola || ''} />
                <Button variant="outline" className="gap-2" onClick={() => { navigator.clipboard.writeText(cob.pix_copia_cola || ''); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}><Copy className="w-4 h-4" />{copiado ? 'Copiado!' : 'Copiar código PIX'}</Button>
                <p className="text-xs text-gray-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" />Aguardando o pagamento…</p>
              </div>
            </>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
