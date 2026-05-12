import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { CreditCard, Smartphone, Barcode, Check, ArrowLeft, AlertCircle } from "lucide-react";
import { criarPagamento } from "../services/mercadopago";

const planos = {
  unico: {
    nome: "Único",
    preco: 29.90,
    precoFormatado: "R$ 29,90",
    periodo: "Pagamento único",
    descricao: "1 contrato OU 1 avaliação",
  },
  basico: {
    nome: "Básico",
    preco: 89.90,
    precoFormatado: "R$ 89,90",
    periodo: "Mensal",
    descricao: "5 contratos + 5 avaliações/mês",
  },
  profissional: {
    nome: "Profissional",
    preco: 197.00,
    precoFormatado: "R$ 197,00",
    periodo: "Mensal",
    descricao: "Contratos e avaliações ilimitados",
  },
};

export function Checkout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planoId = searchParams.get("plano") as keyof typeof planos || "basico";
  const plano = planos[planoId];

  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");

  // Dados do formulário
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");


  const handlePagamento = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErro("");

    // Validação básica
    if (!nome || !email || !cpf || !telefone) {
      setErro("Por favor, preencha todos os dados pessoais");
      setLoading(false);
      return;
    }

    try {
      // Criar pagamento no Mercado Pago
      const { initPoint } = await criarPagamento(
        {
          nome: plano.nome,
          preco: plano.preco,
          descricao: plano.descricao,
        },
        {
          nome,
          email,
          cpf,
          telefone,
        }
      );

      // Redirecionar para checkout do Mercado Pago
      window.location.href = initPoint;

    } catch (error: any) {
      console.error("Erro ao processar pagamento:", error);
      setErro(error.message || "Erro ao processar pagamento. Tente novamente.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-4">
      <div className="max-w-5xl mx-auto py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Resumo do Plano */}
          <div className="md:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Resumo do Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-gradient-to-br from-purple-100 to-blue-100 rounded-lg">
                  <h3 className="font-bold text-lg">{plano.nome}</h3>
                  <p className="text-sm text-gray-600 mt-1">{plano.descricao}</p>
                  <div className="mt-4">
                    <div className="text-3xl font-bold text-purple-600">
                      {plano.precoFormatado}
                    </div>
                    <div className="text-sm text-gray-600">{plano.periodo}</div>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-semibold">{plano.precoFormatado}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Desconto</span>
                    <span className="font-semibold text-green-600">R$ 0,00</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between">
                    <span className="font-bold">Total</span>
                    <span className="font-bold text-lg text-purple-600">
                      {plano.precoFormatado}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="w-4 h-4 text-green-600" />
                    <span>Pagamento seguro</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="w-4 h-4 text-green-600" />
                    <span>Cancele quando quiser</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="w-4 h-4 text-green-600" />
                    <span>Suporte incluso</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Formulário de Pagamento */}
          <div className="md:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Dados de Pagamento</CardTitle>
                <CardDescription>
                  Escolha a forma de pagamento e preencha seus dados
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePagamento} className="space-y-6">
                  {/* Dados Pessoais */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-lg">Dados Pessoais</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="nome">Nome Completo</Label>
                        <Input
                          id="nome"
                          value={nome}
                          onChange={(e) => setNome(e.target.value)}
                          placeholder="Seu nome completo"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cpf">CPF</Label>
                        <Input
                          id="cpf"
                          value={cpf}
                          onChange={(e) => setCpf(e.target.value)}
                          placeholder="000.000.000-00"
                          required
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="email">E-mail</Label>
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="seu@email.com"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="telefone">Telefone</Label>
                        <Input
                          id="telefone"
                          value={telefone}
                          onChange={(e) => setTelefone(e.target.value)}
                          placeholder="(00) 00000-0000"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Informação sobre pagamento */}
                  <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 border-2 border-purple-200 rounded-lg">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                        <Check className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-purple-900 mb-2">
                          Pagamento Seguro via Mercado Pago
                        </h4>
                        <p className="text-sm text-purple-800 mb-3">
                          Você será redirecionado para o Mercado Pago onde poderá escolher:
                        </p>
                        <ul className="space-y-1 text-sm text-purple-700">
                          <li className="flex items-center gap-2">
                            <Smartphone className="w-4 h-4" />
                            <span><strong>PIX</strong> - Aprovação instantânea</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4" />
                            <span><strong>Cartão de Crédito</strong> - Parcelamento disponível</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Barcode className="w-4 h-4" />
                            <span><strong>Boleto</strong> - Compensação em 1-3 dias úteis</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Mensagem de erro */}
                  {erro && (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">Erro ao processar</h4>
                        <p className="text-sm text-red-800">{erro}</p>
                      </div>
                    </div>
                  )}

                  {/* Botão de Confirmar */}
                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={loading}
                  >
                    {loading ? "Redirecionando para pagamento..." : `Ir para Pagamento - ${plano.precoFormatado}`}
                  </Button>

                  <p className="text-xs text-center text-gray-500">
                    Ao confirmar, você concorda com nossos Termos de Uso e Política de Privacidade
                  </p>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
