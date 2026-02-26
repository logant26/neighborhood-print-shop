import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { runMigrations } from 'stripe-replit-sync';
import { getStripeSync } from "./stripeClient";
import { WebhookHandlers } from "./webhookHandlers";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { autoSeedCuratedProducts, autoSeedRetailProducts, autoSeedBlogPosts, syncProductBrandNames, syncProductDescriptions } from "./autoSeed";
import { syncProductColors } from "./ssActivewear";
import { startHourlySanMarSync } from "./sanmarService";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);
}

let stripeInitStarted = false;
let stripeInitialized = false;

async function initStripe(attempt = 1) {
  if (stripeInitStarted && stripeInitialized) return;
  stripeInitStarted = true;

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.log('DATABASE_URL not set, skipping Stripe initialization');
    return;
  }

  try {
    console.log(`Initializing Stripe schema... (attempt ${attempt})`);
    await withTimeout(runMigrations({ databaseUrl }), 30000, 'Stripe migrations');
    console.log('Stripe schema ready');

    const stripeSync = await withTimeout(getStripeSync(), 20000, 'Stripe sync client');

    const domain = process.env.REPLIT_DOMAINS?.split(',')[0] || process.env.REPLIT_DEV_DOMAIN;
    if (!domain) {
      console.log('No domain available for webhook setup, skipping managed webhook');
    } else {
      console.log('Setting up managed webhook...');
      const webhookBaseUrl = `https://${domain}`;
      try {
        const result = await withTimeout(
          stripeSync.findOrCreateManagedWebhook(`${webhookBaseUrl}/api/stripe/webhook`),
          15000,
          'Webhook setup'
        );
        if (result?.webhook?.url) {
          console.log(`Webhook configured: ${result.webhook.url}`);
        } else {
          console.log('Webhook setup completed (no URL returned)');
        }
      } catch (whErr: any) {
        console.error('Webhook setup failed (non-critical):', whErr.message);
      }
    }

    stripeInitialized = true;

    console.log('Syncing Stripe data...');
    stripeSync.syncBackfill()
      .then(() => {
        console.log('Stripe data synced');
      })
      .catch((err: any) => {
        console.error('Error syncing Stripe data:', err);
      });
  } catch (error) {
    console.error('Failed to initialize Stripe:', error);
    if (attempt < 3) {
      const delay = attempt * 10000;
      console.log(`Retrying Stripe init in ${delay / 1000}s...`);
      stripeInitStarted = false;
      setTimeout(() => initStripe(attempt + 1), delay);
    } else {
      console.error('Stripe initialization failed after 3 attempts');
    }
  }
}

app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const signature = req.headers['stripe-signature'];

    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature' });
    }

    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;

      if (!Buffer.isBuffer(req.body)) {
        console.error('STRIPE WEBHOOK ERROR: req.body is not a Buffer');
        return res.status(500).json({ error: 'Webhook processing error' });
      }

      await WebhookHandlers.processWebhook(req.body as Buffer, sig);

      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error('Webhook error:', error.message);
      res.status(400).json({ error: 'Webhook processing error' });
    }
  }
);

app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

const port = parseInt(process.env.PORT || "5000", 10);

// Health check endpoint - responds immediately for deployment verification
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

let appReady = false;

app.use((req, res, next) => {
  if (appReady || req.path.startsWith('/api') || req.path === '/health') {
    return next();
  }
  res.status(200).send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Neighborhood Print Shop</title><meta http-equiv="refresh" content="1"></head><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:system-ui;background:#111;color:#fff;margin:0"><div style="width:40px;height:40px;border:3px solid #333;border-top:3px solid #fff;border-radius:50%;animation:spin 1s linear infinite;margin-bottom:16px"></div><p style="opacity:0.7;font-size:14px">Loading...</p><style>@keyframes spin{to{transform:rotate(360deg)}}</style></body></html>`);
});

// Start listening IMMEDIATELY so health checks pass during deployment
httpServer.listen(
  {
    port,
    host: "0.0.0.0",
    reusePort: true,
  },
  () => {
    log(`serving on port ${port}`);
    
    // Initialize everything else AFTER server is listening
    initializeApp().catch(err => {
      console.error('App initialization error:', err);
    });
  },
);

async function initializeApp() {
  try {
    // Setup auth first (required for routes)
    await setupAuth(app);
    registerAuthRoutes(app);
    
    // Register API routes
    await registerRoutes(httpServer, app);

    // Setup static file serving or Vite dev server
    if (process.env.NODE_ENV === "production") {
      serveStatic(app);
    } else {
      const { setupVite } = await import("./vite");
      await setupVite(httpServer, app);
    }

    // Error handler middleware (must be registered AFTER routes)
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      res.status(status).json({ message });
      console.error(`Error: ${message}`, err);
    });

    appReady = true;
    log('Application ready');
  } catch (error) {
    console.error('Failed to initialize routes:', error);
  }
  
  // Delay and serialize background tasks so initial page loads aren't competing for DB connections
  setTimeout(async () => {
    try {
      console.log('[Startup] Initializing product catalog and blog...');
      await autoSeedCuratedProducts();
      await autoSeedRetailProducts();
      await autoSeedBlogPosts();
      console.log('[Startup] Product catalog and blog ready.');
      
      // Backfill nicknames from notes JSON for orders missing top-level nickname
      try {
        const { db } = await import("./db");
        const { sql } = await import("drizzle-orm");
        const result = await db.execute(sql`
          UPDATE wholesale_orders 
          SET nickname = (notes::jsonb->>'nickname')
          WHERE nickname IS NULL 
            AND notes IS NOT NULL 
            AND notes != ''
            AND (notes::jsonb->>'nickname') IS NOT NULL
            AND (notes::jsonb->>'nickname') != ''
        `);
        const count = (result as any).rowCount || 0;
        if (count > 0) {
          console.log(`[NicknameSync] Backfilled ${count} order nicknames from notes JSON`);
        }
      } catch (err) {
        console.error('[NicknameSync] Error backfilling nicknames:', err);
      }
      
      await syncProductBrandNames();
      await syncProductDescriptions();
      if (process.env.SANMAR_USERNAME && process.env.SANMAR_PASSWORD) {
        startHourlySanMarSync();
      }
    } catch (err) {
      console.error('[Startup] Failed to seed:', err);
    }
  }, 3000);

  // Stagger Stripe init further to avoid DB contention
  setTimeout(() => {
    initStripe()
      .then(() => reconcilePendingPayments())
      .catch(err => {
        console.error('Stripe initialization failed (non-blocking):', err);
      });
  }, 6000);
}

async function reconcilePendingPayments() {
  try {
    const { getUncachableStripeClient } = await import('./stripeClient');
    const { storage } = await import('./storage');
    const stripe = await withTimeout(getUncachableStripeClient(), 10000, 'Stripe client for reconcile');
    
    const allPayments = await storage.getPayments({});
    const pending = allPayments.filter(p => p.status === 'pending' && p.stripeSessionId);
    
    if (pending.length === 0) return;
    console.log(`[PaymentReconcile] Checking ${pending.length} pending payment(s)...`);

    const orderUpdates = new Map<string, boolean>();
    let updated = 0;
    
    for (const payment of pending) {
      try {
        const session = await stripe.checkout.sessions.retrieve(payment.stripeSessionId!);
        const { orderId, depositType, amount } = session.metadata || {};

        if (session.payment_status === 'paid' && session.status === 'complete') {
          let intentRefunded = false;
          if (session.payment_intent) {
            try {
              const intent = await stripe.paymentIntents.retrieve(session.payment_intent as string);
              if (intent.status === 'canceled' || (intent as any).charges?.data?.some((c: any) => c.refunded)) {
                intentRefunded = true;
              }
            } catch {}
          }

          if (intentRefunded) {
            await storage.updatePaymentStatus(payment.stripeSessionId!, 'refunded');
            console.log(`[PaymentReconcile] Payment ${payment.id} marked as refunded`);
          } else {
            await storage.updatePaymentStatus(
              payment.stripeSessionId!,
              'completed',
              session.payment_intent as string,
              undefined
            );
            updated++;
            if (orderId) orderUpdates.set(orderId, true);
            console.log(`[PaymentReconcile] Payment ${payment.id} confirmed: $${amount || payment.amount}`);
          }
        } else if (session.status === 'expired' || session.payment_status === 'unpaid') {
          await storage.updatePaymentStatus(payment.stripeSessionId!, 'failed');
        }
      } catch (err: any) {
        console.error(`[PaymentReconcile] Error checking payment ${payment.id}:`, err.message);
      }
    }

    const orderIds = Array.from(orderUpdates.keys());
    for (const orderId of orderIds) {
      try {
        const orderPayments = await storage.getPayments({ orderId });
        const completedTotal = orderPayments
          .filter(p => p.status === 'completed')
          .reduce((sum, p) => sum + parseFloat(p.amount), 0);
        
        const order = await storage.getWholesaleOrder(orderId);
        if (order) {
          const currentPaid = parseFloat(order.paidAmount || '0');
          if (Math.abs(currentPaid - completedTotal) > 0.01) {
            const totalPrice = parseFloat(order.totalPrice);
            const isFullyPaid = completedTotal >= totalPrice - 0.01;
            const newStatus = isFullyPaid ? 'paid' : 'pending_payment';
            const completedPayments = orderPayments
              .filter(p => p.status === 'completed' && p.completedAt)
              .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());
            const lastCompletedPayment = completedPayments[0] || orderPayments.find(p => p.status === 'completed');
            
            await storage.updateWholesaleOrder(orderId, {
              paidAmount: completedTotal.toFixed(2),
              paymentStatus: isFullyPaid ? 'paid' : 'partial',
              status: newStatus,
              stripePaymentIntentId: lastCompletedPayment?.stripePaymentIntentId || order.stripePaymentIntentId,
              lastPaymentDate: new Date(),
              depositPaid: !isFullyPaid ? true : undefined,
            });
            
            await storage.addOrderStatusHistoryEntry(orderId, newStatus,
              `Payment reconciled: $${completedTotal.toFixed(2)} total paid`);
            
            console.log(`[PaymentReconcile] Order ${order.orderNumber} updated: $${completedTotal.toFixed(2)} paid`);
          }
        }
      } catch (err: any) {
        console.error(`[PaymentReconcile] Error updating order ${orderId}:`, err.message);
      }
    }
    
    if (updated > 0) {
      console.log(`[PaymentReconcile] Reconciled ${updated} payment(s)`);
    } else {
      console.log(`[PaymentReconcile] No pending payments needed updating`);
    }
  } catch (err) {
    console.error('[PaymentReconcile] Error:', err);
  }
}
