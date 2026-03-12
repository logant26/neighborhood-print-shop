import { getStripeSync, getUncachableStripeClient } from './stripeClient';
import { storage } from './storage';
import { sendOrderConfirmation, sendAdminOrderNotification } from './emailService';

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
        
        // ── Checkout Session completed (legacy Stripe Checkout redirect flow) ──
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object as any;
          const { orderId, orderNumber, depositType, amount } = session.metadata || {};
          
          console.log(`[Webhook] checkout.session.completed for order ${orderNumber}: $${amount} (${depositType})`);
          
          if (orderId) {
            try {
              await storage.updatePaymentStatus(
                session.id, 
                'completed', 
                session.payment_intent as string,
                undefined
              );
              await storage.updateOrderPaymentConfirmed(
                orderId,
                session.payment_intent as string,
                amount || '0',
                depositType || 'deposit'
              );
              console.log(`[Webhook] Wholesale order ${orderNumber} payment confirmed: $${amount}`);
            } catch (error) {
              console.error('[Webhook] Error updating wholesale order after checkout.session:', error);
            }
          } else if (orderNumber) {
            const order = await storage.getWholesaleOrderByNumber(orderNumber);
            if (order) {
              await storage.updateWholesaleOrderStatus(order.id, 'paid');
              console.log(`[Webhook] Wholesale order ${orderNumber} marked as paid (legacy flow)`);
            }
          }

          // Handle custom store orders from legacy checkout sessions
          const { storeOrderId, storeSlug } = session.metadata || {};
          if (storeOrderId) {
            try {
              const updated = await storage.updateCustomStoreOrder(storeOrderId, {
                paymentStatus: "completed",
                stripePaymentIntentId: session.payment_intent as string,
                shippingAddress: session.shipping_details?.address || null,
              } as any);
              if (updated) {
                const store = await storage.getCustomStore(updated.storeId);
                if (store) {
                  const currentRaised = parseFloat(store.amountRaised || "0");
                  const orderTotal = parseFloat(updated.totalPrice);
                  await storage.updateCustomStore(store.id, { amountRaised: (currentRaised + orderTotal).toFixed(2) } as any);
                }
              }
              console.log(`[Webhook] Custom store order ${storeOrderId} marked as paid`);
            } catch (error) {
              console.error('[Webhook] Error updating custom store order after checkout.session:', error);
            }
          }
        }
        
        // ── PaymentIntent succeeded (embedded Payment Element flow) ──────────
        if (event.type === 'payment_intent.succeeded') {
          const pi = event.data.object as any;
          const { orderType, orderId, orderNumber, depositType, amount, customerEmail, customerName,
                  storeOrderId, storeId, storeSlug } = pi.metadata || {};

          console.log(`[Webhook] payment_intent.succeeded — orderType=${orderType}, amount=$${pi.amount / 100}`);

          if (orderType === 'wholesale' && orderId) {
            try {
              // Update payment record (stripeSessionId was stored as PI id)
              await storage.updatePaymentStatus(pi.id, 'completed', pi.id, undefined);
              await storage.updateOrderPaymentConfirmed(
                orderId,
                pi.id,
                amount || (pi.amount / 100).toFixed(2),
                depositType || 'remaining'
              );
              console.log(`[Webhook] Wholesale order ${orderNumber} confirmed via PaymentIntent`);

              // Send customer confirmation email
              const order = await storage.getWholesaleOrder(orderId);
              if (order && customerEmail) {
                const paidAmt = parseFloat(amount || (pi.amount / 100).toFixed(2));
                const totalAmt = parseFloat(order.totalPrice);
                sendOrderConfirmation(
                  customerEmail,
                  customerName || order.contactName,
                  order.orderNumber,
                  totalAmt,
                  order.garmentStyle,
                  order.quantity
                ).catch(err => console.error('[Webhook] Email error:', err));

                sendAdminOrderNotification(
                  order.orderNumber,
                  customerName || order.contactName,
                  customerEmail,
                  order.contactPhone || '',
                  totalAmt,
                  `Payment received: $${paidAmt.toFixed(2)} (${depositType || 'remaining'})\nStatus: Payment Received`
                ).catch(err => console.error('[Webhook] Admin email error:', err));
              }
            } catch (error) {
              console.error('[Webhook] Error handling wholesale PaymentIntent:', error);
            }
          }

          if (orderType === 'custom_store' && storeOrderId) {
            try {
              const updated = await storage.updateCustomStoreOrder(storeOrderId, {
                paymentStatus: "completed",
                stripePaymentIntentId: pi.id,
              } as any);
              if (updated) {
                const store = await storage.getCustomStore(storeId || updated.storeId);
                if (store) {
                  const currentRaised = parseFloat(store.amountRaised || "0");
                  const orderTotal = parseFloat(updated.totalPrice);
                  await storage.updateCustomStore(store.id, {
                    amountRaised: (currentRaised + orderTotal).toFixed(2)
                  } as any);
                }
              }
              console.log(`[Webhook] Custom store order ${storeOrderId} confirmed via PaymentIntent`);
            } catch (error) {
              console.error('[Webhook] Error handling store PaymentIntent:', error);
            }
          }
        }
        
        // ── Failed/expired payments ──────────────────────────────────────────
        if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
          const obj = event.data.object as any;
          const id = obj.id;
          if (id) {
            await storage.updatePaymentStatus(id, 'failed').catch(() => {});
            console.log(`[Webhook] Payment failed/expired for ${id}`);
          }
        }
      } catch (err) {
        console.log('[Webhook] Note: Could not process custom checkout event:', err);
      }
    }
  }
}
