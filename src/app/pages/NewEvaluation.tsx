import { useState } from "react";
import { useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Upload, FileText, MapPin, Image as ImageIcon, Building, Sparkles } from "lucide-react";
import { Progress } from "../components/ui/progress";

export function NewEvaluation() {
  const navigate = useNavigate();
  const [currentTab, setCurrentTab] = useState("dados");
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newPhotos = Array.from(files).map(file => URL.createObjectURL(file));
      setUploadedPhotos([...uploadedPhotos, ...newPhotos]);
    }
  };

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newDocs = Array.from(files).map(file => file.name);
      setUploadedDocs([...uploadedDocs, ...newDocs]);
    }
  };

  const handleSubmit = () => {
    setIsProcessing(true);
    let currentProgress = 0;
    const interval = setInterval(() => {
      currentProgress += 10;
      setProgress(currentProgress);
      if (currentProgress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          navigate("/dashboard/avaliacao/1");
        }, 500);
      }
    }, 300);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Nova Avaliação</h1>
        <p className="text-gray-500 mt-1">
          Preencha os dados do imóvel para gerar a avaliação automática
        </p>
      </div>

      {isProcessing ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              Processando Avaliação com IA
            </CardTitle>
            <CardDescription>
              Estamos analisando os documentos, pesquisando imóveis similares e gerando o laudo conforme NBR 14.653
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={progress} />
            <div className="text-center text-sm text-gray-600">
              {progress < 30 && "Analisando matrícula e escritura..."}
              {progress >= 30 && progress < 60 && "Pesquisando imóveis similares na região..."}
              {progress >= 60 && progress < 90 && "Gerando laudo técnico conforme NBR..."}
              {progress >= 90 && "Finalizando avaliação..."}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={currentTab} onValueChange={setCurrentTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="dados">Dados Básicos</TabsTrigger>
            <TabsTrigger value="documentos">Documentos</TabsTrigger>
            <TabsTrigger value="fotos">Fotos</TabsTrigger>
            <TabsTrigger value="localizacao">Localização</TabsTrigger>
          </TabsList>

          <TabsContent value="dados" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Informações do Imóvel</CardTitle>
                <CardDescription>
                  Dados básicos para a avaliação
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="solicitante">Nome do Solicitante</Label>
                  <Input
                    id="solicitante"
                    placeholder="Nome completo de quem está solicitando a avaliação"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="matricula">Número da Matrícula</Label>
                    <Input
                      id="matricula"
                      placeholder="Ex: 12345"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tipo">Tipo de Imóvel</Label>
                    <Input
                      id="tipo"
                      placeholder="Ex: Apartamento, Casa"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endereco">Endereço Completo</Label>
                  <Input
                    id="endereco"
                    placeholder="Rua, número, bairro"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="area">Área Total (m²)</Label>
                    <Input
                      id="area"
                      type="number"
                      placeholder="Ex: 85"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="quartos">Quartos</Label>
                    <Input
                      id="quartos"
                      type="number"
                      placeholder="Ex: 3"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vagas">Vagas</Label>
                    <Input
                      id="vagas"
                      type="number"
                      placeholder="Ex: 2"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valor">Valor da Avaliação (R$)</Label>
                  <Input
                    id="valor"
                    placeholder="Ex: 850000"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="observacoes">Observações</Label>
                  <Textarea
                    id="observacoes"
                    placeholder="Informações adicionais sobre o imóvel..."
                    rows={4}
                  />
                </div>

                <Button onClick={() => setCurrentTab("documentos")} className="w-full">
                  Próximo: Documentos
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documentos" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Upload de Documentos</CardTitle>
                <CardDescription>
                  Matrícula, escritura e outros documentos do imóvel
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="doc-upload"
                    className="hidden"
                    accept=".pdf,.doc,.docx"
                    multiple
                    onChange={handleDocUpload}
                  />
                  <label htmlFor="doc-upload" className="cursor-pointer">
                    <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-sm font-medium text-gray-700">
                      Clique para fazer upload ou arraste os arquivos
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      PDF, DOC ou DOCX até 10MB
                    </p>
                  </label>
                </div>

                {uploadedDocs.length > 0 && (
                  <div className="space-y-2">
                    <Label>Documentos Carregados</Label>
                    <div className="space-y-2">
                      {uploadedDocs.map((doc, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg"
                        >
                          <FileText className="w-5 h-5 text-blue-600" />
                          <span className="text-sm flex-1">{doc}</span>
                          <Button variant="ghost" size="sm">Remover</Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentTab("dados")}
                    className="flex-1"
                  >
                    Voltar
                  </Button>
                  <Button
                    onClick={() => setCurrentTab("fotos")}
                    className="flex-1"
                  >
                    Próximo: Fotos
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fotos" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Fotos do Imóvel</CardTitle>
                <CardDescription>
                  Adicione fotos de todos os cômodos e áreas do imóvel
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="photo-upload"
                    className="hidden"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                  />
                  <label htmlFor="photo-upload" className="cursor-pointer">
                    <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-sm font-medium text-gray-700">
                      Clique para adicionar fotos ou arraste as imagens
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      JPG, PNG até 5MB cada
                    </p>
                  </label>
                </div>

                {uploadedPhotos.length > 0 && (
                  <div className="space-y-2">
                    <Label>Fotos Adicionadas ({uploadedPhotos.length})</Label>
                    <div className="grid grid-cols-3 gap-4">
                      {uploadedPhotos.map((photo, index) => (
                        <div
                          key={index}
                          className="relative aspect-video bg-gray-100 rounded-lg overflow-hidden group"
                        >
                          <img
                            src={photo}
                            alt={`Foto ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button variant="destructive" size="sm">
                              Remover
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentTab("documentos")}
                    className="flex-1"
                  >
                    Voltar
                  </Button>
                  <Button
                    onClick={() => setCurrentTab("localizacao")}
                    className="flex-1"
                  >
                    Próximo: Localização
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="localizacao" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Localização e Branding</CardTitle>
                <CardDescription>
                  Link do Google Maps e logo da imobiliária
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="maps">Link do Google Maps</Label>
                  <div className="flex gap-2">
                    <Input
                      id="maps"
                      placeholder="Cole o link do Google Maps do imóvel"
                    />
                    <Button variant="outline" className="gap-2">
                      <MapPin className="w-4 h-4" />
                      Buscar
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500">
                    A IA irá pesquisar anúncios de imóveis similares na região para comparação
                  </p>
                </div>

                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
                  <input
                    type="file"
                    id="logo-upload"
                    className="hidden"
                    accept="image/*"
                  />
                  <label htmlFor="logo-upload" className="cursor-pointer">
                    <Building className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-sm font-medium text-gray-700">
                      Upload do Logo da Imobiliária
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      PNG ou JPG até 2MB
                    </p>
                  </label>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentTab("fotos")}
                    className="flex-1"
                  >
                    Voltar
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    className="flex-1 gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    Gerar Avaliação com IA
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
