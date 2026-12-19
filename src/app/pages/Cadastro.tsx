// Cadastro aberto: comum ou arquiteto/engenheiro. A conta nasce "em análise" e é liberada internamente.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, HardHat, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

type Tipo = 'comum' | 'profissional';

export function Cadastro() {
  const { signUp } = useAuth();
  const [tipo, setTipo] = useState<Tipo>('comum');
  const [params] = useSearchParams();
  const [f, setF] = useState({ nome: '', email: '', telefone: '', senha: '', profissao: 'arquiteto', registro: '', empresa: (params.get('empresa') || '').toUpperCase() });
  const [aceite, setAceite] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (f.senha.length < 6) return setErro('A senha deve ter no mínimo 6 caracteres.');
    if (tipo === 'profissional' && f.registro.trim().length < 4) return setErro('Informe o número do seu registro no CAU ou no CREA.');
    if (!aceite) return setErro('Aceite os termos para continuar.');
    setCarregando(true);
    const { error } = await signUp(f.email.trim(), f.senha, {
      nome: f.nome.trim(), telefone: f.telefone.trim(), tipo_solicitado: tipo,
      profissao: tipo === 'profissional' ? f.profissao : null,
      registro_profissional: tipo === 'profissional' ? `${f.profissao === 'arquiteto' ? 'CAU' : 'CREA'} ${f.registro.trim()}` : null,
      codigo_empresa: f.empresa.trim().toUpperCase() || null,
    });
    setCarregando(false);
    if (error) return setErro(/registered|already/i.test(error.message) ? 'Este e-mail já está cadastrado. Entre com a sua senha.' : `Não foi possível criar a conta: ${error.message}`);
    setFeito(true);
  };

  const opcao = (t: Tipo, icone: React.ReactNode, titulo: string, texto: string) => (
    <button type="button" onClick={() => setTipo(t)} className={`text-left rounded-xl border-2 p-4 transition ${tipo === t ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
      <div className="flex items-center gap-2 font-semibold">{icone}{titulo}</div>
      <p className="text-xs text-gray-500 mt-1">{texto}</p>
    </button>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="w-full max-w-lg space-y-4">
        <Link to="/login" className="flex items-center gap-2 text-purple-600 hover:text-purple-700"><ArrowLeft className="w-4 h-4" /><span className="text-sm font-medium">Já tenho conta</span></Link>
        <Card>
          <CardHeader className="text-center space-y-3">
            <img src="/logo-icone.svg" alt="" className="mx-auto w-14 h-14" />
            <CardTitle className="text-2xl">Criar conta</CardTitle>
            <p className="text-sm font-semibold text-purple-600 -mt-1">Ajuda Imob Viabilidades</p>
            <CardDescription>Cadastre-se para fazer estudos de viabilidade. Por enquanto, só para terrenos em Florianópolis/SC; em breve outras cidades.</CardDescription>
          </CardHeader>
          <CardContent>
            {feito ? (
              <div className="text-center space-y-3 py-4">
                <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
                <p className="font-semibold text-lg">Cadastro enviado!</p>
                <p className="text-sm text-gray-600">Se chegar um e-mail de confirmação, clique no link. Depois é só aguardar: avisamos quando o seu acesso for liberado{tipo === 'profissional' ? ' (conferimos o registro no CAU/CREA)' : ''}.</p>
                <Link to="/login"><Button className="mt-2">Ir para o login</Button></Link>
              </div>
            ) : (
              <form onSubmit={enviar} className="space-y-4">
                {erro && <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2"><AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" /><p className="text-sm text-red-800">{erro}</p></div>}
                <div className="grid grid-cols-2 gap-3">
                  {opcao('comum', <User className="w-4 h-4 text-purple-600" />, 'Acesso comum', 'Corretores, investidores e proprietários: estudo automático a partir dos documentos.')}
                  {opcao('profissional', <HardHat className="w-4 h-4 text-purple-600" />, 'Arquiteto / Engenheiro', 'Ajusta premissas, dá palpites e assina o parecer com CAU/CREA.')}
                </div>
                <div className="space-y-2"><Label htmlFor="nome">Nome completo</Label><Input id="nome" required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
                  <div className="space-y-2"><Label htmlFor="tel">Telefone / WhatsApp</Label><Input id="tel" required value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} placeholder="(48) 99999-9999" /></div>
                </div>
                {tipo === 'profissional' && (
                  <div className="grid sm:grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3">
                    <div className="space-y-2"><Label>Profissão</Label>
                      <select className="w-full h-9 rounded-md border bg-white px-3 text-sm" value={f.profissao} onChange={(e) => setF({ ...f, profissao: e.target.value })}>
                        <option value="arquiteto">Arquiteto(a) – CAU</option><option value="engenheiro">Engenheiro(a) – CREA</option>
                      </select></div>
                    <div className="space-y-2"><Label htmlFor="reg">Nº do registro</Label><Input id="reg" value={f.registro} onChange={(e) => setF({ ...f, registro: e.target.value })} placeholder={f.profissao === 'arquiteto' ? 'A123456-7' : 'SC 123456-7'} /></div>
                  </div>
                )}
                <div className="space-y-2"><Label htmlFor="emp">Código da empresa <span className="text-gray-400 font-normal">(se a sua imobiliária ou construtora passou um)</span></Label><Input id="emp" value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value.toUpperCase() })} placeholder="Ex.: 7KQ2XA" maxLength={12} /></div>
                <div className="space-y-2"><Label htmlFor="senha">Senha</Label><Input id="senha" type="password" required minLength={6} value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} /></div>
                <label className="flex items-start gap-2 text-xs text-gray-600"><input type="checkbox" className="mt-0.5" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />Concordo que os estudos são preliminares, não substituem projeto aprovado na Prefeitura e que meus dados serão usados para liberar e administrar o acesso.</label>
                <Button type="submit" className="w-full bg-gradient-to-r from-purple-600 to-blue-600" disabled={carregando}>{carregando ? 'Enviando…' : 'Criar conta'}</Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
