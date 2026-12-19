import { Clock, LogOut, ShieldX } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';
import { recarregarAcesso, type Acesso } from '../acesso/acesso';

export function AguardandoAprovacao({ acesso }: { acesso: Acesso }) {
  const { signOut, user } = useAuth();
  const pendente = acesso.status === 'pendente';
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-lg">
        <CardContent className="p-8 text-center space-y-4">
          <div className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center ${pendente ? 'bg-amber-100' : 'bg-red-100'}`}>
            {pendente ? <Clock className="w-7 h-7 text-amber-600" /> : <ShieldX className="w-7 h-7 text-red-600" />}
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{pendente ? 'Cadastro em análise' : acesso.status === 'suspenso' ? 'Acesso suspenso' : 'Cadastro não aprovado'}</h1>
          {pendente ? (
            <p className="text-gray-600">
              Recebemos o seu cadastro{acesso.nome ? `, ${acesso.nome.split(' ')[0]}` : ''}. A equipe do Ajuda Imob Viabilidades vai conferir os dados
              {acesso.tipo_solicitado === 'profissional' ? ' e o registro no CAU/CREA' : ''} e liberar o acesso. Você recebe a confirmação no e-mail {user?.email}.
            </p>
          ) : (
            <p className="text-gray-600">{acesso.motivo_recusa || 'Fale com a equipe do Ajuda Imob Viabilidades para mais informações.'}</p>
          )}
          <p className="text-sm text-gray-500">Tipo de acesso pedido: <b>{acesso.tipo_solicitado === 'profissional' ? 'Arquiteto / Engenheiro' : 'Comum'}</b></p>
          <div className="flex justify-center gap-3 pt-2">
            {pendente && <Button variant="outline" onClick={recarregarAcesso}>Já fui aprovado? Atualizar</Button>}
            <Button variant="ghost" className="gap-2" onClick={signOut}><LogOut className="w-4 h-4" />Sair</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
