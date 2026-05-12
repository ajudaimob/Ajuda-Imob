import { useState } from "react";
import { useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "../components/ui/radio-group";
import { Upload, FileText, User, Home, DollarSign, Building, Plus } from "lucide-react";

export function NewContract() {
  const navigate = useNavigate();
  const [contractType, setContractType] = useState<"compra-venda" | "aluguel">("compra-venda");
  const [contractSubType, setContractSubType] = useState<"financiamento" | "vista" | "parcelamento" | "permuta">("financiamento");
  const [currentTab, setCurrentTab] = useState("tipo");
  const [uploadedDocs, setUploadedDocs] = useState<{comprador?: string[], vendedor?: string[], imovel?: string[]}>({});
  const [compradorTipo, setCompradorTipo] = useState<"fisica" | "juridica">("fisica");
  const [vendedorTipo, setVendedorTipo] = useState<"fisica" | "juridica">("fisica");
  const [compradorEstadoCivil, setCompradorEstadoCivil] = useState("");
  const [vendedorEstadoCivil, setVendedorEstadoCivil] = useState("");
  const [compradorNacionalidade, setCompradorNacionalidade] = useState<"brasileiro" | "estrangeiro">("brasileiro");
  const [vendedorNacionalidade, setVendedorNacionalidade] = useState<"brasileiro" | "estrangeiro">("brasileiro");
  const [conjugeCompradorNacionalidade, setConjugeCompradorNacionalidade] = useState<"brasileiro" | "estrangeiro">("brasileiro");
  const [conjugeVendedorNacionalidade, setConjugeVendedorNacionalidade] = useState<"brasileiro" | "estrangeiro">("brasileiro");
  const [parceiros, setParceiros] = useState<Array<{tipo: "corretor" | "imobiliaria", nome: string}>>([]);

  const handleDocUpload = (tipo: "comprador" | "vendedor" | "imovel", e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newDocs = Array.from(files).map(file => file.name);
      setUploadedDocs(prev => ({
        ...prev,
        [tipo]: [...(prev[tipo] || []), ...newDocs]
      }));
    }
  };

  const handleSubmit = () => {
    navigate("/dashboard/contrato/1");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Novo Contrato</h1>
        <p className="text-gray-500 mt-1">
          Crie contratos de compra, venda ou aluguel em minutos
        </p>
      </div>

      <Tabs value={currentTab} onValueChange={setCurrentTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="tipo">Tipo</TabsTrigger>
          <TabsTrigger value="partes">Partes</TabsTrigger>
          <TabsTrigger value="imovel">Imóvel</TabsTrigger>
          <TabsTrigger value="valores">Valores</TabsTrigger>
          <TabsTrigger value="corretagem">Corretagem</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
        </TabsList>

        <TabsContent value="tipo" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Selecione o Tipo de Contrato</CardTitle>
              <CardDescription>
                Escolha entre contrato de compra e venda ou aluguel
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <RadioGroup value={contractType} onValueChange={(value) => setContractType(value as any)}>
                <div className="flex items-center space-x-2 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <RadioGroupItem value="compra-venda" id="compra-venda" />
                  <Label htmlFor="compra-venda" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Building className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <div className="font-semibold">Contrato de Compra e Venda</div>
                        <div className="text-sm text-gray-500">
                          Para transações de compra e venda de imóveis
                        </div>
                      </div>
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <RadioGroupItem value="aluguel" id="aluguel" />
                  <Label htmlFor="aluguel" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                        <Home className="w-6 h-6 text-purple-600" />
                      </div>
                      <div>
                        <div className="font-semibold">Contrato de Locação</div>
                        <div className="text-sm text-gray-500">
                          Para aluguel residencial ou comercial
                        </div>
                      </div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>

              {contractType === "compra-venda" && (
                <div className="space-y-3 p-4 border-t mt-4">
                  <h3 className="font-semibold">Modalidade de Compra e Venda</h3>
                  <RadioGroup value={contractSubType} onValueChange={(value) => setContractSubType(value as any)}>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="financiamento" id="financiamento" />
                      <Label htmlFor="financiamento" className="flex-1 cursor-pointer">
                        <div className="font-medium">Com Financiamento Bancário</div>
                        <div className="text-xs text-gray-500">Saldo pago através de financiamento</div>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="vista" id="vista" />
                      <Label htmlFor="vista" className="flex-1 cursor-pointer">
                        <div className="font-medium">À Vista</div>
                        <div className="text-xs text-gray-500">Pagamento integral em uma única parcela</div>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="parcelamento" id="parcelamento" />
                      <Label htmlFor="parcelamento" className="flex-1 cursor-pointer">
                        <div className="font-medium">Parcelamento Direto</div>
                        <div className="text-xs text-gray-500">Pagamento dividido diretamente com o vendedor</div>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <RadioGroupItem value="permuta" id="permuta" />
                      <Label htmlFor="permuta" className="flex-1 cursor-pointer">
                        <div className="font-medium">Permuta</div>
                        <div className="text-xs text-gray-500">Troca de imóveis com ou sem torna</div>
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
              )}

              <Button onClick={() => setCurrentTab("partes")} className="w-full">
                Próximo: Dados das Partes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="partes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>
                {contractType === "compra-venda" ? "Comprador e Vendedor" : "Locatário e Locador"}
              </CardTitle>
              <CardDescription>
                Dados das partes envolvidas no contrato
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <User className="w-5 h-5" />
                  {contractType === "compra-venda" ? "Comprador" : "Locatário"}
                </h3>

                <div className="space-y-2">
                  <Label>Tipo de Pessoa</Label>
                  <RadioGroup value={compradorTipo} onValueChange={(value) => setCompradorTipo(value as any)}>
                    <div className="flex gap-4">
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="fisica" id="comprador-fisica" />
                        <Label htmlFor="comprador-fisica" className="cursor-pointer">Pessoa Física</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="juridica" id="comprador-juridica" />
                        <Label htmlFor="comprador-juridica" className="cursor-pointer">Pessoa Jurídica</Label>
                      </div>
                    </div>
                  </RadioGroup>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{compradorTipo === "fisica" ? "Nome Completo" : "Razão Social"}</Label>
                    <Input placeholder={compradorTipo === "fisica" ? "Nome completo" : "Nome da empresa"} />
                  </div>
                  <div className="space-y-2">
                    <Label>{compradorTipo === "fisica" ? "CPF" : "CNPJ"}</Label>
                    <Input placeholder={compradorTipo === "fisica" ? "000.000.000-00" : "00.000.000/0000-00"} />
                  </div>
                </div>

                {compradorTipo === "fisica" ? (
                  <>
                    <div className="space-y-2">
                      <Label>Nacionalidade</Label>
                      <RadioGroup value={compradorNacionalidade} onValueChange={(value) => setCompradorNacionalidade(value as any)}>
                        <div className="flex gap-4">
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="brasileiro" id="comprador-brasileiro" />
                            <Label htmlFor="comprador-brasileiro" className="cursor-pointer">Brasileiro(a)</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="estrangeiro" id="comprador-estrangeiro" />
                            <Label htmlFor="comprador-estrangeiro" className="cursor-pointer">Estrangeiro(a)</Label>
                          </div>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{compradorNacionalidade === "brasileiro" ? "RG" : "Passaporte/Doc. Estrangeiro"}</Label>
                        <Input placeholder={compradorNacionalidade === "brasileiro" ? "00.000.000-0" : "Número do passaporte"} />
                      </div>
                      <div className="space-y-2">
                        <Label>Estado Civil</Label>
                        <select
                          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          value={compradorEstadoCivil}
                          onChange={(e) => setCompradorEstadoCivil(e.target.value)}
                        >
                          <option value="">Selecione...</option>
                          <option value="Solteiro(a)">Solteiro(a)</option>
                          <option value="Casado(a)">Casado(a)</option>
                          <option value="Divorciado(a)">Divorciado(a)</option>
                          <option value="Viúvo(a)">Viúvo(a)</option>
                          <option value="União Estável">União Estável</option>
                        </select>
                      </div>
                    </div>

                    {compradorNacionalidade === "estrangeiro" && (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>País de Origem</Label>
                          <Input placeholder="Ex: Estados Unidos, Portugal, etc." />
                        </div>
                        <div className="space-y-2">
                          <Label>RNE (Registro Nacional de Estrangeiro)</Label>
                          <Input placeholder="Número do RNE (se houver)" />
                        </div>
                      </div>
                    )}

                    {(compradorEstadoCivil === "Casado(a)" || compradorEstadoCivil === "União Estável") && (
                      <>
                        <div className="space-y-2">
                          <Label>Regime de Casamento</Label>
                          <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                            <option value="">Selecione...</option>
                            <option value="Comunhão Parcial de Bens">Comunhão Parcial de Bens</option>
                            <option value="Comunhão Universal de Bens">Comunhão Universal de Bens</option>
                            <option value="Separação Total de Bens">Separação Total de Bens</option>
                            <option value="Participação Final nos Aquestos">Participação Final nos Aquestos</option>
                          </select>
                        </div>

                        <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
                          <h4 className="font-semibold text-sm">Dados do Cônjuge</h4>
                          <div className="space-y-2">
                            <Label>Nacionalidade do Cônjuge</Label>
                            <RadioGroup value={conjugeCompradorNacionalidade} onValueChange={(value) => setConjugeCompradorNacionalidade(value as any)}>
                              <div className="flex gap-4">
                                <div className="flex items-center space-x-2">
                                  <RadioGroupItem value="brasileiro" id="conjuge-comprador-brasileiro" />
                                  <Label htmlFor="conjuge-comprador-brasileiro" className="cursor-pointer">Brasileiro(a)</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <RadioGroupItem value="estrangeiro" id="conjuge-comprador-estrangeiro" />
                                  <Label htmlFor="conjuge-comprador-estrangeiro" className="cursor-pointer">Estrangeiro(a)</Label>
                                </div>
                              </div>
                            </RadioGroup>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Nome do Cônjuge</Label>
                              <Input placeholder="Nome completo do cônjuge" />
                            </div>
                            <div className="space-y-2">
                              <Label>CPF do Cônjuge</Label>
                              <Input placeholder="000.000.000-00" />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label>{conjugeCompradorNacionalidade === "brasileiro" ? "RG do Cônjuge" : "Passaporte/Doc. Estrangeiro"}</Label>
                            <Input placeholder={conjugeCompradorNacionalidade === "brasileiro" ? "00.000.000-0" : "Número do passaporte"} />
                          </div>
                          {conjugeCompradorNacionalidade === "estrangeiro" && (
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>País de Origem</Label>
                                <Input placeholder="Ex: Estados Unidos, Portugal, etc." />
                              </div>
                              <div className="space-y-2">
                                <Label>RNE</Label>
                                <Input placeholder="Número do RNE (se houver)" />
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Inscrição Estadual</Label>
                      <Input placeholder="000.000.000.000" />
                    </div>
                    <div className="space-y-2">
                      <Label>Representante Legal</Label>
                      <Input placeholder="Nome do representante" />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Endereço Completo</Label>
                  <Input placeholder="Rua, número, complemento, bairro, cidade, estado" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>E-mail</Label>
                    <Input type="email" placeholder="email@exemplo.com" />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone</Label>
                    <Input placeholder="(00) 00000-0000" />
                  </div>
                </div>
              </div>

              <div className="border-t pt-6 space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <User className="w-5 h-5" />
                  {contractType === "compra-venda" ? "Vendedor" : "Locador"}
                </h3>

                <div className="space-y-2">
                  <Label>Tipo de Pessoa</Label>
                  <RadioGroup value={vendedorTipo} onValueChange={(value) => setVendedorTipo(value as any)}>
                    <div className="flex gap-4">
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="fisica" id="vendedor-fisica" />
                        <Label htmlFor="vendedor-fisica" className="cursor-pointer">Pessoa Física</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="juridica" id="vendedor-juridica" />
                        <Label htmlFor="vendedor-juridica" className="cursor-pointer">Pessoa Jurídica</Label>
                      </div>
                    </div>
                  </RadioGroup>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{vendedorTipo === "fisica" ? "Nome Completo" : "Razão Social"}</Label>
                    <Input placeholder={vendedorTipo === "fisica" ? "Nome completo" : "Nome da empresa"} />
                  </div>
                  <div className="space-y-2">
                    <Label>{vendedorTipo === "fisica" ? "CPF" : "CNPJ"}</Label>
                    <Input placeholder={vendedorTipo === "fisica" ? "000.000.000-00" : "00.000.000/0000-00"} />
                  </div>
                </div>

                {vendedorTipo === "fisica" ? (
                  <>
                    <div className="space-y-2">
                      <Label>Nacionalidade</Label>
                      <RadioGroup value={vendedorNacionalidade} onValueChange={(value) => setVendedorNacionalidade(value as any)}>
                        <div className="flex gap-4">
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="brasileiro" id="vendedor-brasileiro" />
                            <Label htmlFor="vendedor-brasileiro" className="cursor-pointer">Brasileiro(a)</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="estrangeiro" id="vendedor-estrangeiro" />
                            <Label htmlFor="vendedor-estrangeiro" className="cursor-pointer">Estrangeiro(a)</Label>
                          </div>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{vendedorNacionalidade === "brasileiro" ? "RG" : "Passaporte/Doc. Estrangeiro"}</Label>
                        <Input placeholder={vendedorNacionalidade === "brasileiro" ? "00.000.000-0" : "Número do passaporte"} />
                      </div>
                      <div className="space-y-2">
                        <Label>Estado Civil</Label>
                        <select
                          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          value={vendedorEstadoCivil}
                          onChange={(e) => setVendedorEstadoCivil(e.target.value)}
                        >
                          <option value="">Selecione...</option>
                          <option value="Solteiro(a)">Solteiro(a)</option>
                          <option value="Casado(a)">Casado(a)</option>
                          <option value="Divorciado(a)">Divorciado(a)</option>
                          <option value="Viúvo(a)">Viúvo(a)</option>
                          <option value="União Estável">União Estável</option>
                        </select>
                      </div>
                    </div>

                    {vendedorNacionalidade === "estrangeiro" && (
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>País de Origem</Label>
                          <Input placeholder="Ex: Estados Unidos, Portugal, etc." />
                        </div>
                        <div className="space-y-2">
                          <Label>RNE (Registro Nacional de Estrangeiro)</Label>
                          <Input placeholder="Número do RNE (se houver)" />
                        </div>
                      </div>
                    )}

                    {(vendedorEstadoCivil === "Casado(a)" || vendedorEstadoCivil === "União Estável") && (
                      <>
                        <div className="space-y-2">
                          <Label>Regime de Casamento</Label>
                          <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                            <option value="">Selecione...</option>
                            <option value="Comunhão Parcial de Bens">Comunhão Parcial de Bens</option>
                            <option value="Comunhão Universal de Bens">Comunhão Universal de Bens</option>
                            <option value="Separação Total de Bens">Separação Total de Bens</option>
                            <option value="Participação Final nos Aquestos">Participação Final nos Aquestos</option>
                          </select>
                        </div>

                        <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
                          <h4 className="font-semibold text-sm">Dados do Cônjuge</h4>
                          <div className="space-y-2">
                            <Label>Nacionalidade do Cônjuge</Label>
                            <RadioGroup value={conjugeVendedorNacionalidade} onValueChange={(value) => setConjugeVendedorNacionalidade(value as any)}>
                              <div className="flex gap-4">
                                <div className="flex items-center space-x-2">
                                  <RadioGroupItem value="brasileiro" id="conjuge-vendedor-brasileiro" />
                                  <Label htmlFor="conjuge-vendedor-brasileiro" className="cursor-pointer">Brasileiro(a)</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <RadioGroupItem value="estrangeiro" id="conjuge-vendedor-estrangeiro" />
                                  <Label htmlFor="conjuge-vendedor-estrangeiro" className="cursor-pointer">Estrangeiro(a)</Label>
                                </div>
                              </div>
                            </RadioGroup>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Nome do Cônjuge</Label>
                              <Input placeholder="Nome completo do cônjuge" />
                            </div>
                            <div className="space-y-2">
                              <Label>CPF do Cônjuge</Label>
                              <Input placeholder="000.000.000-00" />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label>{conjugeVendedorNacionalidade === "brasileiro" ? "RG do Cônjuge" : "Passaporte/Doc. Estrangeiro"}</Label>
                            <Input placeholder={conjugeVendedorNacionalidade === "brasileiro" ? "00.000.000-0" : "Número do passaporte"} />
                          </div>
                          {conjugeVendedorNacionalidade === "estrangeiro" && (
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>País de Origem</Label>
                                <Input placeholder="Ex: Estados Unidos, Portugal, etc." />
                              </div>
                              <div className="space-y-2">
                                <Label>RNE</Label>
                                <Input placeholder="Número do RNE (se houver)" />
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Inscrição Estadual</Label>
                      <Input placeholder="000.000.000.000" />
                    </div>
                    <div className="space-y-2">
                      <Label>Representante Legal</Label>
                      <Input placeholder="Nome do representante" />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Endereço Completo</Label>
                  <Input placeholder="Rua, número, complemento, bairro, cidade, estado" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>E-mail</Label>
                    <Input type="email" placeholder="email@exemplo.com" />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone</Label>
                    <Input placeholder="(00) 00000-0000" />
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTab("tipo")}
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => setCurrentTab("imovel")}
                  className="flex-1"
                >
                  Próximo: Dados do Imóvel
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="imovel" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dados do Imóvel</CardTitle>
              <CardDescription>
                Informações completas sobre o imóvel do contrato
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Endereço Completo do Imóvel</Label>
                <Input placeholder="Rua, número, complemento, bairro, cidade, estado, CEP" />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Matrícula</Label>
                  <Input placeholder="Número da matrícula" />
                </div>
                <div className="space-y-2">
                  <Label>Área (m²)</Label>
                  <Input type="number" placeholder="85" />
                </div>
                <div className="space-y-2">
                  <Label>IPTU</Label>
                  <Input placeholder="000.000.0000-0" />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Descrição do Imóvel</Label>
                <Textarea
                  placeholder="Apartamento com 3 quartos, 2 banheiros, sala, cozinha, área de serviço, 2 vagas de garagem..."
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea
                  placeholder="Informações adicionais, restrições, etc."
                  rows={3}
                />
              </div>

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold">Itens que Ficam no Imóvel</h3>
                <p className="text-sm text-gray-600">
                  Liste móveis, eletrodomésticos e outros itens que fazem parte da negociação
                </p>
                <Textarea
                  placeholder="Ex: Ar condicionado split 12.000 BTUs na sala, fogão cooktop 4 bocas, armários planejados da cozinha, box do banheiro, cortinas, lustre da sala de jantar..."
                  rows={5}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTab("partes")}
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => setCurrentTab("valores")}
                  className="flex-1"
                >
                  Próximo: Valores e Pagamento
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="valores" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Valores e Forma de Pagamento</CardTitle>
              <CardDescription>
                Configure os valores do contrato e condições de pagamento
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {contractType === "compra-venda" ? (
                <>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Valor Total do Imóvel</Label>
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-gray-500" />
                        <Input placeholder="R$ 850.000,00" />
                      </div>
                    </div>

                    {contractSubType === "financiamento" && (
                      <>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Valor do Sinal/Entrada</Label>
                            <Input placeholder="R$ 85.000,00" />
                          </div>
                          <div className="space-y-2">
                            <Label>Data do Pagamento da Entrada</Label>
                            <Input type="date" />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Banco Financiador</Label>
                          <Input placeholder="Ex: Banco do Brasil, Caixa Econômica, Itaú..." />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Valor a Financiar</Label>
                            <Input placeholder="R$ 765.000,00" />
                          </div>
                          <div className="space-y-2">
                            <Label>Prazo do Financiamento (meses)</Label>
                            <Input type="number" placeholder="180" />
                          </div>
                        </div>

                        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                          <h4 className="font-semibold text-sm mb-2">Prazo para Análise do Financiamento</h4>
                          <p className="text-xs text-gray-600 mb-3">
                            O prazo padrão é de 60 dias corridos contados da data de entrega de TODOS os documentos do imóvel e dos vendedores ao banco.
                          </p>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Prazo para Análise (dias)</Label>
                              <Input type="number" placeholder="60" defaultValue="60" />
                            </div>
                            <div className="space-y-2">
                              <Label>Data Limite para Documentos</Label>
                              <Input type="date" />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Observações sobre o Financiamento</Label>
                          <Textarea
                            placeholder="Sistema de amortização, FGTS, subsídios, etc..."
                            rows={2}
                          />
                        </div>
                      </>
                    )}

                    {contractSubType === "vista" && (
                      <>
                        <div className="space-y-2">
                          <Label>Data do Pagamento</Label>
                          <Input type="date" />
                        </div>

                        <div className="space-y-2">
                          <Label>Forma de Pagamento</Label>
                          <Textarea
                            placeholder="Ex: Transferência bancária, PIX, cheque administrativo..."
                            rows={2}
                          />
                        </div>
                      </>
                    )}

                    {contractSubType === "parcelamento" && (
                      <>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Valor da Entrada</Label>
                            <Input placeholder="R$ 200.000,00" />
                          </div>
                          <div className="space-y-2">
                            <Label>Data da Entrada</Label>
                            <Input type="date" />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                          <div className="space-y-2">
                            <Label>Saldo a Parcelar</Label>
                            <Input placeholder="R$ 650.000,00" />
                          </div>
                          <div className="space-y-2">
                            <Label>Número de Parcelas</Label>
                            <Input type="number" placeholder="60" />
                          </div>
                          <div className="space-y-2">
                            <Label>Valor de Cada Parcela</Label>
                            <Input placeholder="R$ 10.833,33" />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Dia de Vencimento</Label>
                            <Input type="number" placeholder="5" />
                          </div>
                          <div className="space-y-2">
                            <Label>Índice de Correção</Label>
                            <Input placeholder="IPCA, IGPM, TR, etc." />
                          </div>
                        </div>
                      </>
                    )}

                    {contractSubType === "permuta" && (
                      <>
                        <div className="border-t pt-4 space-y-4">
                          <h3 className="font-semibold">Imóvel Oferecido em Permuta</h3>
                          <div className="space-y-2">
                            <Label>Endereço do Imóvel da Permuta</Label>
                            <Input placeholder="Endereço completo do imóvel oferecido" />
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Matrícula do Imóvel da Permuta</Label>
                              <Input placeholder="Número da matrícula" />
                            </div>
                            <div className="space-y-2">
                              <Label>Valor do Imóvel da Permuta</Label>
                              <Input placeholder="R$ 500.000,00" />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label>Descrição do Imóvel da Permuta</Label>
                            <Textarea
                              placeholder="Características do imóvel oferecido em troca..."
                              rows={3}
                            />
                          </div>
                        </div>

                        <div className="border-t pt-4 space-y-4">
                          <h3 className="font-semibold">Torna (se houver)</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Valor da Torna</Label>
                              <Input placeholder="R$ 350.000,00" />
                            </div>
                            <div className="space-y-2">
                              <Label>Responsável pela Torna</Label>
                              <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                                <option value="">Selecione...</option>
                                <option value="Permutante 1">Permutante 1 (quem oferece o imóvel)</option>
                                <option value="Permutante 2">Permutante 2 (quem recebe o imóvel)</option>
                              </select>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label>Forma de Pagamento da Torna</Label>
                            <Textarea
                              placeholder="Ex: À vista, parcelado, financiamento..."
                              rows={2}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                </>
              ) : (
                <>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Valor do Aluguel Mensal</Label>
                        <Input placeholder="R$ 3.500,00" />
                      </div>
                      <div className="space-y-2">
                        <Label>Dia de Vencimento</Label>
                        <Input type="number" placeholder="5" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Condomínio</Label>
                        <Input placeholder="R$ 450,00" />
                      </div>
                      <div className="space-y-2">
                        <Label>IPTU Mensal</Label>
                        <Input placeholder="R$ 150,00" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Prazo do Contrato</Label>
                        <Input placeholder="30 meses" />
                      </div>
                      <div className="space-y-2">
                        <Label>Reajuste Anual</Label>
                        <Input placeholder="IGPM / IPCA" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Valor do Depósito Caução</Label>
                      <Input placeholder="R$ 3.500,00 (1 mês de aluguel)" />
                    </div>
                  </div>
                </>
              )}

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold text-lg">Datas de Posse</h3>
                <p className="text-sm text-gray-600">
                  Defina quando o comprador terá posse do imóvel
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Data da Posse Precária</Label>
                    <Input type="date" />
                    <p className="text-xs text-gray-500">
                      Quando o comprador pode ocupar o imóvel (geralmente após pagamento da entrada)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Data da Posse Definitiva</Label>
                    <Input type="date" />
                    <p className="text-xs text-gray-500">
                      Quando ocorre a transferência definitiva (geralmente na escritura)
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Condições da Posse Precária</Label>
                  <Textarea
                    placeholder="Ex: O comprador terá posse precária após pagamento da entrada, sendo responsável por IPTU, condomínio e conservação do imóvel a partir desta data..."
                    rows={3}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTab("imovel")}
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => setCurrentTab("corretagem")}
                  className="flex-1"
                >
                  Próximo: Corretagem
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="corretagem" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dados de Corretagem e Intermediação</CardTitle>
              <CardDescription>
                Informações sobre corretores, imobiliária e agenciadores
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-lg">Corretor Responsável</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome do Corretor</Label>
                    <Input placeholder="Nome completo do corretor" />
                  </div>
                  <div className="space-y-2">
                    <Label>CRECI do Corretor</Label>
                    <Input placeholder="000000-F" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>CPF do Corretor</Label>
                    <Input placeholder="000.000.000-00" />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone do Corretor</Label>
                    <Input placeholder="(00) 00000-0000" />
                  </div>
                </div>
              </div>

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold text-lg">Imobiliária (se houver)</h3>
                <div className="space-y-2">
                  <Label>Nome da Imobiliária</Label>
                  <Input placeholder="Razão social da imobiliária" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>CRECI da Imobiliária</Label>
                    <Input placeholder="000000-J" />
                  </div>
                  <div className="space-y-2">
                    <Label>CNPJ da Imobiliária</Label>
                    <Input placeholder="00.000.000/0000-00" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Endereço da Imobiliária</Label>
                  <Input placeholder="Endereço completo" />
                </div>
              </div>

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold text-lg">Agenciador (se houver)</h3>
                <p className="text-sm text-gray-600">
                  Preencha apenas se houver um agenciador diferente do corretor principal
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome do Agenciador</Label>
                    <Input placeholder="Nome completo" />
                  </div>
                  <div className="space-y-2">
                    <Label>CRECI do Agenciador</Label>
                    <Input placeholder="000000-F" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>CPF do Agenciador</Label>
                    <Input placeholder="000.000.000-00" />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone do Agenciador</Label>
                    <Input placeholder="(00) 00000-0000" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Valor da Comissão do Agenciador</Label>
                  <Input placeholder="R$ 15.000,00" />
                </div>
              </div>

              <div className="border-t pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-lg">Parceiros na Transação</h3>
                    <p className="text-sm text-gray-600">
                      Adicione outros corretores ou imobiliárias em parceria
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const tipo = prompt("Digite 'corretor' ou 'imobiliaria':");
                      if (tipo === "corretor" || tipo === "imobiliaria") {
                        setParceiros([...parceiros, { tipo, nome: "" }]);
                      }
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Adicionar Parceiro
                  </Button>
                </div>

                {parceiros.map((parceiro, index) => (
                  <div key={index} className="p-4 border rounded-lg bg-gray-50 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold">
                        {parceiro.tipo === "corretor" ? "Corretor" : "Imobiliária"} Parceiro {index + 1}
                      </h4>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setParceiros(parceiros.filter((_, i) => i !== index));
                        }}
                      >
                        Remover
                      </Button>
                    </div>

                    {parceiro.tipo === "corretor" ? (
                      <>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Nome do Corretor</Label>
                            <Input placeholder="Nome completo" />
                          </div>
                          <div className="space-y-2">
                            <Label>CRECI</Label>
                            <Input placeholder="000000-F" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>CPF</Label>
                            <Input placeholder="000.000.000-00" />
                          </div>
                          <div className="space-y-2">
                            <Label>Telefone</Label>
                            <Input placeholder="(00) 00000-0000" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Valor da Comissão</Label>
                          <Input placeholder="R$ 10.000,00" />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <Label>Nome da Imobiliária</Label>
                          <Input placeholder="Razão social" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>CRECI</Label>
                            <Input placeholder="000000-J" />
                          </div>
                          <div className="space-y-2">
                            <Label>CNPJ</Label>
                            <Input placeholder="00.000.000/0000-00" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Endereço</Label>
                          <Input placeholder="Endereço completo" />
                        </div>
                        <div className="space-y-2">
                          <Label>Valor da Comissão</Label>
                          <Input placeholder="R$ 20.000,00" />
                        </div>
                      </>
                    )}
                  </div>
                ))}

                {parceiros.length === 0 && (
                  <div className="text-center p-8 border-2 border-dashed border-gray-300 rounded-lg">
                    <p className="text-sm text-gray-500">
                      Nenhum parceiro adicionado. Clique em "Adicionar Parceiro" para incluir outros corretores ou imobiliárias.
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t pt-4 space-y-4">
                <h3 className="font-semibold text-lg">Valores de Comissão</h3>

                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800 mb-2">
                    <strong>Importante:</strong> O valor total é a soma de todas as comissões (corretor + agenciador + parceiros)
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Valor da Comissão do Corretor Principal</Label>
                    <Input
                      placeholder="R$ 36.000,00"
                      id="valor-comissao-corretor"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Percentual do Corretor</Label>
                    <Input
                      placeholder="4.24%"
                      readOnly
                      className="bg-gray-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Valor Total de Todas as Comissões</Label>
                    <Input
                      placeholder="R$ 51.000,00"
                      id="valor-comissao-total"
                      className="font-semibold"
                      onChange={(e) => {
                        const valorImovel = 850000;
                        const valorComissao = parseFloat(e.target.value.replace(/[^\d]/g, '')) / 100;
                        const percentual = ((valorComissao / valorImovel) * 100).toFixed(2);
                        const percentualInput = document.getElementById('percentual-comissao-total') as HTMLInputElement;
                        if (percentualInput && !isNaN(parseFloat(percentual))) {
                          percentualInput.value = percentual + '%';
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Percentual Total</Label>
                    <Input
                      id="percentual-comissao-total"
                      placeholder="6%"
                      readOnly
                      className="bg-gray-50 font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Responsável pelo Pagamento da Comissão</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                    <option value="">Selecione...</option>
                    <option value="Vendedor">Vendedor / Locador</option>
                    <option value="Comprador">Comprador / Locatário</option>
                    <option value="Ambos">Ambos (dividido igualmente)</option>
                    <option value="Personalizado">Divisão Personalizada</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label>Detalhamento da Divisão</Label>
                  <Textarea
                    placeholder="Ex: Corretor principal: R$ 36.000,00 - Agenciador: R$ 15.000,00 - Parceiro 1: R$ 10.000,00..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Forma de Pagamento da Comissão</Label>
                  <Textarea
                    placeholder="Ex: À vista na assinatura do contrato, 50% na assinatura e 50% na escritura..."
                    rows={2}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTab("valores")}
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => setCurrentTab("documentos")}
                  className="flex-1"
                >
                  Próximo: Documentos
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentos" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload de Documentos</CardTitle>
              <CardDescription>
                Anexe os documentos das partes e do imóvel
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold">
                  Documentos do {contractType === "compra-venda" ? "Comprador" : "Locatário"}
                </h3>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="doc-comprador"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.jpg,.png"
                    multiple
                    onChange={(e) => handleDocUpload("comprador", e)}
                  />
                  <label htmlFor="doc-comprador" className="cursor-pointer">
                    <FileText className="w-10 h-10 mx-auto text-gray-400 mb-3" />
                    <p className="text-sm font-medium text-gray-700">
                      RG, CPF, Comprovante de Renda, Comprovante de Residência
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Clique para fazer upload
                    </p>
                  </label>
                </div>
                {uploadedDocs.comprador && uploadedDocs.comprador.length > 0 && (
                  <div className="space-y-2">
                    {uploadedDocs.comprador.map((doc, index) => (
                      <div key={index} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-5 h-5 text-blue-600" />
                        <span className="text-sm flex-1">{doc}</span>
                        <Button variant="ghost" size="sm">Remover</Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold">
                  Documentos do {contractType === "compra-venda" ? "Vendedor" : "Locador"}
                </h3>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="doc-vendedor"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.jpg,.png"
                    multiple
                    onChange={(e) => handleDocUpload("vendedor", e)}
                  />
                  <label htmlFor="doc-vendedor" className="cursor-pointer">
                    <FileText className="w-10 h-10 mx-auto text-gray-400 mb-3" />
                    <p className="text-sm font-medium text-gray-700">
                      RG, CPF, Comprovante de Propriedade
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Clique para fazer upload
                    </p>
                  </label>
                </div>
                {uploadedDocs.vendedor && uploadedDocs.vendedor.length > 0 && (
                  <div className="space-y-2">
                    {uploadedDocs.vendedor.map((doc, index) => (
                      <div key={index} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-5 h-5 text-blue-600" />
                        <span className="text-sm flex-1">{doc}</span>
                        <Button variant="ghost" size="sm">Remover</Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold">Documentos do Imóvel</h3>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="doc-imovel"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.jpg,.png"
                    multiple
                    onChange={(e) => handleDocUpload("imovel", e)}
                  />
                  <label htmlFor="doc-imovel" className="cursor-pointer">
                    <FileText className="w-10 h-10 mx-auto text-gray-400 mb-3" />
                    <p className="text-sm font-medium text-gray-700">
                      Matrícula, IPTU, Certidões Negativas
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Clique para fazer upload
                    </p>
                  </label>
                </div>
                {uploadedDocs.imovel && uploadedDocs.imovel.length > 0 && (
                  <div className="space-y-2">
                    {uploadedDocs.imovel.map((doc, index) => (
                      <div key={index} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-5 h-5 text-blue-600" />
                        <span className="text-sm flex-1">{doc}</span>
                        <Button variant="ghost" size="sm">Remover</Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTab("valores")}
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button
                  onClick={handleSubmit}
                  className="flex-1"
                >
                  Gerar Contrato
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
