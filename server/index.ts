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

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.log('DATABASE_URL not set, skipping Stripe initialization');
    return;
  }

  try {
    console.log('Initializing Stripe schema...');
    await runMigrations({ 
      databaseUrl
    });
    console.log('Stripe schema ready');

    const stripeSync = await getStripeSync();

    const domain = process.env.REPLIT_DOMAINS?.split(',')[0] || process.env.REPLIT_DEV_DOMAIN;
    if (!domain) {
      console.log('No domain available for webhook setup, skipping managed webhook');
    } else {
      console.log('Setting up managed webhook...');
      const webhookBaseUrl = `https://${domain}`;
      const result = await stripeSync.findOrCreateManagedWebhook(
        `${webhookBaseUrl}/api/stripe/webhook`
      );
      if (result?.webhook?.url) {
        console.log(`Webhook configured: ${result.webhook.url}`);
      } else {
        console.log('Webhook setup completed (no URL returned)');
      }
    }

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
  res.status(200).send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Loading...</title><meta http-equiv="refresh" content="2"></head><body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui;background:#111;color:#fff"><p>Starting up...</p></body></html>`);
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
  
  // Auto-seed products (non-blocking)
  console.log('[Startup] Initializing product catalog and blog...');
  Promise.all([
    autoSeedCuratedProducts(),
    autoSeedRetailProducts(),
    autoSeedBlogPosts()
  ])
    .then(() => {
      console.log('[Startup] Product catalog and blog ready.');
      return syncProductBrandNames();
    })
    .then(() => {
      return syncProductDescriptions();
    })
    .then(() => {
      if (process.env.SANMAR_USERNAME && process.env.SANMAR_PASSWORD) {
        startHourlySanMarSync();
      }
    })
    .catch(err => console.error('[Startup] Failed to seed:', err));
  
  // Initialize Stripe asynchronously
  initStripe().catch(err => {
    console.error('Stripe initialization failed (non-blocking):', err);
  });
}
