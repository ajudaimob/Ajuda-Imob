// Esqueci a senha: envia o link de redefinição (Supabase) e a tela para escolher a nova senha.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

function Moldura({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="w-full max-w-md space-y-4">
        <Link to="/login" className="flex items-center gap-2 text-purple-600 hover:text-purple-700"><ArrowLeft className="w-4 h-4" /><span className="text-sm font-medium">Voltar para o login</span></Link>
        <Card>
          <CardHeader className="text-center space-y-3">
            <img src="/logo-icone.svg" alt="" className="mx-auto w-14 h-14" />
            <CardTitle className="text-2xl">{titulo}</CardTitle>
            <CardDescription>{descricao}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}

export function RecuperarSenha() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setErro(''); setCarregando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/redefinir-senha` });
    setCarregando(false);
    if (error) setErro(`Não foi possível enviar: ${error.message}`); else setEnviado(true);
  };
  return (
    <Moldura titulo="Recuperar senha" descricao="Enviamos um link para você criar uma nova senha.">
      {enviado ? (
        <div className="text-center space-y-2 py-2"><CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" /><p className="text-sm text-gray-600">Se existir uma conta com <b>{email}</b>, o link chega em alguns minutos. Confira também o spam.</p></div>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          {erro && <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex gap-2 text-sm text-red-800"><AlertCircle className="w-5 h-5 shrink-0" />{erro}</div>}
          <div className="space-y-2"><Label htmlFor="email">E-mail da conta</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={carregando}>{carregando ? 'Enviando…' : 'Enviar link'}</Button>
        </form>
      )}
    </Moldura>
  );
}

export function RedefinirSenha() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [erro, setErro] = useState('');
  const [pronto, setPronto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  // o Supabase abre uma sessão de recuperação a partir do link do e-mail
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) setPronto(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY' || s) setPronto(true); });
    return () => subscription.unsubscribe();
  }, []);
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault(); setErro('');
    if (senha.length < 6) return setErro('A senha deve ter no mínimo 6 caracteres.');
    if (senha !== senha2) return setErro('As senhas não conferem.');
    setCarregando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setCarregando(false);
    if (error) return setErro(`Não foi possível alterar: ${error.message}`);
    await supabase.auth.signOut();
    navigate('/login?senha=1');
  };
  return (
    <Moldura titulo="Nova senha" descricao="Escolha a nova senha da sua conta.">
      {!pronto ? <p className="text-sm text-gray-600 text-center">Abra esta página pelo link enviado ao seu e-mail. Se o link expirou, <Link to="/recuperar-senha" className="text-purple-700 underline">peça outro</Link>.</p> : (
        <form onSubmit={salvar} className="space-y-4">
          {erro && <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex gap-2 text-sm text-red-800"><AlertCircle className="w-5 h-5 shrink-0" />{erro}</div>}
          <div className="space-y-2"><Label htmlFor="s1">Nova senha</Label><Input id="s1" type="password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="s2">Repita a nova senha</Label><Input id="s2" type="password" required minLength={6} value={senha2} onChange={(e) => setSenha2(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={carregando}>{carregando ? 'Salvando…' : 'Salvar nova senha'}</Button>
        </form>
      )}
    </Moldura>
  );
}
