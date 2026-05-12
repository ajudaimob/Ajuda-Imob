// Serviço para integração com Mercado Pago

export interface PlanoInfo {
  nome: string;
  preco: number;
  descricao: string;
}

export interface DadosCliente {
  nome: string;
  email: string;
  cpf: string;
  telefone: string;
}

/**
 * Cria uma preferência de pagamento no Mercado Pago
 */
export async function criarPagamento(
  plano: PlanoInfo,
  cliente: DadosCliente
): Promise<{ preferenceId: string; initPoint: string }> {
  try {
    // IMPORTANTE: Para testar localmente, use: http://localhost:3000/api/create-payment
    // Para produção no Vercel, use: /api/create-payment
    const apiUrl = import.meta.env.DEV
      ? 'http://localhost:3000/api/create-payment'
      : '/api/create-payment';

    console.log('🔄 Criando pagamento...');
    console.log('📍 API URL:', apiUrl);
    console.log('📦 Dados:', { plano: plano.nome, email: cliente.email });

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plano,
        email: cliente.email,
        nome: cliente.nome,
        cpf: cliente.cpf,
        telefone: cliente.telefone,
      }),
    });

    console.log('📡 Response status:', response.status);

    if (!response.ok) {
      let errorMessage = 'Erro ao processar pagamento';

      try {
        const error = await response.json();
        errorMessage = error.details || error.error || errorMessage;
      } catch (e) {
        // Se não conseguir ler JSON, é provavelmente HTML (404)
        const text = await response.text();
        console.error('❌ Resposta não é JSON:', text.substring(0, 200));

        if (response.status === 404) {
          throw new Error('API de pagamento não encontrada. Faça deploy no Vercel primeiro.');
        }

        throw new Error(`Erro ${response.status}: ${errorMessage}`);
      }

      throw new Error(errorMessage);
    }

    const data = await response.json();
    console.log('✅ Pagamento criado:', data.preferenceId);

    return {
      preferenceId: data.preferenceId,
      initPoint: data.sandboxInitPoint || data.initPoint, // Use sandbox em teste
    };
  } catch (error: any) {
    console.error('❌ Erro ao criar pagamento:', error);

    // Melhorar mensagem de erro
    if (error.message === 'Failed to fetch') {
      throw new Error(
        '⚠️ Não foi possível conectar à API. ' +
        'Certifique-se de que:\n' +
        '1. Fez deploy no Vercel, OU\n' +
        '2. Está rodando o backend local (node server-local.cjs)'
      );
    }

    throw error;
  }
}

/**
 * Carrega o script do Mercado Pago
 */
export function carregarMercadoPago(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).MercadoPago) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.mercadopago.com/js/v2';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Falha ao carregar Mercado Pago SDK'));
    document.body.appendChild(script);
  });
}

/**
 * Inicializa o checkout do Mercado Pago
 */
export async function inicializarCheckout(preferenceId: string) {
  await carregarMercadoPago();

  const publicKey = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY;

  if (!publicKey) {
    throw new Error('Chave pública do Mercado Pago não configurada');
  }

  const mp = new (window as any).MercadoPago(publicKey);

  // Criar checkout
  const checkout = mp.checkout({
    preference: {
      id: preferenceId,
    },
    autoOpen: true, // Abre automaticamente
  });
}
