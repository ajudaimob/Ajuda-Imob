import { useState } from "react";
import { useParams, useNavigate } from "react-router";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { Textarea } from "../components/ui/textarea";
import { contratoCompraVendaFinanciamento } from "../utils/contract-templates";
import {
  Download,
  Share2,
  ArrowLeft,
  Edit,
  Save,
  FileText,
  CheckCircle,
} from "lucide-react";

export function ContractView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);

  const [contractText, setContractText] = useState(
    contratoCompraVendaFinanciamento
      .replace('[NOME_VENDEDOR]', 'CARLOS EDUARDO MENDES')
      .replace(/\[NACIONALIDADE\]/g, 'brasileiro')
      .replace(/\[ESTADO_CIVIL\]/g, 'casado')
      .replace('[REGIME_CASAMENTO]', 'sob o regime de COMUNHÃO PARCIAL DE BENS com PAULA MENDES COSTA, brasileira, portadora do RG nº 11.222.333-4 SSP/SP e CPF nº 111.222.333-44')
      .replace('[DOC_VENDEDOR]', 'RG nº 12.345.678-9 SSP/SP')
      .replace(/\[CPF_VENDEDOR\]/g, '123.456.789-00')
      .replace('[ENDERECO_VENDEDOR]', 'Rua Exemplo, nº 100, Bairro Centro, São Paulo/SP, CEP 01000-000')
      .replace('[CONJUGE_VENDEDOR]', '')
      .replace('[NOME_COMPRADOR]', 'MARIA SILVA SANTOS')
      .replace('[DOC_COMPRADOR]', 'RG nº 98.765.432-1 SSP/SP')
      .replace(/\[CPF_COMPRADOR\]/g, '987.654.321-00')
      .replace('[ENDERECO_COMPRADOR]', 'Rua Amostra, nº 200, Bairro Jardins, São Paulo/SP, CEP 02000-000')
      .replace('[CONJUGE_COMPRADOR]', '')
      .replace('[ENDERECO_IMOVEL]', 'Rua das Flores, nº 123, Bairro Centro, São Paulo/SP, CEP 01310-100')
      .replace('[MATRICULA]', '12345')
      .replace('[AREA]', '85')
      .replace('[DESCRICAO_IMOVEL]', 'composto por 3 (três) dormitórios, 2 (dois) banheiros, sala, cozinha, área de serviço e 2 (duas) vagas de garagem')
      .replace('[VALOR_TOTAL]', '850.000,00')
      .replace('[VALOR_EXTENSO]', 'oitocentos e cinquenta mil reais')
      .replace('[VALOR_ENTRADA]', '85.000,00')
      .replace('[ENTRADA_EXTENSO]', 'oitenta e cinco mil reais')
      .replace('[DATA_ENTRADA]', '10/05/2026')
      .replace('[VALOR_FINANCIAMENTO]', '765.000,00')
      .replace('[SALDO_EXTENSO]', 'setecentos e sessenta e cinco mil reais')
      .replace('[BANCO]', 'Banco XYZ')
      .replace('[PRAZO_FINANCIAMENTO]', '180 (cento e oitenta)')
      .replace('[PRAZO_DOCUMENTOS]', '15 (quinze)')
      .replace('[PRAZO_APROVACAO]', '60 (sessenta)')
      .replace('[PRAZO_ESCRITURA]', '30 (trinta)')
      .replace('[ITENS_INCLUSOS]', 'Ar condicionado split 12.000 BTUs instalado na sala de estar, fogão cooktop 4 bocas em vidro temperado, forno elétrico de embutir, armários planejados da cozinha em MDF com acabamento em laca branca, armário planejado do dormitório principal, box de vidro temperado 8mm do banheiro social, cortinas rolô blackout dos dormitórios, persiana horizontal da sala, lustre pendente da sala de jantar')
      .replace('[DATA_POSSE_PRECARIA]', '25/05/2026')
      .replace('[DATA_POSSE_DEFINITIVA]', '15/09/2026')
      .replace('[CONDICOES_POSSE_PRECARIA]', 'O COMPRADOR deverá manter o imóvel em perfeito estado de conservação, não podendo realizar obras ou modificações estruturais sem prévia e expressa autorização do VENDEDOR. O não pagamento de qualquer parcela implicará na rescisão automática deste contrato e na retomada imediata do imóvel pelo VENDEDOR.')
      .replace(/\[CLAUSULA_ANUENCIA\]/g, '\n\nCLÁUSULA SEXTA - DA ANUÊNCIA CONJUGAL\nO cônjuge do VENDEDOR, PAULA MENDES COSTA, declara estar ciente e de pleno acordo com a presente transação, outorgando expressa anuência para a venda do imóvel objeto deste contrato, nos termos do art. 1.647, inciso I, do Código Civil Brasileiro.\n')
      .replace('[NOME_CORRETOR]', 'João Silva Corretor')
      .replace('[CRECI_CORRETOR]', '123456-F')
      .replace('[CPF_CORRETOR]', '111.222.333-44')
      .replace('[IMOBILIARIA_INFO]', ', representando a Imobiliária Prime Negócios, inscrita no CRECI sob nº 5678-J, CNPJ nº 12.345.678/0001-90, com sede na Av. Paulista, nº 1000, São Paulo/SP')
      .replace('[AGENCIADOR_INFO]', ', em conjunto com Maria Santos Agenciadora, brasileira, inscrita no CRECI sob nº 789012-F, CPF nº 555.666.777-88')
      .replace('[PARCEIROS_INFO]', ', em parceria com Roberto Lima Corretor, brasileiro, inscrito no CRECI sob nº 345678-F, CPF nº 999.888.777-66')
      .replace('[VALOR_COMISSAO_TOTAL]', '56.000,00')
      .replace('[COMISSAO_TOTAL_EXTENSO]', 'cinquenta e seis mil reais')
      .replace('[PERCENTUAL_COMISSAO_TOTAL]', '6,59')
      .replace('[VALOR_COMISSAO_CORRETOR]', '31.000,00')
      .replace('[COMISSAO_CORRETOR_EXTENSO]', 'trinta e um mil reais')
      .replace('[AGENCIADOR_VALOR]', '\nb) Agenciador Maria Santos Agenciadora: R$ 15.000,00 (quinze mil reais);')
      .replace('[PARCEIROS_VALORES]', '\nc) Parceiro Roberto Lima Corretor: R$ 10.000,00 (dez mil reais);')
      .replace('[RESPONSAVEL_COMISSAO]', 'VENDEDOR')
      .replace('[FORMA_PAGAMENTO_COMISSAO]', '50% (cinquenta por cento) na assinatura deste contrato e 50% (cinquenta por cento) na assinatura da escritura pública')
      .replace('[COMARCA]', 'São Paulo/SP')
      .replace('[CIDADE]', 'São Paulo')
      .replace('[DATA]', '10 de maio de 2026')
      .replace('[ASSINATURA_CONJUGE_VENDEDOR]', '\n_____________________________________________\nPAULA MENDES COSTA\nCÔNJUGE DO VENDEDOR (Anuente) - CPF: 111.222.333-44\n')
      .replace('[ASSINATURA_CONJUGE_COMPRADOR]', '')
  );

  const contract = {
    id: id,
    tipo: "Compra e Venda com Financiamento",
    comprador: "Maria Silva Santos",
    vendedor: "Carlos Eduardo Mendes",
    imovel: "Rua das Flores, 123 - Centro, São Paulo/SP",
    valor: "R$ 850.000,00",
    possePrecaria: "25/05/2026",
    posseDefinitiva: "15/09/2026",
    prazoFinanciamento: "60 dias",
    comissaoTotal: "6,59% - R$ 56.000,00",
    comissoes: [
      { tipo: "Corretor Principal", nome: "João Silva Corretor - CRECI 123456-F", valor: "R$ 31.000,00" },
      { tipo: "Agenciador", nome: "Maria Santos Agenciadora - CRECI 789012-F", valor: "R$ 15.000,00" },
      { tipo: "Parceiro", nome: "Roberto Lima Corretor - CRECI 345678-F", valor: "R$ 10.000,00" },
    ],
    imobiliaria: "Imobiliária Prime Negócios - CRECI 5678-J",
    status: "Assinado",
    date: "10/05/2026",
  };

  const handleSave = () => {
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate("/dashboard/contratos")}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Contrato de {contract.tipo}
            </h1>
            <p className="text-gray-500 mt-1">
              Gerado em {contract.date}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {isEditing ? (
            <Button onClick={handleSave} className="gap-2">
              <Save className="w-4 h-4" />
              Salvar Alterações
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setIsEditing(true)} className="gap-2">
                <Edit className="w-4 h-4" />
                Editar
              </Button>
              <Button variant="outline" className="gap-2">
                <Share2 className="w-4 h-4" />
                Compartilhar
              </Button>
              <Button className="gap-2">
                <Download className="w-4 h-4" />
                Baixar PDF
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Documento do Contrato
                </CardTitle>
                <Badge className="bg-green-100 text-green-800 border-green-200">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  {contract.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <Textarea
                  value={contractText}
                  onChange={(e) => setContractText(e.target.value)}
                  className="font-mono text-sm min-h-[800px] whitespace-pre-wrap"
                />
              ) : (
                <div className="bg-white p-8 border rounded-lg">
                  <div className="max-w-4xl mx-auto font-serif text-sm leading-relaxed whitespace-pre-wrap">
                    {contractText}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Informações do Contrato</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-gray-600">Tipo</div>
                <div className="font-semibold">{contract.tipo}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Comprador</div>
                <div className="font-semibold">{contract.comprador}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Vendedor</div>
                <div className="font-semibold">{contract.vendedor}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Imóvel</div>
                <div className="font-semibold text-sm">{contract.imovel}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Posse Precária</div>
                <div className="font-semibold">{contract.possePrecaria}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Posse Definitiva</div>
                <div className="font-semibold">{contract.posseDefinitiva}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Prazo Financiamento</div>
                <div className="font-semibold">{contract.prazoFinanciamento}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Data</div>
                <div className="font-semibold">{contract.date}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Comissões</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-gray-600">Total</div>
                <div className="font-semibold text-lg text-green-600">{contract.comissaoTotal}</div>
              </div>
              <Separator />
              <div className="space-y-3">
                <div className="text-sm text-gray-600 font-semibold">Distribuição:</div>
                {contract.comissoes.map((comissao, index) => (
                  <div key={index} className="pl-2 border-l-2 border-blue-200">
                    <div className="text-xs text-gray-500">{comissao.tipo}</div>
                    <div className="text-sm font-medium">{comissao.nome}</div>
                    <div className="text-sm text-green-600 font-semibold">{comissao.valor}</div>
                  </div>
                ))}
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Imobiliária</div>
                <div className="font-semibold text-sm">{contract.imobiliaria}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Partes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-gray-600">Comprador</div>
                <div className="font-semibold">{contract.comprador}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Vendedor</div>
                <div className="font-semibold">{contract.vendedor}</div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600">Imóvel</div>
                <div className="font-semibold text-sm">{contract.imovel}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documentos Anexados</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">RG_Comprador.pdf</span>
              </div>
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">CPF_Comprador.pdf</span>
              </div>
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">RG_Vendedor.pdf</span>
              </div>
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">Matricula.pdf</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ações Rápidas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Download className="w-4 h-4" />
                Baixar em Word
              </Button>
              <Button variant="outline" className="w-full justify-start gap-2">
                <Share2 className="w-4 h-4" />
                Enviar por E-mail
              </Button>
              <Button variant="outline" className="w-full justify-start gap-2">
                <FileText className="w-4 h-4" />
                Imprimir Contrato
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
