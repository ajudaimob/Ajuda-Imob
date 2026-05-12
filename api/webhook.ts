import type { VercelRequest, VercelResponse } from '@vercel/node';

// Webhook para receber notificações do Mercado Pago
// Quando um pagamento é aprovado, rejeitado, etc.

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { type, data } = req.body;

    console.log('Webhook recebido:', { type, data });

    // Processar notificação de pagamento
    if (type === 'payment') {
      const paymentId = data.id;

      // Importar Mercado Pago
      const mercadopago = await import('mercadopago');
      mercadopago.configure({
        access_token: process.env.MERCADOPAGO_ACCESS_TOKEN || ''
      });

      // Buscar detalhes do pagamento
      const payment = await mercadopago.payment.findById(paymentId);

      console.log('Status do pagamento:', payment.body.status);
      console.log('Email do pagador:', payment.body.payer.email);

      // Processar com base no status
      switch (payment.body.status) {
        case 'approved':
          // PAGAMENTO APROVADO
          // Aqui você deve:
          // 1. Ativar a assinatura do usuário no banco de dados
          // 2. Enviar email de confirmação
          // 3. Liberar acesso ao dashboard
          console.log('✅ Pagamento aprovado!');
          await ativarAssinatura(payment.body.payer.email, payment.body.external_reference);
          break;

        case 'pending':
          // PAGAMENTO PENDENTE (ex: boleto gerado mas não pago)
          console.log('⏳ Pagamento pendente');
          await marcarPagamentoPendente(payment.body.payer.email);
          break;

        case 'rejected':
          // PAGAMENTO REJEITADO
          console.log('❌ Pagamento rejeitado');
          await notificarPagamentoRejeitado(payment.body.payer.email);
          break;

        case 'refunded':
          // PAGAMENTO REEMBOLSADO
          console.log('💰 Pagamento reembolsado');
          await cancelarAssinatura(payment.body.payer.email);
          break;
      }
    }

    // Sempre retornar 200 para o Mercado Pago saber que recebemos
    return res.status(200).json({ received: true });

  } catch (error: any) {
    console.error('Erro no webhook:', error);
    return res.status(500).json({ error: error.message });
  }
}

// Funções auxiliares (você deve implementar com seu banco de dados)

async function ativarAssinatura(email: string, referencia: string) {
  console.log(`Ativando assinatura para: ${email}`);

  // TODO: Implementar com Supabase ou seu banco de dados
  // Exemplo:
  // await supabase.from('users').update({
  //   subscription_active: true,
  //   subscription_date: new Date(),
  //   payment_reference: referencia
  // }).eq('email', email);

  // await enviarEmailConfirmacao(email);
}

async function marcarPagamentoPendente(email: string) {
  console.log(`Pagamento pendente para: ${email}`);
  // TODO: Atualizar status no banco
}

async function notificarPagamentoRejeitado(email: string) {
  console.log(`Pagamento rejeitado para: ${email}`);
  // TODO: Enviar email notificando rejeição
}

async function cancelarAssinatura(email: string) {
  console.log(`Cancelando assinatura para: ${email}`);
  // TODO: Desativar acesso do usuário
}
