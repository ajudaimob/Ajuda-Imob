import type { VercelRequest, VercelResponse } from '@vercel/node';

// Este é um exemplo de Vercel Serverless Function
// Para desenvolvimento local, você pode usar Express ou outro framework

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Configurar CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { plano, email, nome, cpf, telefone } = req.body;

    // Validação básica
    if (!plano || !email || !nome) {
      return res.status(400).json({ error: 'Dados incompletos' });
    }

    // Importar Mercado Pago dinamicamente
    const mercadopago = await import('mercadopago');

    // Configurar credenciais
    mercadopago.configure({
      access_token: process.env.MERCADOPAGO_ACCESS_TOKEN || ''
    });

    // Criar preferência de pagamento
    const preference = {
      items: [
        {
          title: `Assinatura ${plano.nome} - Ajuda Imob Viabilidades`,
          description: plano.descricao,
          unit_price: plano.preco,
          quantity: 1,
          currency_id: 'BRL',
        }
      ],
      payer: {
        name: nome,
        email: email,
        phone: {
          number: telefone?.replace(/\D/g, '') || ''
        },
        identification: {
          type: 'CPF',
          number: cpf?.replace(/\D/g, '') || ''
        }
      },
      back_urls: {
        success: `${process.env.VITE_APP_URL}/dashboard`,
        failure: `${process.env.VITE_APP_URL}/checkout?status=failure`,
        pending: `${process.env.VITE_APP_URL}/checkout?status=pending`
      },
      auto_return: 'approved',
      payment_methods: {
        excluded_payment_types: [],
        installments: plano.preco >= 100 ? 12 : 1, // Parcelamento para valores maiores
      },
      statement_descriptor: 'AJUDA IMOB',
      external_reference: `${email}_${Date.now()}`,
      notification_url: `${process.env.VITE_APP_URL}/api/webhook`,
    };

    const response = await mercadopago.preferences.create(preference);

    return res.status(200).json({
      success: true,
      preferenceId: response.body.id,
      initPoint: response.body.init_point,
      sandboxInitPoint: response.body.sandbox_init_point,
    });

  } catch (error: any) {
    console.error('Erro ao criar pagamento:', error);
    return res.status(500).json({
      error: 'Erro ao processar pagamento',
      details: error.message
    });
  }
}
