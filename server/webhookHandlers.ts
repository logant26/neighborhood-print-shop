import { getStripeSync, getUncachableStripeClient } from './stripeClient';
import { storage } from './storage';

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);

    const stripe = await getUncachableStripeClient();
    const webhookSecret = await sync.getManagedWebhookSecret();
    
    if (webhookSecret) {
      try {
        const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
        
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object as any;
          const { orderId, orderNumber, depositType, amount } = session.metadata || {};
          
          console.log(`Payment completed for order ${orderNumber}: $${amount} (${depositType})`);
          
          if (orderId) {
            try {
              // Update the payment record to completed
              await storage.updatePaymentStatus(
                session.id, 
                'completed', 
                session.payment_intent as string,
                undefined // receipt_url not available on session
              );
              
              // Update the order with confirmed payment
              await storage.updateOrderPaymentConfirmed(
                orderId,
                session.payment_intent as string,
                amount || '0',
                depositType || 'deposit'
              );
              
              console.log(`Order ${orderNumber} payment confirmed and status updated to ${depositType === 'full' ? 'paid' : 'deposit_paid'}`);
            } catch (error) {
              console.error('Error updating order after payment:', error);
            }
          } else if (orderNumber) {
            // Fallback for legacy orders without orderId in metadata
            const order = await storage.getWholesaleOrderByNumber(orderNumber);
            if (order) {
              await storage.updateWholesaleOrderStatus(order.id, 'paid');
              console.log(`Wholesale order ${orderNumber} marked as paid (legacy flow)`);
            }
          }
        }
        
        // Handle failed/expired payments
        if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
          const obj = event.data.object as any;
          const sessionId = obj.id || obj.latest_checkout_session;
          
          if (sessionId) {
            await storage.updatePaymentStatus(sessionId, 'failed');
            console.log(`Payment failed/expired for session ${sessionId}`);
          }
        }
      } catch (err) {
        console.log('Note: Could not process custom checkout event:', err);
      }
    }
  }
}
