import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../contexts/AuthContext';
import { useAcesso } from '../acesso/acesso';
import { AguardandoAprovacao } from '../pages/AguardandoAprovacao';

function Carregando() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-gray-600">Carregando...</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { acesso, carregando } = useAcesso();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
    }
  }, [user, loading, navigate]);

  if (loading || (user && carregando)) return <Carregando />;
  if (!user) return null;
  // cadastro aberto: a conta só entra depois da aprovação interna
  if (acesso && acesso.status !== 'aprovado') return <AguardandoAprovacao acesso={acesso} />;

  return <>{children}</>;
}
