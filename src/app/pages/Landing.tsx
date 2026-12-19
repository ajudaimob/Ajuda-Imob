import { Link, useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  FileText,
  Map as MapIcon,
  Box,
  Landmark,
  Calculator,
  TrendingUp,
  Shield,
  CheckCircle,
  ArrowRight,
  Check,
  MapPin,
  Upload,
  Infinity as InfinityIcon,
  CheckCircle2,
} from "lucide-react";

export function Landing() {
  const navigate = useNavigate();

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
        "A primeira avaliação também é grátis para ver",
      ],
    },
    {
      nome: "Viabilidade avulsa",
      preco: "R$ 150",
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
      nome: "5 viabilidades",
      preco: "R$ 499",
      periodo: "/5 estudos",
      descricao: "R$ 99,80 por estudo + 1 avaliação de brinde",
      destaque: true,
      botao: "Começar",
      recursos: [
        "5 estudos completos com PDF",
        "1 avaliação de imóvel de brinde",
        "Orçamento preliminar de cada obra",
        "Créditos sem prazo para usar",
        "Pagamento por PIX",
      ],
    },
    {
      nome: "10 viabilidades",
      preco: "R$ 850",
      periodo: "/10 estudos",
      descricao: "R$ 85 por estudo + 2 avaliações de brinde",
      destaque: false,
      botao: "Começar",
      recursos: [
        "10 estudos completos com PDF",
        "2 avaliações de imóvel de brinde",
        "Orçamento preliminar de cada obra",
        "Créditos sem prazo para usar",
        "Ideal para imobiliárias e construtoras",
      ],
    },
  ];

  const passos = [
    { icone: MapIcon, titulo: "Escolha o terreno no mapa", texto: "Clique no lote como no Geoportal da Prefeitura. Para remembramento, clique nos lotes vizinhos." },
    { icone: Upload, titulo: "Envie os 3 documentos", texto: "Matrícula atualizada, consulta de viabilidade (PMF) e consulta ambiental (Floram). O sistema confere cada um." },
    { icone: FileText, titulo: "Receba o estudo completo", texto: "O que dá para construir, volumetria 3D, outorga, valores de mercado e o PDF numerado para apresentar." },
  ];
  const recursos = [
    { icone: Landmark, cor: "bg-purple-100 text-purple-700", titulo: "Plano Diretor e incentivos", texto: "Zoneamento, índices, gabarito, afastamentos e os incentivos que aumentam o potencial do terreno." },
    { icone: Box, cor: "bg-blue-100 text-blue-700", titulo: "Volumetria 3D", texto: "Maquete do que pode ser construído em cada cenário, com implantação e corte." },
    { icone: TrendingUp, cor: "bg-green-100 text-green-700", titulo: "Outorga e mercado", texto: "Valor aproximado da outorga onerosa e pesquisa de anúncios num raio de 10 km." },
    { icone: Calculator, cor: "bg-amber-100 text-amber-700", titulo: "Orçamento da obra", texto: "Orçamento preliminar por padrão de acabamento, com impostos, corretagem, terreno e lucro estimado." },
    { icone: MapIcon, cor: "bg-pink-100 text-pink-700", titulo: "Remembramento", texto: "Junte lotes vizinhos e veja quanto o terreno somado passa a valer." },
    { icone: Shield, cor: "bg-indigo-100 text-indigo-700", titulo: "Equipes e empresas", texto: "Imobiliárias e construtoras acompanham os estudos de toda a equipe num só painel." },
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b bg-white/90 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <img src="/logo.svg" alt="Ajuda Imob Viabilidades" className="h-9 sm:h-10" />
            <nav className="flex items-center gap-2 sm:gap-4">
              <a href="#como-funciona" className="hidden md:inline text-sm text-gray-600 hover:text-purple-700">Como funciona</a>
              <a href="#planos" className="hidden md:inline text-sm text-gray-600 hover:text-purple-700">Planos</a>
              <Link to="/login"><Button variant="outline">Entrar</Button></Link>
              <Button onClick={() => navigate("/cadastro")}>Teste grátis</Button>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 pt-14 pb-16 bg-gradient-to-b from-purple-50 to-white">
        <div className="container mx-auto max-w-6xl grid lg:grid-cols-[1fr_1.15fr] gap-10 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-purple-100 text-purple-800 px-3 py-1 text-sm mb-5">
              <MapPin className="w-4 h-4" /> Terrenos em Florianópolis/SC · em breve outras cidades
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 leading-tight mb-5">
              Estudo de viabilidade de terrenos, <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">pronto em minutos</span>
            </h1>
            <p className="text-lg text-gray-600 mb-8">
              Para corretores, imobiliárias, construtoras, arquitetos e engenheiros. Saiba o que dá para construir, quanto custa a outorga, quanto vale o terreno e quanto a obra pode render.
            </p>
            <div className="flex flex-wrap gap-3 mb-6">
              <Button size="lg" className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600" onClick={() => navigate("/cadastro")}>
                Fazer meu estudo teste grátis <ArrowRight className="w-4 h-4" />
              </Button>
              <a href="#planos"><Button size="lg" variant="outline">Ver planos</Button></a>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
              <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-600" />1 estudo teste grátis</span>
              <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-600" />Sem mensalidade</span>
              <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-600" />Pagamento por PIX</span>
            </div>
          </div>
          <div className="relative">
            <div className="rounded-2xl overflow-hidden shadow-2xl ring-1 ring-gray-200 bg-white">
              <div className="px-4 py-2.5 border-b flex items-center justify-between text-xs text-gray-500">
                <span className="font-medium text-gray-800">VIA-2026-000012 · Ingleses · ARM-3.5</span><span>Uso misto 6 pav.</span>
              </div>
              <img src="/estudo-volumetria.jpg" alt="Volumetria 3D de um estudo de viabilidade" className="w-full" />
            </div>
            <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-6 sm:left-4 sm:right-4 grid grid-cols-3 gap-2">
              {[["Área construída", "3.746 m²"], ["Outorga aprox.", "R$ 605 mil"], ["Margem estimada", "17,5%"]].map(([r, v]) => (
                <div key={r} className="rounded-xl bg-white shadow-lg ring-1 ring-gray-100 px-3 py-2">
                  <p className="text-[11px] text-gray-500">{r}</p><p className="font-bold text-gray-900">{v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="py-20 px-4" id="como-funciona">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">Como funciona</h2>
            <p className="text-lg text-gray-600">Três passos. Sem os três documentos, o estudo não roda, para o resultado ser confiável.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {passos.map((p, i) => (
              <Card key={p.titulo} className="border-gray-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 text-white font-bold flex items-center justify-center">{i + 1}</span>
                    <p.icone className="w-5 h-5 text-purple-700" />
                  </div>
                  <h3 className="font-semibold text-lg text-gray-900 mb-2">{p.titulo}</h3>
                  <p className="text-gray-600 text-sm">{p.texto}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="text-center mt-20 mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">O que vem no estudo</h2>
            <p className="text-lg text-gray-600">Tudo num só lugar, com número próprio (VIA-AAAA-000001) e PDF profissional.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recursos.map((r) => (
              <Card key={r.titulo} className="border-gray-200 hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-3 ${r.cor}`}><r.icone className="w-6 h-6" /></div>
                  <CardTitle>{r.titulo}</CardTitle>
                  <CardDescription>{r.texto}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <div className="mt-16 rounded-3xl bg-gradient-to-br from-purple-700 to-blue-700 text-white p-8 md:p-12 grid md:grid-cols-[1.3fr_1fr] gap-8 items-center">
            <div>
              <p className="text-amber-300 text-sm font-semibold uppercase tracking-wider mb-2">Novo · módulo Avaliação</p>
              <h3 className="text-2xl md:text-4xl font-bold mb-4">Avaliação de imóvel no padrão oficial, pronta em minutos</h3>
              <p className="text-purple-100 text-lg">Apartamento, casa, sala, loja ou terreno: marque no mapa, envie a matrícula e o sistema busca os anúncios parecidos num raio de 10 km, calcula pela NBR 14653-2 e monta o PTAM no modelo da Resolução COFECI 1.066/2007, pronto para você assinar e entregar.</p>
            </div>
            <ul className="space-y-3 text-sm">
              {['Pesquisa de mercado automática com links dos anúncios', 'Homogeneização, saneamento e grau de fundamentação', 'Valor, faixa e valor por extenso', 'Seus dados, CRECI, CNAI, logomarca e assinatura', 'Relatório fotográfico e carteira do CRECI em anexo'].map((x) => (
                <li key={x} className="flex items-start gap-2"><CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />{x}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-gray-500 text-center mt-8 max-w-3xl mx-auto">
            Os estudos e orçamentos são preliminares: não substituem o projeto aprovado na Prefeitura nem o orçamento executivo. Os dados devem ser confirmados pelo responsável técnico.
          </p>
        </div>
      </section>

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

          <div className="mt-12">
            <h3 className="text-2xl md:text-3xl font-bold text-white mb-2">Avaliação de imóvel (PTAM ou laudo)</h3>
            <p className="text-purple-100/90 mb-6">Pesquisa de anúncios em 10 km, cálculo pela NBR 14653 e documento com a sua marca e assinatura.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[["Avaliação avulsa", "R$ 100", "/avaliação", "Para um imóvel específico"], ["5 avaliações", "R$ 400", "/5 avaliações", "R$ 80 por avaliação"], ["10 avaliações", "R$ 650", "/10 avaliações", "R$ 65 por avaliação"]].map(([n, pr, per, d], i) => (
                <Card key={n} className={`bg-white/95 ${i === 1 ? "border-amber-400 border-2" : "border-white/20"} shadow-xl`}>
                  <CardHeader>
                    <CardTitle className="text-xl">{n}</CardTitle>
                    <CardDescription>{d}</CardDescription>
                    <div className="pt-3 flex items-baseline gap-1"><span className="text-3xl font-bold text-gray-900">{pr}</span><span className="text-gray-600">{per}</span></div>
                  </CardHeader>
                  <CardContent><Button className="w-full" variant={i === 1 ? "default" : "outline"} onClick={() => navigate("/cadastro")}>Começar</Button></CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-6 text-white">
            <div className="flex flex-wrap items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center"><InfinityIcon className="w-7 h-7" /></div>
              <div className="flex items-center gap-2"><p className="text-xl font-bold">Planos mensais ilimitados</p><Badge className="bg-amber-400 text-gray-900">Em breve</Badge></div>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              {[["Só viabilidades", "Estudos de viabilidade ilimitados todo mês"], ["Só avaliações", "Avaliações de imóvel ilimitadas todo mês"], ["Viabilidades + avaliações", "Os dois ilimitados, para imobiliárias, construtoras e escritórios"]].map(([n, d]) => (
                <div key={n} className="rounded-xl bg-white/10 border border-white/15 p-4"><p className="font-semibold">{n}</p><p className="text-purple-100/90">{d}</p></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="py-20 px-4 bg-gradient-to-br from-purple-600 to-blue-600">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Seu próximo terreno merece um estudo antes da decisão</h2>
          <p className="text-xl text-purple-100 mb-8">Faça o primeiro estudo e a primeira avaliação grátis e veja o resultado completo na tela.</p>
          <Button size="lg" variant="secondary" onClick={() => navigate("/cadastro")} className="gap-2">
            Criar conta e fazer o teste <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </section>

      <footer className="border-t bg-gray-50 py-10 px-4">
        <div className="container mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <img src="/logo-icone.svg" alt="" className="w-8 h-8" />
              <span className="font-bold text-gray-900">Ajuda Imob Viabilidades</span>
            </div>
            <p className="text-sm text-gray-600">Estudos de viabilidade de terrenos · Florianópolis/SC</p>
          </div>
          <nav className="flex flex-wrap gap-5 text-sm text-gray-600">
            <a href="#como-funciona" className="hover:text-purple-600">Como funciona</a>
            <a href="#planos" className="hover:text-purple-600">Planos</a>
            <Link to="/login" className="hover:text-purple-600">Entrar</Link>
            <Link to="/cadastro" className="hover:text-purple-600">Criar conta</Link>
          </nav>
          <p className="w-full text-center text-sm text-gray-500 border-t pt-6">© {new Date().getFullYear()} Ajuda Imob Viabilidades. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
