import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import {
  FileText,
  Home,
  Users,
  CheckCircle,
  TrendingUp,
  Shield,
  Clock,
  Star,
  ArrowRight,
  Check,
  AlertCircle,
  MapPin,
  Infinity as InfinityIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { useAuth } from "../../contexts/AuthContext";

export function Landing() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [showCadastro, setShowCadastro] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    senha: "",
    telefone: "",
    creci: "",
    plano: "",
  });

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess(false);

    if (formData.senha.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres");
      setLoading(false);
      return;
    }

    const { error: signUpError } = await signUp(
      formData.email,
      formData.senha,
      {
        nome: formData.nome,
        telefone: formData.telefone,
        creci: formData.creci,
        plano: formData.plano,
      }
    );

    if (signUpError) {
      setError(
        signUpError.message === 'User already registered'
          ? 'Este email já está cadastrado'
          : 'Erro ao criar conta. Tente novamente.'
      );
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
      setTimeout(() => {
        setShowCadastro(false);
        navigate("/login");
      }, 2000);
    }
  };

  const planos = [
    {
      nome: "Teste grátis",
      preco: "R$ 0",
      periodo: "",
      descricao: "Para conhecer o sistema",
      destaque: false,
      botao: "Fazer o teste grátis",
      recursos: [
        "1 estudo de viabilidade completo na tela",
        "Mapa de terrenos, zoneamento e incentivos",
        "Volumetria 3D e cenários de construção",
        "Para salvar e baixar o PDF, escolha um plano",
      ],
    },
    {
      nome: "Estudo avulso",
      preco: "R$ 80",
      periodo: "/estudo",
      descricao: "Para um terreno específico",
      destaque: false,
      botao: "Começar",
      recursos: [
        "1 estudo completo com número e PDF",
        "Outorga onerosa e pesquisa de mercado",
        "Orçamento preliminar da obra",
        "Remembramento de lotes vizinhos",
      ],
    },
    {
      nome: "Pacote 5 estudos",
      preco: "R$ 250",
      periodo: "/5 estudos",
      descricao: "R$ 50 por estudo",
      destaque: true,
      botao: "Começar",
      recursos: [
        "5 estudos completos com PDF",
        "Orçamento preliminar de cada obra",
        "Créditos sem prazo para usar",
        "Pagamento por PIX",
      ],
    },
    {
      nome: "Pacote 10 estudos",
      preco: "R$ 399,90",
      periodo: "/10 estudos",
      descricao: "R$ 39,99 por estudo",
      destaque: false,
      botao: "Começar",
      recursos: [
        "10 estudos completos com PDF",
        "Orçamento preliminar de cada obra",
        "Créditos sem prazo para usar",
        "Ideal para imobiliárias e construtoras",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/logo.svg" alt="Ajuda Imob Viabilidades" className="h-10" />
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login">
                <Button variant="outline">Entrar</Button>
              </Link>
              <Button onClick={() => navigate("/cadastro")}>
                Começar Grátis
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center space-y-6">
            <Badge className="bg-purple-100 text-purple-800 border-purple-200">
              Plataforma Profissional para Corretores
            </Badge>
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900">
              Avaliações e Contratos{" "}
              <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                Profissionais
              </span>
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Gere avaliações conforme NBR 14.653 e contratos completos de compra,
              venda e locação de forma rápida, profissional e totalmente automatizada.
            </p>
            <div className="flex gap-4 justify-center pt-4">
              <Button size="lg" onClick={() => navigate("/cadastro")} className="gap-2">
                Começar Agora
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Link to="/login">
                <Button size="lg" variant="outline">
                  Já tenho conta
                </Button>
              </Link>
            </div>
            <div className="flex items-center justify-center gap-8 pt-8 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span>Sem cartão de crédito</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span>7 dias grátis</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span>Cancele quando quiser</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Tudo que você precisa em uma plataforma
            </h2>
            <p className="text-lg text-gray-600">
              Ferramentas profissionais para impulsionar seu trabalho
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                  <FileText className="w-6 h-6 text-purple-600" />
                </div>
                <CardTitle>Avaliações NBR 14.653</CardTitle>
                <CardDescription>
                  Relatórios técnicos completos e profissionais seguindo as normas
                  brasileiras de avaliação de imóveis
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <CardTitle>Contratos Completos</CardTitle>
                <CardDescription>
                  Modelos de contratos juridicamente válidos para compra, venda,
                  locação, permuta e parcelamento
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                </div>
                <CardTitle>Gestão de Comissões</CardTitle>
                <CardDescription>
                  Controle completo de comissões com suporte para múltiplos
                  parceiros, agenciadores e imobiliárias
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-orange-600" />
                </div>
                <CardTitle>100% Legal</CardTitle>
                <CardDescription>
                  Todos os contratos seguem rigorosamente o Código Civil Brasileiro
                  e legislação vigente
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center mb-4">
                  <Clock className="w-6 h-6 text-pink-600" />
                </div>
                <CardTitle>Economia de Tempo</CardTitle>
                <CardDescription>
                  Gere documentos completos em minutos ao invés de horas. Mais
                  tempo para fechar negócios
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-4">
                  <Star className="w-6 h-6 text-indigo-600" />
                </div>
                <CardTitle>Personalização</CardTitle>
                <CardDescription>
                  Adicione seu logo, dados da imobiliária e customize os documentos
                  com sua identidade visual
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="relative pb-24 px-4 overflow-hidden bg-[#0b0720]" id="planos">
        {/* fundo: edifício em construção (render do próprio motor 3D), visível em cima à direita */}
        <div className="absolute inset-x-0 top-0 h-[560px] md:h-[640px]">
          <img src="/fundo-planos.jpg" alt="" aria-hidden="true" className="w-full h-full object-cover object-[78%_40%]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b0720] via-[#0b0720]/85 to-[#0b0720]/40 md:via-[#0b0720]/40 md:to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0720] via-transparent to-transparent" />
        </div>
        <div className="relative container mx-auto max-w-6xl">
          <div className="pt-24 md:pt-28 pb-16 md:pb-24 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-4 py-1.5 text-sm text-amber-200 mb-6 backdrop-blur-sm">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Por enquanto, só em <b className="text-white">Florianópolis/SC</b> · em breve em outras cidades</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-white leading-tight mb-5">
              Descubra o que dá para construir <span className="text-amber-300">antes</span> de comprar o terreno
            </h2>
            <p className="text-lg text-purple-100/90">
              Estudo completo de viabilidade para saber o <b className="text-white">real valor do terreno</b>: Plano Diretor, incentivos, outorga, volumetria 3D e orçamento da obra em um só estudo. Comece com um teste grátis e pague só pelos estudos que fizer, com PIX.
            </p>
          </div>

          <div className="mb-14 rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-400/15 via-white/5 to-transparent backdrop-blur-md p-6 md:p-8 text-white">
            <p className="text-amber-300 text-sm font-semibold uppercase tracking-wider mb-2">Para corretores de imóveis</p>
            <h3 className="text-2xl md:text-3xl font-bold mb-5">Você, corretor: faça o estudo <span className="text-amber-300">antes</span> de anunciar o terreno</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-purple-100/90">
              <div className="flex gap-3"><CheckCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" /><p><b className="text-white">Preço certo:</b> saiba quanto dá para construir e quanto o terreno realmente vale.</p></div>
              <div className="flex gap-3"><TrendingUp className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" /><p><b className="text-white">Argumento de venda:</b> mostre ao comprador a área construível, a volumetria 3D e o potencial de lucro.</p></div>
              <div className="flex gap-3"><Shield className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" /><p><b className="text-white">Captação mais forte:</b> chegue no proprietário com um estudo em PDF e ganhe a confiança dele.</p></div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {planos.map((plano, index) => (
              <Card
                key={index}
                className={`relative bg-white/95 backdrop-blur ${
                  plano.destaque
                    ? "border-amber-400 border-2 shadow-2xl shadow-amber-500/20 lg:-translate-y-2"
                    : "border-white/20 shadow-xl"
                }`}
              >
                {plano.destaque && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-amber-400 text-gray-900">
                      Mais escolhido
                    </Badge>
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="text-2xl">{plano.nome}</CardTitle>
                  <CardDescription>{plano.descricao}</CardDescription>
                  <div className="pt-4">
                    <div className="flex flex-wrap items-baseline gap-x-1">
                      <span className="text-3xl xl:text-4xl font-bold text-gray-900 whitespace-nowrap">
                        {plano.preco}
                      </span>
                      <span className="text-gray-600">{plano.periodo}</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 mb-6">
                    {plano.recursos.map((recurso, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">{recurso}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={plano.destaque ? "default" : "outline"}
                    onClick={() => navigate("/cadastro")}
                  >
                    {plano.botao}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-6 flex flex-wrap items-center gap-5 text-white">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center"><InfinityIcon className="w-7 h-7" /></div>
            <div className="flex-1 min-w-[260px]">
              <div className="flex items-center gap-2"><p className="text-xl font-bold">Plano mensal ilimitado</p><Badge className="bg-amber-400 text-gray-900">Em breve</Badge></div>
              <p className="text-purple-100/90 text-sm mt-1">Estudos ilimitados todo mês para imobiliárias, construtoras e escritórios de arquitetura e engenharia.</p>
            </div>
            <Button variant="outline" disabled className="bg-transparent border-white/40 text-white">Em breve</Button>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-gradient-to-br from-purple-600 to-blue-600">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Pronto para profissionalizar seu trabalho?
          </h2>
          <p className="text-xl text-purple-100 mb-8">
            Junte-se a centenas de corretores que já transformaram seus negócios
          </p>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => navigate("/cadastro")}
            className="gap-2"
          >
            Criar Conta Grátis
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-gray-50 py-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src="/logo-icone.svg" alt="" className="w-8 h-8" />
                <span className="font-bold text-gray-900">Ajuda Imob Viabilidades</span>
              </div>
              <p className="text-sm text-gray-600">
                Plataforma profissional para corretores de imóveis
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Produto</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>
                  <a href="#planos" className="hover:text-purple-600">
                    Planos
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Funcionalidades
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Documentação
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Suporte</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Central de Ajuda
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Contato
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Legal</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Termos de Uso
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-purple-600">
                    Política de Privacidade
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t mt-8 pt-8 text-center text-sm text-gray-600">
            © 2026 Ajuda Imob Viabilidades. Todos os direitos reservados.
          </div>
        </div>
      </footer>

      {/* Modal de Cadastro */}
      <Dialog open={showCadastro} onOpenChange={setShowCadastro}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Criar Conta Grátis</DialogTitle>
            <DialogDescription>
              Preencha seus dados para começar seu teste gratuito de 7 dias
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCadastro} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {success && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
                <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-green-800">
                  Conta criada com sucesso! Redirecionando para login...
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="nome">Nome Completo</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) =>
                  setFormData({ ...formData, nome: e.target.value })
                }
                placeholder="Seu nome completo"
                required
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder="seu@email.com"
                required
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                value={formData.senha}
                onChange={(e) =>
                  setFormData({ ...formData, senha: e.target.value })
                }
                placeholder="Mínimo 6 caracteres"
                required
                disabled={loading}
                minLength={6}
              />
            </div>
            <div>
              <Label htmlFor="telefone">Telefone/WhatsApp</Label>
              <Input
                id="telefone"
                value={formData.telefone}
                onChange={(e) =>
                  setFormData({ ...formData, telefone: e.target.value })
                }
                placeholder="(11) 99999-9999"
                required
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="creci">CRECI (opcional)</Label>
              <Input
                id="creci"
                value={formData.creci}
                onChange={(e) =>
                  setFormData({ ...formData, creci: e.target.value })
                }
                placeholder="123456-F (opcional)"
                disabled={loading}
              />
            </div>
            {formData.plano && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <div className="text-sm font-medium text-purple-900">
                  Plano selecionado: {formData.plano}
                </div>
                <div className="text-xs text-purple-700 mt-1">
                  7 dias grátis, depois{" "}
                  {planos.find((p) => p.nome === formData.plano)?.preco}/mês
                </div>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowCadastro(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="flex-1">
                Criar Conta
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
