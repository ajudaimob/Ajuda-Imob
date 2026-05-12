import { useParams, useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  Download,
  Share2,
  MapPin,
  Home,
  Ruler,
  Car,
  Calendar,
  FileText,
  Building,
  ArrowLeft,
  CheckCircle2,
  TrendingUp,
  User,
} from "lucide-react";

export function EvaluationView() {
  const { id } = useParams();
  const navigate = useNavigate();

  const evaluation = {
    id: id,
    matricula: "12345",
    solicitante: "Maria Silva Santos",
    address: "Rua das Flores, 123 - Centro",
    city: "São Paulo, SP",
    cep: "01310-100",
    tipo: "Apartamento",
    area: 85,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    valor: 850000,
    valorM2: 10000,
    date: "10/05/2026",
    status: "Concluída",
    photos: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800",
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
      "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=800",
    ],
    comparativos: [
      { endereco: "Rua das Acácias, 45", valor: 820000, area: 82, valorM2: 10000 },
      { endereco: "Av. Principal, 789", valor: 890000, area: 90, valorM2: 9889 },
      { endereco: "Rua dos Lírios, 234", valor: 870000, area: 88, valorM2: 9886 },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Avaliação Completa
            </h1>
            <p className="text-gray-500 mt-1">
              Matrícula: {evaluation.matricula} • Gerada em {evaluation.date}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Share2 className="w-4 h-4" />
            Compartilhar
          </Button>
          <Button className="gap-2">
            <Download className="w-4 h-4" />
            Baixar PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-2xl">{evaluation.address}</CardTitle>
                  <CardDescription className="mt-2 space-y-1">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {evaluation.city} • CEP: {evaluation.cep}
                    </div>
                    <div className="flex items-center gap-1">
                      <User className="w-4 h-4" />
                      <span>Solicitante: {evaluation.solicitante}</span>
                    </div>
                  </CardDescription>
                </div>
                <Badge className="bg-green-100 text-green-800 border-green-200">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  {evaluation.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <Home className="w-6 h-6 mx-auto text-gray-600 mb-2" />
                  <div className="text-2xl font-bold">{evaluation.quartos}</div>
                  <div className="text-xs text-gray-600">Quartos</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <Ruler className="w-6 h-6 mx-auto text-gray-600 mb-2" />
                  <div className="text-2xl font-bold">{evaluation.area}m²</div>
                  <div className="text-xs text-gray-600">Área Total</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <Car className="w-6 h-6 mx-auto text-gray-600 mb-2" />
                  <div className="text-2xl font-bold">{evaluation.vagas}</div>
                  <div className="text-xs text-gray-600">Vagas</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <Calendar className="w-6 h-6 mx-auto text-gray-600 mb-2" />
                  <div className="text-sm font-bold">{evaluation.date}</div>
                  <div className="text-xs text-gray-600">Data</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fotos do Imóvel</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {evaluation.photos.map((photo, index) => (
                  <div
                    key={index}
                    className="aspect-video bg-gray-100 rounded-lg overflow-hidden"
                  >
                    <img
                      src={photo}
                      alt={`Foto ${index + 1}`}
                      className="w-full h-full object-cover hover:scale-105 transition-transform cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Laudo Técnico - NBR 14.653</CardTitle>
              <CardDescription>
                Avaliação conforme normas da ABNT
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs defaultValue="resumo">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="resumo">Resumo</TabsTrigger>
                  <TabsTrigger value="metodologia">Metodologia</TabsTrigger>
                  <TabsTrigger value="comparativos">Comparativos</TabsTrigger>
                </TabsList>

                <TabsContent value="resumo" className="space-y-4 mt-4">
                  <div>
                    <h4 className="font-semibold mb-2">1. Identificação do Imóvel e Solicitante</h4>
                    <p className="text-sm text-gray-600 mb-2">
                      <strong>Solicitante:</strong> {evaluation.solicitante}
                    </p>
                    <p className="text-sm text-gray-600">
                      O imóvel avaliado trata-se de um apartamento localizado na {evaluation.address},
                      {evaluation.city}, com área privativa de {evaluation.area}m², composto por {evaluation.quartos} dormitórios,
                      {evaluation.banheiros} banheiros e {evaluation.vagas} vaga(s) de garagem.
                    </p>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="font-semibold mb-2">2. Objetivo da Avaliação</h4>
                    <p className="text-sm text-gray-600">
                      Determinar o valor de mercado do imóvel descrito, conforme NBR 14.653-2,
                      para fins de referência de mercado e subsídio para tomada de decisão.
                    </p>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="font-semibold mb-2">3. Características do Imóvel</h4>
                    <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                      <li>Tipo: {evaluation.tipo}</li>
                      <li>Estado de conservação: Bom</li>
                      <li>Padrão de acabamento: Médio/Alto</li>
                      <li>Localização: Região central valorizada</li>
                      <li>Infraestrutura: Completa (água, luz, esgoto, gás)</li>
                    </ul>
                  </div>
                </TabsContent>

                <TabsContent value="metodologia" className="space-y-4 mt-4">
                  <div>
                    <h4 className="font-semibold mb-2">Método Utilizado</h4>
                    <p className="text-sm text-gray-600">
                      Para a determinação do valor de mercado, foi utilizado o método comparativo direto
                      de dados de mercado, conforme previsto na NBR 14.653-2. Este método consiste na
                      identificação de imóveis semelhantes ao avaliando, recentemente negociados ou
                      ofertados no mercado, e tratamento técnico dos dados através de homogeneização.
                    </p>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="font-semibold mb-2">Grau de Fundamentação</h4>
                    <p className="text-sm text-gray-600">
                      O grau de fundamentação da avaliação é classificado como III, segundo critérios
                      da NBR 14.653-2, considerando a quantidade e qualidade dos dados de mercado
                      utilizados na pesquisa.
                    </p>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="font-semibold mb-2">Pesquisa de Mercado</h4>
                    <p className="text-sm text-gray-600">
                      Foram pesquisados {evaluation.comparativos.length} imóveis similares na mesma
                      região, considerando características como área, número de quartos, vagas de
                      garagem, estado de conservação e localização.
                    </p>
                  </div>
                </TabsContent>

                <TabsContent value="comparativos" className="space-y-4 mt-4">
                  <div>
                    <h4 className="font-semibold mb-2">Imóveis Comparativos</h4>
                    <div className="space-y-3">
                      {evaluation.comparativos.map((comp, index) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex justify-between items-start mb-2">
                            <h5 className="font-medium">Comparativo {index + 1}</h5>
                            <Badge variant="outline">
                              R$ {comp.valorM2.toLocaleString('pt-BR')}/m²
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{comp.endereco}</p>
                          <div className="grid grid-cols-3 gap-2 text-sm">
                            <div>
                              <span className="text-gray-500">Área:</span>{" "}
                              <span className="font-medium">{comp.area}m²</span>
                            </div>
                            <div>
                              <span className="text-gray-500">Valor:</span>{" "}
                              <span className="font-medium">
                                R$ {comp.valor.toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-500">Diferença:</span>{" "}
                              <span className="font-medium text-green-600">
                                {((comp.valor / evaluation.valor - 1) * 100).toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Valor da Avaliação</CardTitle>
              <CardDescription>Valor de mercado determinado</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center p-6 bg-blue-50 rounded-lg">
                <div className="text-sm text-gray-600 mb-2">Valor Total</div>
                <div className="text-4xl font-bold text-blue-600">
                  R$ {evaluation.valor.toLocaleString('pt-BR')}
                </div>
                <Separator className="my-4" />
                <div className="text-sm text-gray-600">Valor por m²</div>
                <div className="text-2xl font-semibold text-gray-900">
                  R$ {evaluation.valorM2.toLocaleString('pt-BR')}/m²
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Grau de Fundamentação</span>
                  <Badge variant="outline">III</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Grau de Precisão</span>
                  <Badge variant="outline">III</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Norma Aplicada</span>
                  <Badge variant="outline">NBR 14.653-2</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Análise de Mercado
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-gray-600 mb-1">Média da Região</div>
                <div className="text-xl font-semibold">
                  R$ {((evaluation.comparativos.reduce((acc, c) => acc + c.valorM2, 0) / evaluation.comparativos.length)).toLocaleString('pt-BR')}/m²
                </div>
              </div>
              <Separator />
              <div>
                <div className="text-sm text-gray-600 mb-2">Comparação com Mercado</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: "92%" }}
                    ></div>
                  </div>
                  <span className="text-sm font-medium">92%</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Valor competitivo em relação ao mercado local
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                Solicitante
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="text-sm">
                  <span className="text-gray-600">Nome:</span>{" "}
                  <span className="font-medium">{evaluation.solicitante}</span>
                </div>
                <div className="text-sm">
                  <span className="text-gray-600">Matrícula:</span>{" "}
                  <span className="font-medium">{evaluation.matricula}</span>
                </div>
                <div className="text-sm">
                  <span className="text-gray-600">Data Solicitação:</span>{" "}
                  <span className="font-medium">{evaluation.date}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Documentos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">Matrícula.pdf</span>
              </div>
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm flex-1">Escritura.pdf</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="w-5 h-5" />
                Responsável Técnico
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="text-sm">
                  <span className="text-gray-600">Nome:</span>{" "}
                  <span className="font-medium">João Corretor</span>
                </div>
                <div className="text-sm">
                  <span className="text-gray-600">CRECI:</span>{" "}
                  <span className="font-medium">123456-F</span>
                </div>
                <div className="text-sm">
                  <span className="text-gray-600">Data:</span>{" "}
                  <span className="font-medium">{evaluation.date}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
