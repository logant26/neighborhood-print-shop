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
          const orderNumber = session.metadata?.orderNumber;
          
          if (orderNumber) {
            const order = await storage.getWholesaleOrderByNumber(orderNumber);
            if (order) {
              await storage.updateWholesaleOrderStatus(order.id, 'paid');
              console.log(`Wholesale order ${orderNumber} marked as paid`);
            }
          }
        }
      } catch (err) {
        console.log('Note: Could not process custom checkout event:', err);
      }
    }
  }
}
