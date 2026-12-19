import { useEffect, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { ArrowLeft, AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

export function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { signIn, user, loading: carregandoSessao } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState(params.get("confirmado") ? "E-mail confirmado! Entre com a sua senha." : params.get("senha") ? "Senha alterada. Entre com a nova senha." : "");
  const [naoConfirmado, setNaoConfirmado] = useState(false);

  // já logado: vai direto para o painel
  useEffect(() => { if (!carregandoSessao && user) navigate("/dashboard", { replace: true }); }, [user, carregandoSessao, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(""); setAviso(""); setNaoConfirmado(false);
    const { error: signInError } = await signIn(email.trim(), password);
    if (signInError) {
      const m = signInError.message || "";
      if (/not confirmed/i.test(m)) { setNaoConfirmado(true); setError("Falta confirmar o seu e-mail: abra o link que enviamos no cadastro."); }
      else setError(/invalid login credentials/i.test(m) ? "E-mail ou senha incorretos." : "Erro ao entrar. Tente novamente.");
      setLoading(false);
    } else {
      navigate("/dashboard");
    }
  };

  const reenviar = async () => {
    const { error: e } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/login?confirmado=1` } });
    setError(""); setNaoConfirmado(false);
    setAviso(e ? `Não foi possível reenviar: ${e.message}` : "Enviamos um novo e-mail de confirmação.");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="w-full max-w-md space-y-4">
        <Link to="/" className="flex items-center gap-2 text-purple-600 hover:text-purple-700 mb-8">
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Voltar para página inicial</span>
        </Link>
        <Card className="w-full">
          <CardHeader className="space-y-4 text-center">
            <img src="/logo-icone.svg" alt="" className="mx-auto w-16 h-16" />
            <div>
              <CardTitle className="text-2xl">Ajuda Imob Viabilidades</CardTitle>
              <CardDescription>Entre para fazer seus estudos de viabilidade</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              {aviso && <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2"><CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" /><p className="text-sm text-green-800">{aviso}</p></div>}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-red-800">{error}{naoConfirmado && <button type="button" onClick={reenviar} className="block mt-1 underline">Reenviar e-mail de confirmação</button>}</div>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <div className="relative">
                  <Input id="password" type={verSenha ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={loading} minLength={6} className="pr-10" />
                  <button type="button" onClick={() => setVerSenha(!verSenha)} className="absolute right-3 top-2.5 text-gray-400" aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}>{verSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                </div>
              </div>
              <Button type="submit" className="w-full bg-gradient-to-r from-purple-600 to-blue-600" disabled={loading}>
                {loading ? "Entrando..." : "Entrar"}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <Link to="/recuperar-senha" className="text-purple-600 hover:underline">Esqueceu a senha?</Link>
                <Link to="/cadastro" className="text-purple-600 hover:underline">Criar conta</Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
