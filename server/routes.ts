import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { quoteRequestSchema, insertRetailProductSchema, insertCustomStoreSchema, insertCustomStoreProductSchema, insertCalendarEventSchema, insertBlogPostSchema, insertLeadSchema } from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { syncSSCatalog } from "./ssActivewear";
import { sendAdminOrderNotification, sendOrderConfirmation, sendQuoteConfirmation, sendAbandonedCartEmail, getEmailPreview, sendStoreRequestNotification, sendStoreApprovedNotification, sendStoreClosedNotification, sendStoreFulfilledNotification, sendQuoteForApproval, sendAdminQuoteApproved, sendAdminQuoteChangesRequested, sendAdminProofApproved, sendAdminProofChangesRequested } from "./emailService";
import { calculateDecorationPricing, calculateShippingCost } from "@shared/pricing";
import multer from "multer";
import { exec } from "child_process";
import { promisify } from "util";
import { randomUUID, randomBytes } from "crypto";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

const execAsync = promisify(exec);
const fsPromises = fs.promises;

const vectorUpload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.ai', '.eps', '.pdf', '.svg'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

const artworkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const imageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    const vectorMimeTypes = ['application/pdf', 'application/postscript', 'application/illustrator'];
    const vectorExtensions = ['.ai', '.eps', '.pdf', '.svg'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (imageTypes.includes(file.mimetype) || vectorMimeTypes.includes(file.mimetype) || vectorExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

// Admin middleware - works with local auth
async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return res.status(401).json({ success: false, error: "Not authenticated" });
  }
  
  const user = req.user as any;
  if (!user?.id) {
    return res.status(401).json({ success: false, error: "User not found" });
  }

  if (!user.isAdmin) {
    return res.status(403).json({ success: false, error: "Admin access required" });
  }

  next();
}

function generateOrderNumber(): string {
  const prefix = "NPS";
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

// Get NC sales tax rate from pricing config (default 7.25% if not configured)
async function getSalesTaxRate(orderType: 'wholesale' | 'retail' = 'wholesale'): Promise<number> {
  try {
    const taxRateConfig = await storage.getPricingConfig('nc_sales_tax_rate');
    const applyTaxConfig = await storage.getPricingConfig(orderType === 'wholesale' ? 'apply_tax_to_wholesale' : 'apply_tax_to_retail');
    
    // Check if tax should be applied to this order type
    const applyTax = applyTaxConfig ? Number(applyTaxConfig.value) === 1 : true;
    if (!applyTax) return 0;
    
    return taxRateConfig ? Number(taxRateConfig.value) : 0.0725;
  } catch (error) {
    console.error('[Tax] Error getting tax rate:', error);
    return 0.0725; // Default NC sales tax rate
  }
}

const SS_ACTIVEWEAR_BASE_URL = "https://api.ssactivewear.com/V2";
const SS_IMAGE_BASE_URL = "https://www.ssactivewear.com/";

interface SSProductImage {
  styleID: number;
  styleName: string;
  colorName: string;
  colorCode: string;
  colorHex: string;
  colorFrontImage: string;
  colorBackImage: string;
  colorSideImage: string;
  colorDirectSideImage: string;
  piecePrice: number;
  sizeName: string;
}

let ssProductCache: Map<string, { data: SSProductImage[], allVariants: Array<{colorName: string; colorCode: string; sizeName: string; piecePrice: number; qty: number; inStock: boolean; colorFrontImage: string; colorBackImage: string; colorSideImage: string; colorDirectSideImage: string;}>, timestamp: number }> = new Map();
const CACHE_TTL = 3600000;

function calculateQuoteFromPricingEngine(data: z.infer<typeof quoteRequestSchema>) {
  const { garmentCost, quantity, printLocations } = data;
  const totalPrintColors = printLocations.reduce((sum, loc) => sum + loc.colors, 0);
  
  const pricing = calculateDecorationPricing({
    garmentCostPerPiece: garmentCost,
    quantity,
    printMethod: data.printMethod || 'screen',
    colorCount: totalPrintColors,
    artworkWidth: data.artworkWidth || 10,
    artworkHeight: data.artworkHeight || 12,
    stitchCount: data.stitchCount || 7000,
    printLocations: printLocations.length,
    rushOrder: data.rushOrder || false,
    sizeQuantities: data.sizeQuantities || {},
  });
  
  const shippingCost = calculateShippingCost(data.shippingMethod || 'standard', quantity);
  const totalPrice = pricing.total + shippingCost;
  const pricePerItem = totalPrice / quantity;

  return {
    garmentTotal: pricing.breakdown.garmentTotal,
    decorationCost: pricing.breakdown.decorationTotal,
    overheadAmount: pricing.breakdown.overheadAmount,
    subtotal: pricing.total,
    shippingCost,
    totalPrice,
    pricePerItem,
    totalPrintColors,
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const domain = process.env.REPLIT_DOMAINS?.split(",")[0]
        ? "https://" + process.env.REPLIT_DOMAINS.split(",")[0]
        : "https://neighborhoodclt.com";

      const staticPages = [
        { url: "/", priority: "1.0", changefreq: "weekly" },
        { url: "/shop", priority: "0.9", changefreq: "weekly" },
        { url: "/wholesale", priority: "0.9", changefreq: "monthly" },
        { url: "/custom-stores", priority: "0.8", changefreq: "monthly" },
        { url: "/services/screen-printing", priority: "0.8", changefreq: "monthly" },
        { url: "/services/embroidery", priority: "0.8", changefreq: "monthly" },
        { url: "/services/design", priority: "0.7", changefreq: "monthly" },
        { url: "/services/rush", priority: "0.7", changefreq: "monthly" },
        { url: "/about", priority: "0.7", changefreq: "monthly" },
        { url: "/contact", priority: "0.7", changefreq: "monthly" },
        { url: "/mission", priority: "0.7", changefreq: "monthly" },
        { url: "/blog", priority: "0.8", changefreq: "weekly" },
        { url: "/faq", priority: "0.6", changefreq: "monthly" },
        { url: "/shipping", priority: "0.5", changefreq: "monthly" },
        { url: "/returns", priority: "0.5", changefreq: "monthly" },
        { url: "/size-guide", priority: "0.5", changefreq: "monthly" },
        { url: "/privacy", priority: "0.3", changefreq: "yearly" },
        { url: "/terms", priority: "0.3", changefreq: "yearly" },
        { url: "/track-order", priority: "0.6", changefreq: "monthly" },
      ];

      const blogPosts = await storage.getBlogPosts(true);

      const urls = staticPages.map(
        (p) =>
          `  <url>\n    <loc>${domain}${p.url}</loc>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
      );

      for (const post of blogPosts) {
        const lastmod = post.updatedAt || post.createdAt;
        urls.push(
          `  <url>\n    <loc>${domain}/blog/${post.slug}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>${lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString().split("T")[0]}</lastmod>` : ""}\n  </url>`
        );
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;

      res.set("Content-Type", "application/xml");
      res.send(xml);
    } catch (error) {
      console.error("Sitemap error:", error);
      res.status(500).send("Error generating sitemap");
    }
  });

  app.get("/robots.txt", (_req, res) => {
    const domain = process.env.REPLIT_DOMAINS?.split(",")[0]
      ? "https://" + process.env.REPLIT_DOMAINS.split(",")[0]
      : "https://neighborhoodclt.com";

    const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${domain}/sitemap.xml`;

    res.set("Content-Type", "text/plain");
    res.send(robots);
  });

  app.post("/api/quote/calculate", async (req, res) => {
    try {
      const data = quoteRequestSchema.parse(req.body);
      const quote = calculateQuoteFromPricingEngine(data);
      res.json({ success: true, quote });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to calculate quote" });
      }
    }
  });

  app.post("/api/wholesale/orders", async (req, res) => {
    try {
      const data = quoteRequestSchema.parse(req.body);
      const quote = calculateQuoteFromPricingEngine(data);
      
      const order = await storage.createWholesaleOrder({
        orderNumber: generateOrderNumber(),
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        organizationName: data.organizationName,
        status: "quote",
        garmentStyle: data.garmentStyle,
        garmentColor: (!data.garmentColor || data.garmentColor === 'To be discussed') && data.garmentStyle?.includes(' - ')
          ? data.garmentStyle.split(' - ').slice(1).join(' - ')
          : data.garmentColor,
        garmentCost: String(data.garmentCost),
        quantity: data.quantity,
        printLocations: data.printLocations,
        totalPrintColors: quote.totalPrintColors,
        laborCost: String(quote.decorationCost),
        subtotal: String(quote.subtotal),
        profitMargin: "0",
        totalPrice: String(quote.totalPrice),
        pricePerItem: String(quote.pricePerItem),
        notes: data.notes,
      });

      const resolvedColor = order.garmentColor || data.garmentColor;
      const orderDetails = `Style: ${data.garmentStyle}\nColor: ${resolvedColor}\nQuantity: ${data.quantity}\nLocations: ${data.printLocations.map((l: any) => `${l.location} (${l.colors} colors)`).join(', ')}\n${data.notes ? `Notes: ${data.notes}` : ''}`;
      
      sendAdminOrderNotification(
        order.orderNumber,
        data.contactName,
        data.contactEmail,
        data.contactPhone || '',
        quote.totalPrice,
        orderDetails
      ).catch(err => console.error('[Email] Failed to send admin notification:', err));
      
      if (data.contactEmail) {
        sendQuoteConfirmation(
          data.contactEmail,
          order.orderNumber,
          data.contactName,
          quote.totalPrice
        ).catch(err => console.error('[Email] Failed to send quote confirmation:', err));
      }
      
      res.json({ success: true, order });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create order" });
      }
    }
  });

  app.get("/api/wholesale/orders", async (req, res) => {
    try {
      const orders = await storage.getWholesaleOrders();
      res.json({ success: true, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch orders" });
    }
  });

  app.get("/api/my-orders", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Please sign in to view your orders" });
      }
      const user = req.user as any;
      const orders = await storage.getWholesaleOrdersByEmail(user.email);
      res.json({ success: true, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch orders" });
    }
  });

  // Customer portal: get single order detail (auth required, email-matched)
  app.get("/api/my-orders/:orderId", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Authentication required" });
      }
      const user = req.user as any;
      const order = await storage.getWholesaleOrder(req.params.orderId);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      if (order.contactEmail.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(403).json({ success: false, error: "Not authorized" });
      }
      const history = await storage.getOrderStatusHistory(order.id);
      res.json({ success: true, order, history });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch order" });
    }
  });

  // Customer portal: get proofs for an order
  app.get("/api/my-orders/:orderId/proofs", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Authentication required" });
      }
      const user = req.user as any;
      const order = await storage.getWholesaleOrder(req.params.orderId);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      if (order.contactEmail.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(403).json({ success: false, error: "Not authorized" });
      }
      const proofs = await storage.getProofs(order.id);
      const proofsWithItems = await Promise.all(
        proofs.map(async (proof) => ({ ...proof, items: await storage.getProofItems(proof.id) }))
      );
      res.json({ success: true, proofs: proofsWithItems });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch proofs" });
    }
  });

  // Customer portal: approve proof (logged in)
  app.post("/api/my-orders/:orderId/proofs/:proofId/approve", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Authentication required" });
      }
      const user = req.user as any;
      const order = await storage.getWholesaleOrder(req.params.orderId);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      if (order.contactEmail.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(403).json({ success: false, error: "Not authorized" });
      }
      const proof = await storage.getProof(req.params.proofId);
      if (!proof || proof.orderId !== order.id) return res.status(404).json({ success: false, error: "Proof not found" });
      if (proof.status !== 'pending') return res.status(400).json({ success: false, error: "Proof already processed" });

      const approvedByName = user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : user.username;
      await storage.updateProof(proof.id, {
        status: 'approved',
        approvedByName,
        approvedByEmail: user.email,
        approvedAt: new Date()
      });
      await storage.updateWholesaleOrder(order.id, { status: 'proof_approved' });
      await storage.addOrderStatusHistoryEntry(order.id, 'proof_approved', `Proof approved by ${approvedByName} via customer portal`);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to approve proof" });
    }
  });

  // Customer portal: reject proof (logged in)
  app.post("/api/my-orders/:orderId/proofs/:proofId/reject", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Authentication required" });
      }
      const user = req.user as any;
      const order = await storage.getWholesaleOrder(req.params.orderId);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      if (order.contactEmail.toLowerCase() !== user.email.toLowerCase()) {
        return res.status(403).json({ success: false, error: "Not authorized" });
      }
      const proof = await storage.getProof(req.params.proofId);
      if (!proof || proof.orderId !== order.id) return res.status(404).json({ success: false, error: "Proof not found" });
      if (proof.status !== 'pending') return res.status(400).json({ success: false, error: "Proof already processed" });

      const { rejectionReason } = req.body;
      await storage.updateProof(proof.id, { status: 'rejected', rejectedAt: new Date(), rejectionReason });
      await storage.updateWholesaleOrder(order.id, { status: 'pending_proof' });
      await storage.addOrderStatusHistoryEntry(order.id, 'pending_proof', `Revision requested: ${rejectionReason || 'No reason'}`);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to reject proof" });
    }
  });

  // Customer portal: update account info
  app.patch("/api/my-account", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ success: false, error: "Authentication required" });
      }
      const user = req.user as any;
      const { firstName, lastName, phone } = req.body;
      const updated = await storage.updateUser(user.id, { firstName, lastName, phone });
      res.json({ success: true, user: updated });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update account" });
    }
  });

  app.post("/api/wholesale/checkout", async (req, res) => {
    try {
      const data = quoteRequestSchema.parse(req.body);
      const quote = calculateQuoteFromPricingEngine(data);
      
      const order = await storage.createWholesaleOrder({
        orderNumber: generateOrderNumber(),
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        organizationName: data.organizationName,
        status: "pending_payment",
        garmentStyle: data.garmentStyle,
        garmentColor: (!data.garmentColor || data.garmentColor === 'To be discussed') && data.garmentStyle?.includes(' - ')
          ? data.garmentStyle.split(' - ').slice(1).join(' - ')
          : data.garmentColor,
        garmentCost: String(data.garmentCost),
        quantity: data.quantity,
        printLocations: data.printLocations,
        totalPrintColors: quote.totalPrintColors,
        laborCost: String(quote.decorationCost),
        subtotal: String(quote.subtotal),
        profitMargin: "0",
        totalPrice: String(quote.totalPrice),
        pricePerItem: String(quote.pricePerItem),
        notes: data.notes,
      });

      const resolvedColor = order.garmentColor || data.garmentColor;
      const orderDetails = `Style: ${data.garmentStyle}\nColor: ${resolvedColor}\nQuantity: ${data.quantity}\nLocations: ${data.printLocations.map((l: any) => `${l.location} (${l.colors} colors)`).join(', ')}\n${data.notes ? `Notes: ${data.notes}` : ''}`;
      
      sendAdminOrderNotification(
        order.orderNumber,
        data.contactName,
        data.contactEmail,
        data.contactPhone || '',
        quote.totalPrice,
        orderDetails + '\n\nStatus: Pending Payment (checkout initiated)'
      ).catch(err => console.error('[Email] Failed to send admin notification:', err));
      
      if (data.contactEmail) {
        sendOrderConfirmation(
          data.contactEmail,
          order.orderNumber,
          data.contactName,
          quote.totalPrice
        ).catch(err => console.error('[Email] Failed to send customer confirmation:', err));
      }

      const stripe = await getUncachableStripeClient();
      
      const taxRate = await getSalesTaxRate('wholesale');
      const taxAmount = quote.totalPrice * taxRate;
      
      const orderAmountCents = Math.round(quote.totalPrice * 100);
      const taxAmountCents = Math.round(taxAmount * 100);
      
      const lineItems: any[] = [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Custom Order: ${data.garmentStyle}`,
            description: `Quantity: ${data.quantity} | Locations: ${data.printLocations.length} | Colors: ${quote.totalPrintColors}`,
          },
          unit_amount: orderAmountCents,
        },
        quantity: 1,
      }];
      
      // Add tax as separate line item if applicable
      if (taxAmountCents > 0) {
        lineItems.push({
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'NC Sales Tax',
              description: `${(taxRate * 100).toFixed(2)}% North Carolina Sales Tax`,
            },
            unit_amount: taxAmountCents,
          },
          quantity: 1,
        });
      }
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        success_url: `${req.protocol}://${req.get('host')}/order-confirmation/${order.orderNumber}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${req.protocol}://${req.get('host')}/wholesale`,
        customer_email: data.contactEmail,
        metadata: {
          orderNumber: order.orderNumber,
          orderId: order.id.toString(),
          depositType: 'full',
          amount: quote.totalPrice.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          taxRate: (taxRate * 100).toFixed(2),
        },
      });

      res.json({ success: true, checkoutUrl: session.url, order });
    } catch (error) {
      console.error("Checkout error:", error);
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create checkout session" });
      }
    }
  });

  app.get("/api/wholesale/orders/:id", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      res.json({ success: true, order });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch order" });
    }
  });

  // Abandoned Cart - save incomplete orders
  // Leads capture
  app.post("/api/leads", async (req, res) => {
    try {
      const parsed = insertLeadSchema.parse(req.body);
      const lead = await storage.createLead(parsed);
      res.json({ success: true, lead });
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ success: false, error: "Invalid lead data", details: error.errors });
      }
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get("/api/admin/leads", requireAdmin, async (req, res) => {
    try {
      const leads = await storage.getLeads();
      res.json(leads);
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete("/api/admin/leads/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteLead(id);
      res.json({ success: true, deleted });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/abandoned-cart", async (req, res) => {
    try {
      const { customerName, customerEmail, cartData } = req.body;
      
      if (!customerName || !customerEmail || !cartData) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
      }

      // Check if there's already an abandoned cart for this email
      const existingCart = await storage.getAbandonedCartByEmail(customerEmail);
      
      if (existingCart) {
        // Update existing cart with latest data
        await storage.updateAbandonedCart(existingCart.id, cartData);
        console.log(`[AbandonedCart] Updated cart for ${customerEmail}`);
      } else {
        // Create new abandoned cart
        await storage.createAbandonedCart({
          customerName,
          customerEmail,
          cartData,
        });
        console.log(`[AbandonedCart] Created cart for ${customerEmail}`);
      }

      // Schedule email after 1 hour (in practice, this would be a background job)
      // For now, we'll send immediately for testing, but the storage tracks sent status
      setTimeout(async () => {
        try {
          const cart = await storage.getAbandonedCartByEmail(customerEmail);
          if (cart && !cart.emailSent && !cart.recovered) {
            const cartInfo = cart.cartData as any;
            const garmentInfo = cartInfo?.garmentStyle || cartInfo?.selectedProduct?.styleName;
            
            await sendAbandonedCartEmail(customerEmail, customerName, garmentInfo);
            await storage.markAbandonedCartEmailSent(cart.id);
            console.log(`[AbandonedCart] Sent recovery email to ${customerEmail}`);
          }
        } catch (err) {
          console.error('[AbandonedCart] Failed to send email:', err);
        }
      }, 24 * 60 * 60 * 1000); // 24 hours

      res.json({ success: true, message: "Cart saved" });
    } catch (error) {
      console.error("[AbandonedCart] Error:", error);
      res.status(500).json({ success: false, error: "Failed to save cart" });
    }
  });

  // Mark cart as recovered when order is completed
  app.post("/api/abandoned-cart/recover", async (req, res) => {
    try {
      const { email } = req.body;
      if (email) {
        await storage.markAbandonedCartRecovered(email);
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to mark cart as recovered" });
    }
  });

  app.get("/api/products", async (req, res) => {
    try {
      const products = await storage.getRetailProducts();
      res.json({ success: true, products });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.getRetailProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const data = insertRetailProductSchema.parse(req.body);
      const product = await storage.createRetailProduct(data);
      res.json({ success: true, product });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create product" });
      }
    }
  });

  app.post("/api/products/seed", async (req, res) => {
    try {
      const existingProducts = await storage.getRetailProducts();
      if (existingProducts.length > 0) {
        return res.json({ success: true, message: "Products already seeded", count: existingProducts.length });
      }

      const sampleProducts = [
        { name: "Classic Cotton Tee", description: "Premium 100% cotton t-shirt with custom screen print", category: "T-Shirts", price: "24.99", sizes: ["S", "M", "L", "XL"], colors: ["#000000", "#FFFFFF", "#1E40AF"], inStock: true },
        { name: "Premium Hoodie", description: "Heavyweight fleece hoodie with embroidered logo", category: "Hoodies", price: "49.99", sizes: ["S", "M", "L", "XL", "2XL"], colors: ["#000000", "#374151", "#1E40AF"], inStock: true },
        { name: "Performance Polo", description: "Moisture-wicking polo with custom embroidery", category: "Polos", price: "34.99", sizes: ["S", "M", "L", "XL"], colors: ["#FFFFFF", "#1E40AF", "#166534"], inStock: true },
        { name: "Vintage Crewneck", description: "Soft-washed crewneck sweatshirt with distressed print", category: "Sweatshirts", price: "39.99", sizes: ["S", "M", "L", "XL"], colors: ["#78716C", "#292524", "#FFFFFF"], inStock: true },
        { name: "Fitted Cap", description: "Structured cap with embroidered design", category: "Hats", price: "19.99", sizes: ["One Size"], colors: ["#000000", "#1E40AF", "#DC2626"], inStock: true },
        { name: "Sport Tank", description: "Lightweight tank top perfect for athletics", category: "T-Shirts", price: "22.99", sizes: ["S", "M", "L", "XL"], colors: ["#000000", "#FFFFFF", "#DC2626"], inStock: true },
        { name: "Quarter-Zip Pullover", description: "Classic quarter-zip with subtle embroidery", category: "Sweatshirts", price: "44.99", sizes: ["S", "M", "L", "XL", "2XL"], colors: ["#374151", "#1E40AF"], inStock: true },
        { name: "Embroidered Dad Hat", description: "Relaxed fit hat with custom embroidery", category: "Hats", price: "24.99", sizes: ["One Size"], colors: ["#000000", "#FFFFFF", "#166534"], inStock: true },
        { name: "Relaxed Fit Tee", description: "Oversized tee with vintage-style print", category: "T-Shirts", price: "27.99", sizes: ["S", "M", "L", "XL", "2XL"], colors: ["#F5F5DC", "#000000", "#8B4513"], inStock: true },
        { name: "Zip-Up Hoodie", description: "Full-zip hoodie with front and back print", category: "Hoodies", price: "54.99", sizes: ["S", "M", "L", "XL"], colors: ["#000000", "#1F2937", "#7C3AED"], inStock: true },
        { name: "Lightweight Jacket", description: "Water-resistant jacket with embroidered logo", category: "Outerwear", price: "64.99", sizes: ["S", "M", "L", "XL"], colors: ["#000000", "#1E40AF"], inStock: true },
        { name: "Trucker Hat", description: "Mesh-back trucker cap with screen print", category: "Hats", price: "21.99", sizes: ["One Size"], colors: ["#000000", "#FFFFFF"], inStock: true },
      ];

      for (const product of sampleProducts) {
        await storage.createRetailProduct(product);
      }

      res.json({ success: true, message: "Products seeded successfully", count: sampleProducts.length });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to seed products" });
    }
  });

  app.get("/api/stores", async (req, res) => {
    try {
      const stores = await storage.getCustomStores();
      res.json({ success: true, stores });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch stores" });
    }
  });

  app.get("/api/stores/:slug", async (req, res) => {
    try {
      const store = await storage.getCustomStoreBySlug(req.params.slug);
      if (!store) {
        return res.status(404).json({ success: false, error: "Store not found" });
      }
      const products = await storage.getCustomStoreProducts(store.id);
      res.json({ success: true, store, products });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch store" });
    }
  });

  app.post("/api/stores", async (req, res) => {
    try {
      const data = insertCustomStoreSchema.parse(req.body);
      const store = await storage.createCustomStore(data);

      sendStoreRequestNotification({
        storeName: store.name,
        storeSlug: store.slug,
        contactEmail: store.contactEmail || "",
        description: store.description || "",
        endDate: store.endDate ? new Date(store.endDate).toLocaleDateString() : "",
        template: store.template || "classic",
        artworkFiles: (store.artworkFiles as any[]) || [],
      }).catch(err => console.error("[Email] Failed to send store request notification:", err));

      res.json({ success: true, store });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create store" });
      }
    }
  });

  app.post("/api/stores/:storeId/products", async (req, res) => {
    try {
      const data = insertCustomStoreProductSchema.parse({
        ...req.body,
        storeId: req.params.storeId,
      });
      const product = await storage.createCustomStoreProduct(data);
      res.json({ success: true, product });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create product" });
      }
    }
  });

  // Store checkout
  app.post("/api/stores/:slug/checkout", async (req, res) => {
    try {
      const store = await storage.getCustomStoreBySlug(req.params.slug);
      if (!store) return res.status(404).json({ success: false, error: "Store not found" });
      if (store.status !== 'active') return res.status(400).json({ success: false, error: "Store is not currently accepting orders" });

      const { customerName, customerEmail, items } = req.body;
      if (!customerName || !customerEmail || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
      }

      const products = await storage.getCustomStoreProducts(store.id);
      const productMap = new Map(products.map(p => [p.id, p]));

      let subtotal = 0;
      const validatedItems: any[] = [];
      const lineItems: any[] = [];

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) return res.status(400).json({ success: false, error: `Product not found: ${item.productId}` });
        const price = parseFloat(product.sellingPrice);
        const itemTotal = price * item.quantity;
        subtotal += itemTotal;
        validatedItems.push({
          productId: item.productId,
          productName: product.productName,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          unitPrice: price,
          totalPrice: itemTotal,
        });
        lineItems.push({
          price_data: {
            currency: 'usd',
            product_data: {
              name: product.productName,
              description: `Size: ${item.size}${item.color ? ` | Color: ${item.color}` : ''}`,
            },
            unit_amount: Math.round(price * 100),
          },
          quantity: item.quantity,
        });
      }

      const orderNumber = `CS-${Date.now().toString(36).toUpperCase()}`;
      const order = await storage.createCustomStoreOrder({
        storeId: store.id,
        orderNumber,
        customerName,
        customerEmail,
        items: validatedItems,
        subtotal: subtotal.toFixed(2),
        totalPrice: subtotal.toFixed(2),
        paymentStatus: "pending",
      });

      const stripe = await getUncachableStripeClient();
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        success_url: `${baseUrl}/store/${store.slug}/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/store/${store.slug}`,
        customer_email: customerEmail,
        shipping_address_collection: { allowed_countries: ['US'] },
        metadata: {
          storeOrderId: order.id,
          storeId: store.id,
          storeSlug: store.slug,
          orderNumber,
        },
      });

      await storage.updateCustomStoreOrder(order.id, { stripeSessionId: session.id } as any);
      res.json({ success: true, checkoutUrl: session.url, orderNumber });
    } catch (error) {
      console.error("[StoreCheckout] Error:", error);
      res.status(500).json({ success: false, error: "Checkout failed" });
    }
  });

  // Custom store: create PaymentIntent (embedded Stripe Payment Element)
  app.post("/api/stores/:slug/payment-intent", async (req, res) => {
    try {
      const store = await storage.getCustomStoreBySlug(req.params.slug);
      if (!store) return res.status(404).json({ success: false, error: "Store not found" });
      if (store.status !== "active") return res.status(400).json({ success: false, error: "Store is not accepting orders" });

      const { customerName, customerEmail, items } = req.body;
      if (!customerName || !customerEmail || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
      }

      const products = await storage.getCustomStoreProducts(store.id);
      const productMap = new Map(products.map(p => [p.id, p]));

      let subtotal = 0;
      const validatedItems: any[] = [];

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) return res.status(400).json({ success: false, error: `Product not found: ${item.productId}` });
        const price = parseFloat(product.sellingPrice);
        const itemTotal = price * item.quantity;
        subtotal += itemTotal;
        validatedItems.push({
          productId: item.productId,
          productName: product.productName,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          unitPrice: price,
          totalPrice: itemTotal,
        });
      }

      const orderNumber = `CS-${Date.now().toString(36).toUpperCase()}`;
      const order = await storage.createCustomStoreOrder({
        storeId: store.id,
        orderNumber,
        customerName,
        customerEmail,
        items: validatedItems,
        subtotal: subtotal.toFixed(2),
        totalPrice: subtotal.toFixed(2),
        paymentStatus: "pending",
      });

      const amount = Math.round(subtotal * 100);
      const stripe = await getUncachableStripeClient();
      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: "usd",
        description: `Order ${orderNumber} – ${store.storeName}`,
        receipt_email: customerEmail,
        metadata: {
          orderType: "custom_store",
          storeOrderId: order.id,
          storeId: store.id,
          storeSlug: store.slug,
          orderNumber,
          customerEmail,
          customerName,
        },
      });

      await storage.updateCustomStoreOrder(order.id, { stripeSessionId: paymentIntent.id } as any);
      res.json({ success: true, clientSecret: paymentIntent.client_secret, amount, orderNumber, description: `${store.storeName} – ${validatedItems.length} item(s)` });
    } catch (error) {
      console.error("[PaymentIntent/store] Error:", error);
      res.status(500).json({ success: false, error: "Failed to create payment intent" });
    }
  });

  app.get("/api/stores/:slug/verify-payment", async (req, res) => {
    try {
      const { session_id } = req.query;
      if (!session_id) return res.status(400).json({ success: false, error: "Missing session_id" });

      const order = await storage.getCustomStoreOrderBySession(session_id as string);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });

      if (order.paymentStatus === 'completed') {
        return res.json({ success: true, order });
      }

      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(session_id as string);

      if (session.payment_status === 'paid') {
        const updated = await storage.updateCustomStoreOrder(order.id, {
          paymentStatus: "completed",
          stripePaymentIntentId: session.payment_intent as string,
          shippingAddress: session.shipping_details?.address || null,
        } as any);

        const store = await storage.getCustomStore(order.storeId);
        if (store) {
          const currentRaised = parseFloat(store.amountRaised || "0");
          const orderTotal = parseFloat(order.totalPrice);
          await storage.updateCustomStore(store.id, {
            amountRaised: (currentRaised + orderTotal).toFixed(2),
          } as any);
        }

        return res.json({ success: true, order: updated || order });
      }

      res.json({ success: true, order, paymentPending: true });
    } catch (error) {
      console.error("[StorePayment] Verify error:", error);
      res.status(500).json({ success: false, error: "Payment verification failed" });
    }
  });

  // Admin: Custom Stores management
  app.get("/api/admin/stores", requireAdmin, async (req, res) => {
    try {
      const stores = await storage.getCustomStores();
      const storesWithStats = await Promise.all(stores.map(async (store) => {
        const orders = await storage.getCustomStoreOrders(store.id);
        const products = await storage.getCustomStoreProducts(store.id);
        const completedOrders = orders.filter(o => o.paymentStatus === 'completed');
        const totalRevenue = completedOrders.reduce((sum, o) => sum + parseFloat(o.totalPrice), 0);
        return { ...store, orderCount: completedOrders.length, totalRevenue, productCount: products.length };
      }));
      res.json({ success: true, stores: storesWithStats });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch stores" });
    }
  });

  app.get("/api/admin/stores/:id", requireAdmin, async (req, res) => {
    try {
      const store = await storage.getCustomStore(req.params.id);
      if (!store) return res.status(404).json({ success: false, error: "Store not found" });
      const products = await storage.getCustomStoreProducts(store.id);
      const orders = await storage.getCustomStoreOrders(store.id);
      res.json({ success: true, store, products, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch store" });
    }
  });

  app.patch("/api/admin/stores/:id", requireAdmin, async (req, res) => {
    try {
      const updates = req.body;
      const previousStore = await storage.getCustomStore(req.params.id);
      const store = await storage.updateCustomStore(req.params.id, updates);
      if (!store) return res.status(404).json({ success: false, error: "Store not found" });

      if (updates.status === 'active' && previousStore?.status !== 'active') {
        sendStoreApprovedNotification(store).catch(err =>
          console.error('[Email] Failed to send store approved notification:', err)
        );
      }

      if (updates.status === 'fulfilled' && previousStore?.status !== 'fulfilled') {
        sendStoreFulfilledNotification(store).catch(err =>
          console.error('[Email] Failed to send store fulfilled notification:', err)
        );
      }

      if (updates.status === 'closed' && previousStore?.status !== 'closed') {
        const orders = await storage.getCustomStoreOrders(store.id);
        const completedOrders = orders.filter(o => o.paymentStatus === 'completed');
        const productTotals: Record<string, { productName: string; quantity: number; revenue: number }> = {};
        for (const order of completedOrders) {
          const orderItems = (order.items as any[]) || [];
          for (const item of orderItems) {
            const key = item.productName || 'Unknown';
            if (!productTotals[key]) {
              productTotals[key] = { productName: key, quantity: 0, revenue: 0 };
            }
            productTotals[key].quantity += Number(item.quantity || 0);
            productTotals[key].revenue += Number(item.unitPrice || item.totalPrice || 0) * Number(item.quantity || 0);
          }
        }
        sendStoreClosedNotification(store, {
          totalOrders: completedOrders.length,
          totalRevenue: completedOrders.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0),
          items: Object.values(productTotals),
        }).catch(err => console.error('[Email] Failed to send store closed notification:', err));
      }

      res.json({ success: true, store });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update store" });
    }
  });

  app.delete("/api/admin/stores/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteCustomStore(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete store" });
    }
  });

  app.post("/api/admin/stores/:id/products", requireAdmin, async (req, res) => {
    try {
      const data = insertCustomStoreProductSchema.parse({
        ...req.body,
        storeId: req.params.id,
      });
      const product = await storage.createCustomStoreProduct(data);
      res.json({ success: true, product });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to add product" });
      }
    }
  });

  app.patch("/api/admin/stores/:id/products/:productId", requireAdmin, async (req, res) => {
    try {
      const product = await storage.updateCustomStoreProduct(req.params.productId, req.body);
      if (!product) return res.status(404).json({ success: false, error: "Product not found" });
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update product" });
    }
  });

  app.delete("/api/admin/stores/:id/products/:productId", requireAdmin, async (req, res) => {
    try {
      await storage.deleteCustomStoreProduct(req.params.productId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete product" });
    }
  });

  app.get("/api/admin/stores/:id/orders", requireAdmin, async (req, res) => {
    try {
      const orders = await storage.getCustomStoreOrders(req.params.id);
      res.json({ success: true, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch orders" });
    }
  });

  // Debug endpoint to inspect raw S&S API pricing data
  app.get("/api/ss-activewear/debug/:styleId", async (req, res) => {
    try {
      const { styleId } = req.params;
      const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
      const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
      
      if (!accountNumber || !apiKey) {
        return res.status(500).json({ success: false, error: "S&S Activewear credentials not configured" });
      }

      const auth = Buffer.from(`${accountNumber}:${apiKey}`).toString('base64');
      
      const response = await fetch(`${SS_ACTIVEWEAR_BASE_URL}/products/?styleID=${styleId}`, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        return res.status(response.status).json({ success: false, error: errorText });
      }

      const data = await response.json();
      
      // Extract just the first few products with all pricing fields
      const pricingSamples = (Array.isArray(data) ? data.slice(0, 5) : []).map((p: any) => ({
        sku: p.sku,
        styleName: p.styleName,
        colorName: p.colorName,
        sizeName: p.sizeName,
        // All price fields from S&S API
        piecePrice: p.piecePrice,
        dozenPrice: p.dozenPrice,
        casePrice: p.casePrice,
        salePrice: p.salePrice,
        customerPrice: p.customerPrice,
        customerPiecePrice: p.customerPiecePrice,
        customerDozenPrice: p.customerDozenPrice,
        customerCasePrice: p.customerCasePrice,
        priceText: p.priceText,
        // Additional metadata
        caseQty: p.caseQty,
        dozenQty: p.dozenQty,
      }));

      res.json({ 
        success: true, 
        totalProducts: Array.isArray(data) ? data.length : 0,
        pricingSamples,
        rawFirstProduct: Array.isArray(data) && data.length > 0 ? data[0] : null
      });
    } catch (error: any) {
      console.error("S&S debug error:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // SanMar product fetch by style number - scrapes product page for images
  app.get("/api/sanmar/products/:styleNumber", async (req, res) => {
    try {
      const { styleNumber } = req.params;
      const { color } = req.query;
      
      console.log('[SanMar API] Fetching product:', styleNumber, color ? `color: ${color}` : '');
      
      // Build SanMar URL - if color is provided, use color-specific URL
      let sanmarUrl = `https://www.sanmar.com/p/${styleNumber}`;
      if (color) {
        sanmarUrl = `https://www.sanmar.com/p/${styleNumber}_${color}/checkInventory?doScrollToGrid=true`;
      }
      
      // Use the URL importer to scrape product data
      const { importProductFromUrl } = await import('./urlProductImporter');
      const result = await importProductFromUrl(sanmarUrl);
      
      if (result.success && result.data) {
        // Build color variants with images
        const products = result.data.colors.map((c: any) => ({
          styleID: styleNumber,
          styleName: styleNumber,
          colorName: c.name,
          colorHex: c.hexCode || '#ccc',
          colorFrontImage: c.imageUrl || result.data?.imageUrl || '',
          colorBackImage: '',
          colorSideImage: '',
          colorDirectSideImage: '',
        }));
        
        // If no colors extracted, create a default entry with the main image
        if (products.length === 0) {
          products.push({
            styleID: styleNumber,
            styleName: styleNumber,
            colorName: color?.toString() || 'Default',
            colorHex: '#ccc',
            colorFrontImage: result.data.imageUrl || '',
            colorBackImage: '',
            colorSideImage: '',
            colorDirectSideImage: '',
          });
        }
        
        console.log('[SanMar API] Found', products.length, 'colors for style', styleNumber);
        res.json({ success: true, products, source: 'sanmar' });
      } else {
        console.log('[SanMar API] Failed to fetch product:', result.error);
        res.json({ success: false, error: result.error || 'Failed to fetch SanMar product', products: [] });
      }
    } catch (error: any) {
      console.error('[SanMar API] Error:', error.message);
      res.status(500).json({ success: false, error: error.message, products: [] });
    }
  });

  app.get("/api/ss-activewear/products/:styleId", async (req, res) => {
    try {
      const { styleId } = req.params;
      const cacheKey = `products_${styleId}`;
      
      const cached = ssProductCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return res.json({ success: true, products: cached.data, allVariants: cached.allVariants });
      }

      const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
      const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
      
      if (!accountNumber || !apiKey) {
        return res.status(500).json({ success: false, error: "S&S Activewear credentials not configured" });
      }

      const auth = Buffer.from(`${accountNumber}:${apiKey}`).toString('base64');
      
      const response = await fetch(`${SS_ACTIVEWEAR_BASE_URL}/products/?styleID=${styleId}`, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('S&S API response:', response.status, errorText);
        throw new Error(`S&S API error: ${response.status}`);
      }

      const data = await response.json();
      console.log(`S&S API returned ${Array.isArray(data) ? data.length : 0} products for styleID ${styleId}`);
      
      // Track minimum price per color (across all sizes)
      const colorMap = new Map<string, SSProductImage>();
      const colorMinPrice = new Map<string, number>();
      
      // Build full variants list (all color+size combinations) for size selection
      const allVariants: Array<{
        colorName: string;
        colorCode: string;
        sizeName: string;
        piecePrice: number;
        qty: number;
        inStock: boolean;
        colorFrontImage: string;
        colorBackImage: string;
        colorSideImage: string;
        colorDirectSideImage: string;
      }> = [];
      
      for (const product of data) {
        const price = product.customerPrice || product.salePrice || product.piecePrice || 0;
        const existingMinPrice = colorMinPrice.get(product.colorName) || Infinity;
        
        // Always track the minimum price for this color
        if (price > 0 && price < existingMinPrice) {
          colorMinPrice.set(product.colorName, price);
        }
        
        // Add to full variants list (for size availability)
        const qty = product.qty || 0;
        allVariants.push({
          colorName: product.colorName || '',
          colorCode: product.colorCode || '',
          sizeName: product.sizeName || '',
          piecePrice: price,
          qty: qty,
          inStock: qty > 0,
          colorFrontImage: product.colorFrontImage ? `${SS_IMAGE_BASE_URL}${product.colorFrontImage}` : '',
          colorBackImage: product.colorBackImage ? `${SS_IMAGE_BASE_URL}${product.colorBackImage}` : '',
          colorSideImage: product.colorSideImage ? `${SS_IMAGE_BASE_URL}${product.colorSideImage}` : '',
          colorDirectSideImage: product.colorDirectSideImage ? `${SS_IMAGE_BASE_URL}${product.colorDirectSideImage}` : '',
        });
        
        // Store the first occurrence of each color (for images)
        if (!colorMap.has(product.colorName)) {
          colorMap.set(product.colorName, {
            styleID: product.styleID,
            styleName: product.styleName,
            colorName: product.colorName,
            colorCode: product.colorCode || '',
            colorHex: product.color1 || '#CCCCCC',
            colorFrontImage: product.colorFrontImage ? `${SS_IMAGE_BASE_URL}${product.colorFrontImage}` : '',
            colorBackImage: product.colorBackImage ? `${SS_IMAGE_BASE_URL}${product.colorBackImage}` : '',
            colorSideImage: product.colorSideImage ? `${SS_IMAGE_BASE_URL}${product.colorSideImage}` : '',
            colorDirectSideImage: product.colorDirectSideImage ? `${SS_IMAGE_BASE_URL}${product.colorDirectSideImage}` : '',
            piecePrice: price,
            sizeName: product.sizeName || '',
          });
        }
      }
      
      // Update each color with its minimum price across all sizes
      colorMinPrice.forEach((minPrice, colorName) => {
        const existing = colorMap.get(colorName);
        if (existing && minPrice !== Infinity) {
          existing.piecePrice = minPrice;
        }
      });

      const products = Array.from(colorMap.values());
      
      // Cache both products (color-deduplicated) and allVariants (all sizes)
      ssProductCache.set(cacheKey, { data: products, allVariants, timestamp: Date.now() });
      
      res.json({ success: true, products, allVariants });
    } catch (error) {
      console.error('S&S Activewear API error:', error);
      res.status(500).json({ success: false, error: "Failed to fetch products from S&S Activewear" });
    }
  });

  app.get("/api/wholesale/orders/lookup/:orderNumber", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      
      let quoteData: any = null;
      try {
        if (order.notes && order.notes.startsWith('{')) {
          quoteData = JSON.parse(order.notes);
        }
      } catch {}
      
      const isAdminQuote = quoteData?.type === 'admin_quote';
      
      if (isAdminQuote && quoteData?.items) {
        for (const item of quoteData.items) {
          if (!item.imageUrl && item.supplierStyleId) {
            const product = await storage.getSupplierProductByStyleNumber(item.supplierStyleId);
            if (product?.imageUrl) {
              item.imageUrl = product.imageUrl.startsWith('http') ? product.imageUrl : `https://www.ssactivewear.com/${product.imageUrl}`;
            }
          }
        }
        order.notes = JSON.stringify(quoteData);
      } else if (!isAdminQuote && order.garmentStyle) {
        const styleMatch = order.garmentStyle.match(/(\d{3,}[A-Z]*)/i);
        const styleNumber = styleMatch ? styleMatch[1] : null;
        let productImageUrl: string | null = null;
        if (styleNumber) {
          const product = await storage.getSupplierProductByStyleNumber(styleNumber);
          if (product?.imageUrl) {
            productImageUrl = product.imageUrl.startsWith('http') ? product.imageUrl : `https://www.ssactivewear.com/${product.imageUrl}`;
          }
        }

        let sizeQuantities: Record<string, number> = {};
        if (order.sizeBreakdown) {
          if (typeof order.sizeBreakdown === 'string') {
            try { sizeQuantities = JSON.parse(order.sizeBreakdown as string); } catch {
              const sizePattern = /([A-Z0-9]+)\s*[-:]\s*(\d+)/gi;
              let match;
              while ((match = sizePattern.exec(order.sizeBreakdown as string)) !== null) {
                sizeQuantities[match[1].toUpperCase()] = parseInt(match[2]);
              }
            }
          } else if (typeof order.sizeBreakdown === 'object') {
            sizeQuantities = order.sizeBreakdown as Record<string, number>;
          }
        }

        let imprints: any[] = [];
        if (order.printLocations && Array.isArray(order.printLocations)) {
          imprints = (order.printLocations as any[]).map((loc: any, idx: number) => ({
            id: `imprint-${idx}`,
            location: loc.location || 'Front',
            method: loc.method || 'screen',
            colors: loc.colorCount || 1,
          }));
        }

        const reconstructedData = {
          type: 'admin_quote',
          items: [{
            productId: null,
            supplierStyleId: styleNumber,
            productName: order.garmentStyle,
            color: order.garmentColor || '',
            imageUrl: productImageUrl,
            description: order.garmentStyle,
            sizeQuantities,
            unitPrice: order.pricePerItem ? parseFloat(order.pricePerItem) : 0,
            total: parseFloat(order.totalPrice) || 0,
            imprints,
          }],
          mockups: [],
          fees: [],
          totalQuantity: order.quantity,
          itemTotal: parseFloat(order.totalPrice) || 0,
          feesTotal: 0,
          overheadAmount: 0,
        };
        order.notes = JSON.stringify(reconstructedData);
      }
      
      res.json({ success: true, order });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch order" });
    }
  });

  // ── Public order-tracking action endpoints (no auth – order number is the key) ──

  app.get("/api/orders/track/:orderNumber/proofs", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      const proofs = await storage.getProofs(order.id);
      const proofsWithItems = await Promise.all(proofs.map(async (p) => ({
        ...p,
        items: await storage.getProofItems(p.id),
      })));
      res.json({ success: true, proofs: proofsWithItems });
    } catch {
      res.status(500).json({ success: false, error: "Failed to fetch proofs" });
    }
  });

  app.post("/api/orders/track/:orderNumber/approve-proof", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      const { customerName = order.contactName } = req.body;
      const proofs = await storage.getProofs(order.id);
      const pending = proofs.find(p => p.status === "pending");
      if (!pending) return res.status(400).json({ success: false, error: "No pending proof found" });

      await storage.updateProof(pending.id, { status: "approved", approvedByName: customerName, approvedAt: new Date() });
      await storage.updateWholesaleOrder(order.id, { status: "invoice_sent" });
      await storage.addOrderStatusHistoryEntry(order.id, "invoice_sent", `Proof approved by ${customerName} via order tracking`);

      try {
        const stripe = await getUncachableStripeClient();
        const amountCents = Math.round(Number(order.totalPrice) * 100);
        const existing = await stripe.customers.list({ email: order.contactEmail, limit: 1 });
        const customer = existing.data.length > 0
          ? existing.data[0]
          : await stripe.customers.create({ email: order.contactEmail, name: order.contactName });
        await stripe.invoiceItems.create({ customer: customer.id, amount: amountCents, currency: "usd", description: `Order ${order.orderNumber}` });
        const invoice = await stripe.invoices.create({ customer: customer.id, auto_advance: false, metadata: { orderNumber: order.orderNumber, orderId: order.id } });
        const finalized = await stripe.invoices.finalizeInvoice(invoice.id);
        await stripe.invoices.sendInvoice(finalized.id);
      } catch (invoiceErr) {
        console.error("[Stripe] Invoice generation failed after tracking proof approval:", invoiceErr);
      }
      sendAdminProofApproved(order.orderNumber, order.contactName, order.contactEmail).catch(() => {});
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, error: "Failed to approve proof" });
    }
  });

  app.post("/api/orders/track/:orderNumber/reject-proof", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      const { reason = "No reason provided" } = req.body;
      const proofs = await storage.getProofs(order.id);
      const pending = proofs.find(p => p.status === "pending");
      if (!pending) return res.status(400).json({ success: false, error: "No pending proof found" });

      await storage.updateProof(pending.id, { status: "rejected", rejectedAt: new Date(), rejectionReason: reason });
      await storage.updateWholesaleOrder(order.id, { status: "pending_proof" });
      await storage.addOrderStatusHistoryEntry(order.id, "pending_proof", `Revision requested: ${reason}`);
      sendAdminProofChangesRequested(order.orderNumber, order.contactName, reason).catch(() => {});
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, error: "Failed to request changes" });
    }
  });

  app.post("/api/orders/track/:orderNumber/approve-quote", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      await storage.updateWholesaleOrder(order.id, { status: "pending_proof" });
      await storage.addOrderStatusHistoryEntry(order.id, "pending_proof", `Quote approved by customer via order tracking`);
      sendAdminQuoteApproved(order.orderNumber, order.contactName, order.contactEmail).catch(() => {});
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, error: "Failed to approve quote" });
    }
  });

  app.post("/api/orders/track/:orderNumber/reject-quote", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      const { reason = "No reason provided" } = req.body;
      await storage.updateWholesaleOrder(order.id, { status: "quote" });
      await storage.addOrderStatusHistoryEntry(order.id, "quote", `Quote changes requested: ${reason}`);
      sendAdminQuoteChangesRequested(order.orderNumber, order.contactName, order.contactEmail, reason).catch(() => {});
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, error: "Failed to request quote changes" });
    }
  });

  app.patch("/api/wholesale/orders/:id/status", async (req, res) => {
    try {
      const { status, note } = req.body;
      const order = await storage.updateOrderStatus(req.params.id, status, note);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      res.json({ success: true, order });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update order status" });
    }
  });

  app.get("/api/wholesale/orders/:id/history", async (req, res) => {
    try {
      const history = await storage.getOrderStatusHistory(req.params.id);
      res.json({ success: true, history });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch order history" });
    }
  });

  // Email preview endpoint - returns what would be sent without sending
  app.post("/api/wholesale/orders/:id/notify/preview", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }

      const { template, customMessage } = req.body;
      
      const preview = getEmailPreview(template, {
        orderNumber: order.orderNumber,
        customerName: order.contactName || undefined,
        status: order.status,
        proofUrl: order.proofUrl || undefined,
        trackingNumber: order.trackingNumber || undefined,
        customMessage,
      });
      
      res.json({ 
        success: true, 
        preview,
        recipientEmail: order.contactEmail,
      });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to generate preview" });
    }
  });

  // Customer notification endpoint - send email updates to customers
  app.post("/api/wholesale/orders/:id/notify", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }

      const { template, customMessage } = req.body;
      
      // Import email service
      const { sendOrderEmail, sendStatusUpdate, sendProofReady, sendOrderShipped, sendPaymentReceived } = await import("./emailService");
      
      let success = false;
      
      if (template === "custom" && customMessage) {
        // Send custom message via status update template
        success = await sendOrderEmail("order_status_update", {
          to: order.contactEmail,
          orderNumber: order.orderNumber,
          customerName: order.contactName,
          status: customMessage,
        });
      } else if (template === "proof_ready") {
        const orderProofs = await storage.getProofs(order.id);
        const latestProof = orderProofs[0];
        if (latestProof) {
          const proofItems = await storage.getProofItems(latestProof.id);
          const siteUrl = process.env.REPLIT_DOMAINS?.split(',')[0] ? 'https://' + process.env.REPLIT_DOMAINS.split(',')[0] : 'http://localhost:5000';
          const approvalUrl = `${siteUrl}/proof/${latestProof.proofToken}`;
          const imageItems = proofItems.filter(item => item.imageUrl);
          if (imageItems.length > 0) {
            const { sendHtmlEmail } = await import('./emailService');
            const imagesHtml = imageItems.map(item => `
              <div style="margin-bottom: 16px; text-align: center;">
                <img src="${item.imageUrl.startsWith('/') ? siteUrl + item.imageUrl : item.imageUrl}" alt="${item.name}" style="max-width: 100%; max-height: 400px; border-radius: 8px; border: 1px solid #e5e7eb;" />
                <p style="color: #666; font-size: 14px; margin-top: 8px;">${item.name}</p>
              </div>
            `).join('');
            const html = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Your Proof is Ready!</h2>
                <p>Hello ${order.contactName},</p>
                <p>Your proof for Order #${order.orderNumber} is ready for review:</p>
                ${imagesHtml}
                <div style="margin: 30px 0; text-align: center;">
                  <a href="${approvalUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Review & Approve Proof</a>
                </div>
                <p style="color: #666; font-size: 14px;">Please review carefully for spelling, colors, design placement, and quantities.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                <p style="color: #999; font-size: 12px;">Neighborhood Print Shop</p>
              </div>
            `;
            success = await sendHtmlEmail(order.contactEmail, `Your Proof is Ready - ${order.orderNumber}`, html, `Your proof for Order #${order.orderNumber} is ready. Review at: ${approvalUrl}`);
          } else {
            success = await sendProofReady(order.contactEmail, order.orderNumber, order.contactName, approvalUrl);
          }
        } else {
          success = await sendProofReady(order.contactEmail, order.orderNumber, order.contactName, order.proofUrl || undefined);
        }
      } else if (template === "shipped") {
        success = await sendOrderShipped(order.contactEmail, order.orderNumber, order.contactName, order.trackingNumber || undefined);
      } else if (template === "payment_received") {
        const deposit = order.depositAmount ? parseFloat(order.depositAmount) : undefined;
        const total = parseFloat(order.totalPrice);
        success = await sendPaymentReceived(order.contactEmail, order.orderNumber, order.contactName, deposit, total);
      } else if (template === "status_update") {
        success = await sendStatusUpdate(order.contactEmail, order.orderNumber, order.status, order.contactName);
      } else {
        return res.status(400).json({ success: false, error: "Invalid notification template" });
      }

      if (success) {
        // Log the notification in order history
        await storage.addOrderStatusHistoryEntry(order.id, order.status, `Email notification sent: ${template}`);
        res.json({ success: true, message: "Notification sent successfully" });
      } else {
        res.status(500).json({ success: false, error: "Failed to send notification" });
      }
    } catch (error) {
      console.error("Notification error:", error);
      res.status(500).json({ success: false, error: "Failed to send notification" });
    }
  });

  app.get("/api/stripe/config", async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ success: true, publishableKey });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to get Stripe config" });
    }
  });

  // Note: Stripe webhook is handled in server/index.ts before JSON middleware

  app.post("/api/wholesale/orders/:id/checkout", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }

      const { depositType } = req.body;
      const totalPrice = parseFloat(order.totalPrice);
      const paidAmount = parseFloat(order.paidAmount || "0");
      const remainingBalance = totalPrice - paidAmount;

      if (remainingBalance <= 0.01) {
        return res.status(400).json({ success: false, error: "This order is already fully paid." });
      }

      if (order.status === "cancelled") {
        return res.status(400).json({ success: false, error: "Cannot pay for a cancelled order." });
      }
      
      let amount: number;
      let description: string;
      
      if (depositType === "full") {
        amount = Math.round(totalPrice * 100);
        description = `Full payment for Order ${order.orderNumber}`;
      } else if (depositType === "remaining") {
        amount = Math.round(remainingBalance * 100);
        description = `Remaining balance for Order ${order.orderNumber}`;
      } else {
        amount = Math.round(totalPrice * 0.5 * 100);
        description = `50% deposit for Order ${order.orderNumber}`;
      }

      const stripe = await getUncachableStripeClient();
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: description,
              description: `${order.garmentStyle} - ${order.garmentColor} - Qty: ${order.quantity}`,
            },
            unit_amount: amount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${req.protocol}://${req.get('host')}/order-confirmation/${order.orderNumber}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${req.protocol}://${req.get('host')}/wholesale?payment=cancelled`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          depositType,
          amount: (amount / 100).toFixed(2),
          customerEmail: order.contactEmail,
          customerName: order.contactName,
        },
      });

      // Store the Stripe session ID but DON'T update status yet - webhook will confirm payment
      await storage.updateOrderStripeSession(order.id, session.id);
      
      // Create pending payment record
      await storage.createPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        stripeSessionId: session.id,
        amount: (amount / 100).toFixed(2),
        paymentType: depositType,
        status: 'pending',
        customerEmail: order.contactEmail,
        customerName: order.contactName,
      });

      res.json({ success: true, url: session.url });
    } catch (error) {
      console.error('Checkout error:', error);
      res.status(500).json({ success: false, error: "Failed to create checkout session" });
    }
  });

  // Wholesale: create PaymentIntent (embedded Stripe Payment Element)
  app.post("/api/wholesale/orders/:id/payment-intent", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });
      if (order.status === "cancelled") return res.status(400).json({ success: false, error: "Cannot pay for a cancelled order." });

      const { depositType = "remaining" } = req.body;
      const totalPrice = parseFloat(order.totalPrice);
      const paidAmount = parseFloat(order.paidAmount || "0");
      const remainingBalance = totalPrice - paidAmount;
      if (remainingBalance <= 0.01) return res.status(400).json({ success: false, error: "Order already fully paid." });

      let amount: number;
      let description: string;
      if (depositType === "full") {
        amount = Math.round(totalPrice * 100);
        description = `Full payment – Order ${order.orderNumber}`;
      } else if (depositType === "deposit") {
        amount = Math.round(totalPrice * 0.5 * 100);
        description = `50% deposit – Order ${order.orderNumber}`;
      } else {
        amount = Math.round(remainingBalance * 100);
        description = `Balance due – Order ${order.orderNumber}`;
      }

      const stripe = await getUncachableStripeClient();
      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: "usd",
        description,
        receipt_email: order.contactEmail,
        metadata: {
          orderType: "wholesale",
          orderId: order.id,
          orderNumber: order.orderNumber,
          depositType,
          amount: (amount / 100).toFixed(2),
          customerEmail: order.contactEmail,
          customerName: order.contactName,
        },
      });

      await storage.updateOrderStripeSession(order.id, paymentIntent.id);
      await storage.createPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        stripeSessionId: paymentIntent.id,
        amount: (amount / 100).toFixed(2),
        paymentType: depositType,
        status: "pending",
        customerEmail: order.contactEmail,
        customerName: order.contactName,
      });

      res.json({ success: true, clientSecret: paymentIntent.client_secret, amount, description });
    } catch (error) {
      console.error("[PaymentIntent/wholesale] Error:", error);
      res.status(500).json({ success: false, error: "Failed to create payment intent" });
    }
  });

  app.get("/api/wholesale/verify-payment", async (req, res) => {
    try {
      const sessionId = req.query.session_id as string;
      if (!sessionId) {
        return res.status(400).json({ success: false, error: "Missing session_id" });
      }

      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      if (!session) {
        return res.status(404).json({ success: false, error: "Session not found" });
      }

      const { orderId, orderNumber, depositType, amount } = session.metadata || {};

      if (session.payment_status === 'paid') {
        const existingPayment = await storage.getPaymentBySessionId(sessionId);
        const alreadyProcessed = existingPayment?.status === 'completed';

        if (!alreadyProcessed && orderId) {
          const currentOrder = await storage.getWholesaleOrder(orderId);
          const alreadyRecorded = currentOrder?.stripePaymentIntentId === session.payment_intent;
          
          if (!alreadyRecorded) {
            await storage.updatePaymentStatus(
              sessionId,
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

            console.log(`[VerifyPayment] Order ${orderNumber} payment confirmed: $${amount} (${depositType})`);
          }
        }

        const order = orderNumber ? await storage.getWholesaleOrderByNumber(orderNumber) : null;

        return res.json({
          success: true,
          paymentStatus: 'paid',
          amountPaid: amount || '0',
          depositType: depositType || 'full',
          orderNumber: orderNumber || '',
          order: order ? {
            totalPrice: order.totalPrice,
            paidAmount: order.paidAmount,
            status: order.status,
          } : null,
        });
      }

      return res.json({
        success: true,
        paymentStatus: session.payment_status || 'unpaid',
        orderNumber: orderNumber || '',
      });
    } catch (error) {
      console.error('Payment verification error:', error);
      res.status(500).json({ success: false, error: "Failed to verify payment" });
    }
  });

  registerObjectStorageRoutes(app);

  // ============ ADMIN ROUTES ============

  // Check admin status
  app.get("/api/admin/status", async (req, res) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.json({ success: true, isAdmin: false, isAuthenticated: false });
    }
    const user = req.user as any;
    const userId = user?.claims?.sub || user?.id;
    if (!userId) {
      return res.json({ success: true, isAdmin: false, isAuthenticated: true });
    }
    const dbUser = await storage.getUser(userId);
    res.json({ success: true, isAdmin: dbUser?.isAdmin || false, isAuthenticated: true, user: dbUser });
  });

  // Make a user an admin (only existing admins can promote others, unless no admins exist yet)
  app.post("/api/admin/make-admin", async (req, res) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ success: false, error: "Not authenticated" });
    }
    const user = req.user as any;
    const userId = user?.claims?.sub || user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, error: "User not found" });
    }
    
    const currentUser = await storage.getUser(userId);
    const hasAnyAdmin = await storage.hasAnyAdmin();
    
    if (hasAnyAdmin && !currentUser?.isAdmin) {
      return res.status(403).json({ success: false, error: "Only admins can promote users" });
    }
    
    const targetUserId = req.body.userId || userId;
    const updated = await storage.setUserAdmin(targetUserId, true);
    res.json({ success: true, user: updated });
  });

  // Admin: Get all orders with details
  app.get("/api/admin/orders", requireAdmin, async (req, res) => {
    try {
      const orders = await storage.getWholesaleOrders();
      res.json({ success: true, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch orders" });
    }
  });

  // Admin: Update order
  app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    try {
      const previousOrder = await storage.getWholesaleOrder(req.params.id);
      const order = await storage.updateWholesaleOrder(req.params.id, req.body);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      
      // If status changed, add to history and optionally send notification
      if (previousOrder && req.body.status && previousOrder.status !== req.body.status) {
        await storage.addOrderStatusHistoryEntry(order.id, req.body.status, `Status updated by admin`);
        
        // Auto-schedule production when order is paid (if not already scheduled)
        const productionStatuses = ["paid", "pending_proof", "proof_sent", "proof_approved", "in_production"];
        if (productionStatuses.includes(req.body.status) && !order.scheduledProductionDate) {
          // Default: schedule for 5 business days from now
          const scheduleDate = new Date();
          scheduleDate.setDate(scheduleDate.getDate() + 7);
          await storage.updateWholesaleOrder(order.id, { scheduledProductionDate: scheduleDate });
        }
        
        // Auto-send notifications for key status changes
        const autoNotifyStatuses = ["proof_sent", "shipped", "delivered"];
        if (autoNotifyStatuses.includes(req.body.status)) {
          const { sendProofReady, sendOrderShipped, sendStatusUpdate } = await import("./emailService");
          
          if (req.body.status === "proof_sent") {
            sendProofReady(order.contactEmail, order.orderNumber, order.contactName, order.proofUrl || undefined)
              .catch(err => console.error("Auto-notify error:", err));
          } else if (req.body.status === "shipped") {
            sendOrderShipped(order.contactEmail, order.orderNumber, order.contactName, order.trackingNumber || undefined)
              .catch(err => console.error("Auto-notify error:", err));
          } else {
            sendStatusUpdate(order.contactEmail, order.orderNumber, req.body.status, order.contactName)
              .catch(err => console.error("Auto-notify error:", err));
          }
        }
      }
      
      res.json({ success: true, order });
    } catch (error) {
      console.error("Order update error:", error);
      res.status(500).json({ success: false, error: "Failed to update order" });
    }
  });

  // Admin: Update order production schedule
  app.patch("/api/admin/orders/:id/schedule", requireAdmin, async (req, res) => {
    try {
      const { date } = req.body;
      const scheduledProductionDate = date ? new Date(date + "T12:00:00") : null;
      
      const order = await storage.updateWholesaleOrder(req.params.id, {
        scheduledProductionDate,
      });
      
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      
      res.json({ success: true, order });
    } catch (error) {
      console.error("Schedule update error:", error);
      res.status(500).json({ success: false, error: "Failed to update schedule" });
    }
  });

  // Admin: Get quote by ID with parsed items/imprints
  app.get("/api/admin/quotes/:id", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Quote not found" });
      }
      
      // Parse the quote data from notes field
      let quoteData: any = {};
      try {
        quoteData = order.notes ? JSON.parse(order.notes) : {};
      } catch {
        quoteData = {};
      }
      
      // Build items array - handle both admin-created quotes (items in notes) 
      // and customer-submitted quotes (product info at order level)
      let items = quoteData.items || [];
      
      for (const item of items) {
        if (!item.imageUrl && item.supplierStyleId) {
          const prod = await storage.getSupplierProductByStyleNumber(item.supplierStyleId);
          if (prod?.imageUrl) {
            item.imageUrl = prod.imageUrl.startsWith('http') ? prod.imageUrl : `https://www.ssactivewear.com/${prod.imageUrl}`;
          }
        }
      }
      
      if (items.length === 0 && order.garmentStyle) {
        // Extract style number from garment style string (e.g., "Comfort Colors 1717" -> "1717")
        const styleMatch = order.garmentStyle.match(/(\d{3,}[A-Z]?)/i);
        const styleNumber = styleMatch ? styleMatch[1] : null;
        
        // Build size quantities from order's sizeBreakdown
        let sizeQuantities: Record<string, number> = {};
        if (order.sizeBreakdown) {
          if (typeof order.sizeBreakdown === 'string') {
            try {
              sizeQuantities = JSON.parse(order.sizeBreakdown);
            } catch {
              // If it's a comma-separated string like "S-10, M-20, L-15"
              const sizePattern = /([A-Z0-9]+)\s*[-:]\s*(\d+)/gi;
              let match;
              while ((match = sizePattern.exec(order.sizeBreakdown)) !== null) {
                sizeQuantities[match[1].toUpperCase()] = parseInt(match[2]);
              }
            }
          } else if (typeof order.sizeBreakdown === 'object') {
            sizeQuantities = order.sizeBreakdown as Record<string, number>;
          }
        }
        
        // Build imprints from order's printLocations
        let imprints: any[] = [];
        if (order.printLocations && Array.isArray(order.printLocations)) {
          imprints = order.printLocations.map((loc: any, idx: number) => ({
            id: `imprint-${idx}`,
            location: loc.location || 'Front',
            method: loc.method || 'screen',
            colors: loc.colorCount || 1,
          }));
        }
        if (imprints.length === 0) {
          // Default imprint if none specified
          imprints = [{
            id: 'imprint-0',
            location: 'Front',
            method: order.decorationMethod === 'embroidery' ? 'embroidery' : 'screen',
            colors: order.totalPrintColors || 1,
          }];
        }
        
        let productImageUrl: string | null = null;
        if (styleNumber) {
          const product = await storage.getSupplierProductByStyleNumber(styleNumber);
          if (product?.imageUrl) {
            productImageUrl = product.imageUrl.startsWith('http') ? product.imageUrl : `https://www.ssactivewear.com/${product.imageUrl}`;
          }
        }
        items = [{
          productId: null,
          supplierStyleId: styleNumber,
          styleNumber: styleNumber,
          productName: order.garmentStyle,
          color: order.garmentColor || '',
          imageUrl: productImageUrl,
          description: order.garmentStyle,
          sizeQuantities: sizeQuantities,
          unitPrice: order.pricePerItem ? parseFloat(order.pricePerItem) : 0,
          imprints: imprints,
        }];
      }
      
      // Return order with parsed items and imprints
      res.json({
        success: true,
        id: order.id,
        orderNumber: order.orderNumber,
        contactName: order.contactName,
        contactEmail: order.contactEmail,
        contactPhone: order.contactPhone,
        organizationName: order.organizationName,
        status: order.status,
        totalPrice: order.totalPrice,
        paidAmount: order.paidAmount || "0.00",
        items: items,
        fees: quoteData.fees || [],
        mockups: quoteData.mockups || [],
        nickname: order.nickname || quoteData.nickname || '',
        customerNotes: quoteData.customerNotes || order.specialInstructions || '',
        productionNotes: quoteData.productionNotes || '',
        totalQuantity: quoteData.totalQuantity || order.quantity,
        itemTotal: quoteData.itemTotal,
        feesTotal: quoteData.feesTotal,
        salesTax: quoteData.salesTax,
        salesTaxRate: quoteData.salesTaxRate,
        taxExempt: quoteData.taxExempt || false,
        shippingCost: quoteData.shippingCost || 0,
        shippingMethod: quoteData.shippingMethod || "",
        creditCardFeeEnabled: quoteData.creditCardFeeEnabled ?? true,
        creditCardFeeRate: quoteData.creditCardFeeRate ?? 3,
        creditCardFeeAmount: quoteData.creditCardFeeAmount || 0,
        rushOrder: quoteData.rushOrder || false,
        rushFeeAmount: quoteData.rushFeeAmount || 0,
        garmentTotal: quoteData.garmentTotal || 0,
        imprintTotal: quoteData.imprintTotal || 0,
        sizeUpchargeTotal: quoteData.sizeUpchargeTotal || 0,
        overheadAmount: quoteData.overheadAmount || 0,
        overheadBaked: quoteData.overheadBaked || false,
        customerDiscountPercent: quoteData.customerDiscountPercent || 0,
        customerDiscountAmount: quoteData.customerDiscountAmount || 0,
        manualDiscountEnabled: quoteData.manualDiscountEnabled || false,
        manualDiscountType: quoteData.manualDiscountType || "percentage",
        manualDiscountValue: quoteData.manualDiscountValue || 0,
        manualDiscountAmount: quoteData.manualDiscountAmount || 0,
        manualDiscountNote: quoteData.manualDiscountNote || "",
        customerDueDate: order.estimatedDelivery ? order.estimatedDelivery.toISOString ? order.estimatedDelivery.toISOString() : order.estimatedDelivery : null,
        productionDueDate: order.scheduledProductionDate ? order.scheduledProductionDate.toISOString ? order.scheduledProductionDate.toISOString() : order.scheduledProductionDate : null,
      });
    } catch (error: any) {
      console.error("Get quote error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to get quote" });
    }
  });

  // Admin: Create quote manually
  app.post("/api/admin/quotes", requireAdmin, async (req, res) => {
    try {
      const { 
        contactName, contactEmail, contactPhone, organization, 
        nickname, customerNotes, productionNotes,
        items, fees, mockups,
        totalQuantity, itemTotal, feesTotal, salesTax, totalPrice, 
        customerDiscountPercent, customerDiscountAmount,
        manualDiscountEnabled, manualDiscountType, manualDiscountValue, manualDiscountAmount, manualDiscountNote,
        sendEmail, isRush, rushOrder, taxExempt, shippingCost, shippingMethod,
        garmentTotal, imprintTotal, sizeUpchargeTotal,
        overheadAmount, overheadBaked, rushFeeAmount,
        creditCardFeeEnabled, creditCardFeeRate, creditCardFeeAmount,
        customerDueDate, productionDueDate
      } = req.body;
      
      // Generate order number
      const orderNumber = `QT-${Date.now().toString(36).toUpperCase()}`;
      
      // Build comprehensive quote data for storage in notes field as JSON
      const quoteData = {
        type: "admin_quote",
        nickname: nickname || null,
        customerNotes: customerNotes || null,
        productionNotes: productionNotes || null,
        items: items || [],
        fees: fees || [],
        mockups: mockups || [],
        totalQuantity: totalQuantity || 0,
        itemTotal: itemTotal || 0,
        garmentTotal: garmentTotal || 0,
        imprintTotal: imprintTotal || 0,
        sizeUpchargeTotal: sizeUpchargeTotal || 0,
        overheadAmount: overheadAmount || 0,
        overheadBaked: overheadBaked || false,
        rushOrder: rushOrder || isRush || false,
        rushFeeAmount: rushFeeAmount || 0,
        feesTotal: feesTotal || 0,
        salesTax: salesTax || 0,
        salesTaxRate: 0.0725,
        taxExempt: taxExempt || false,
        shippingCost: shippingCost || 0,
        shippingMethod: shippingMethod || "",
        creditCardFeeEnabled: creditCardFeeEnabled ?? true,
        creditCardFeeRate: creditCardFeeRate ?? 3,
        creditCardFeeAmount: creditCardFeeAmount || 0,
        customerDiscountPercent: customerDiscountPercent || 0,
        customerDiscountAmount: customerDiscountAmount || 0,
        manualDiscountEnabled: manualDiscountEnabled || false,
        manualDiscountType: manualDiscountType || "percentage",
        manualDiscountValue: manualDiscountValue || 0,
        manualDiscountAmount: manualDiscountAmount || 0,
        manualDiscountNote: manualDiscountNote || "",
      };
      
      // Build print locations summary from items
      const printLocations = (items || []).flatMap((item: any) => 
        (item.imprints || []).map((imp: any) => ({
          location: imp.location,
          colorCount: imp.colors || 1,
        }))
      );
      
      // Calculate max print colors across any single location
      const totalPrintColors = printLocations.length > 0 
        ? Math.max(...printLocations.map((loc: any) => loc.colorCount || 1))
        : 1;
      
      // Get first item details for garment fields (or use defaults)
      const firstItem = items?.[0] || {};
      const garmentStyle = firstItem.productName || firstItem.description || "Custom Quote";
      const garmentColor = firstItem.color || "Various";
      
      // Calculate garment cost from item unitCost (supplier base price)
      // Falls back to deriving from unitPrice / 1.35 markup if unitCost not provided
      let garmentUnitCost = firstItem.unitCost || 0;
      if (!garmentUnitCost && firstItem.unitPrice) {
        garmentUnitCost = parseFloat((firstItem.unitPrice / 1.35).toFixed(2));
      }
      
      // Create the order/quote record with all required fields
      const order = await storage.createWholesaleOrder({
        orderNumber,
        contactName,
        contactEmail,
        contactPhone: contactPhone || null,
        organizationName: organization || null,
        status: "quote",
        garmentStyle,
        garmentColor,
        garmentCost: String(garmentUnitCost),
        quantity: totalQuantity || 1,
        sizeBreakdown: items?.[0]?.sizeQuantities || {},
        printLocations: printLocations.length > 0 ? printLocations : [{ location: "Front", colorCount: 1 }],
        totalPrintColors,
        laborCost: "0",
        subtotal: (itemTotal || 0).toFixed(2),
        profitMargin: "35.00",
        totalPrice: (totalPrice || 0).toFixed(2),
        pricePerItem: totalQuantity > 0 ? ((totalPrice || 0) / totalQuantity).toFixed(2) : "0",
        isRushOrder: rushOrder || isRush || false,
        rushFee: (rushFeeAmount || 0).toFixed(2),
        nickname: nickname || null,
        notes: JSON.stringify(quoteData),
        estimatedDelivery: customerDueDate ? new Date(customerDueDate) : null,
        scheduledProductionDate: productionDueDate ? new Date(productionDueDate) : null,
      });
      
      // Add status history entry
      await storage.addOrderStatusHistoryEntry(order.id, "quote", "Quote created by admin");
      
      // Upsert customer record for future autocomplete
      if (contactEmail) {
        storage.upsertCustomer({
          email: contactEmail,
          name: contactName || null,
          phone: contactPhone || null,
          company: organization || null,
          incrementOrders: true,
        }).catch(err => console.error("Customer upsert error:", err));
      }
      
      // Send email to customer if requested
      if (sendEmail && contactEmail) {
        const hasMockups = mockups && mockups.length > 0 && mockups.some((m: any) => m.imageUrl);
        const user = req.user as any;
        let emailSubject = '';
        let emailText = '';
        
        try {
          if (hasMockups) {
            const { sendHtmlEmail } = await import("./emailService");
            const siteUrl = process.env.REPLIT_DOMAINS?.split(',')[0] ? 'https://' + process.env.REPLIT_DOMAINS.split(',')[0] : 'http://localhost:5000';
            const trackingUrl = `${siteUrl}/track-order?order=${orderNumber}`;
            const mockupsHtml = mockups.filter((m: any) => m.imageUrl).map((m: any) => `
              <div style="margin-bottom: 16px; text-align: center;">
                <img src="${m.imageUrl.startsWith('/') ? siteUrl + m.imageUrl : m.imageUrl}" alt="${m.name || 'Mockup'}" style="max-width: 100%; max-height: 400px; border-radius: 8px; border: 1px solid #e5e7eb;" />
                ${m.name ? `<p style="color: #666; font-size: 14px; margin-top: 8px;">${m.name}</p>` : ''}
              </div>
            `).join('');
            emailSubject = `Quote Ready - ${orderNumber} - Neighborhood Print Shop`;
            emailText = `Your quote ${orderNumber} is ready. View at: ${trackingUrl}`;
            const html = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Your Quote from Neighborhood Print Shop</h2>
                <p>Hello ${contactName || 'Customer'},</p>
                <p>Thank you for your quote request! Here are your mockups:</p>
                ${mockupsHtml}
                <p>Reference Number: <strong>${orderNumber}</strong></p>
                ${totalPrice ? `<p>Estimated Total: <strong>$${Number(totalPrice).toFixed(2)}</strong></p>` : ''}
                <div style="margin: 30px 0; text-align: center;">
                  <a href="${trackingUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Quote Details</a>
                </div>
                <p style="color: #666; font-size: 14px;">Reply to this email or contact us at support@neighborhoodclt.com with any questions.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                <p style="color: #999; font-size: 12px;">All proceeds support Home Front ministries' Gospel education and training programs.</p>
                <p style="color: #999; font-size: 12px;">Neighborhood Print Shop</p>
              </div>
            `;
            await sendHtmlEmail(contactEmail, emailSubject, html, emailText);
          } else {
            const { sendQuoteConfirmation } = await import("./emailService");
            emailSubject = `Quote Confirmation - ${orderNumber} - Neighborhood Print Shop`;
            emailText = `Your quote ${orderNumber} has been created.`;
            await sendQuoteConfirmation(contactEmail, orderNumber, contactName, totalPrice || 0);
          }
          
          // Log the email so it appears in admin Messages tab
          await storage.createEmailLog({
            orderId: order.id,
            recipientEmail: contactEmail,
            recipientName: contactName || null,
            emailType: "quote",
            subject: emailSubject,
            body: emailText,
            status: "sent",
            sentAt: new Date(),
            sentBy: user?.id || null,
          });
        } catch (emailError: any) {
          console.error("Quote email error:", emailError);
          await storage.createEmailLog({
            orderId: order.id,
            recipientEmail: contactEmail,
            recipientName: contactName || null,
            emailType: "quote",
            subject: emailSubject || `Quote - ${orderNumber}`,
            body: emailText || '',
            status: "failed",
            sentBy: user?.id || null,
            errorMessage: emailError.message,
          }).catch(err => console.error("Email log error:", err));
        }
      }
      
      res.json({ success: true, order });
    } catch (error: any) {
      console.error("Create quote error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to create quote" });
    }
  });

  // Admin: Update artwork position in quote
  app.patch("/api/admin/quotes/:id/artwork", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Quote not found" });
      }
      
      const { itemId, imprintId, artworkX, artworkY, artworkWidth, artworkHeight, artworkRotation } = req.body;
      
      // Parse existing quote data from notes
      let quoteData: any = {};
      try {
        quoteData = order.notes ? JSON.parse(order.notes) : {};
      } catch {
        quoteData = {};
      }
      
      // Find and update the specific imprint
      if (quoteData.items && Array.isArray(quoteData.items)) {
        const item = quoteData.items.find((i: any) => i.id === itemId);
        if (item && item.imprints && Array.isArray(item.imprints)) {
          const imprint = item.imprints.find((imp: any) => imp.id === imprintId);
          if (imprint) {
            imprint.artworkX = artworkX;
            imprint.artworkY = artworkY;
            imprint.artworkWidth = artworkWidth;
            imprint.artworkHeight = artworkHeight;
            imprint.artworkRotation = artworkRotation;
          }
        }
      }
      
      // Update the order with new notes
      await storage.updateWholesaleOrder(order.id, {
        notes: JSON.stringify(quoteData),
      });
      
      res.json({ success: true, message: "Artwork position updated" });
    } catch (error: any) {
      console.error("Update artwork error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to update artwork" });
    }
  });

  // Admin: Update quote (edit items, sizes, colors, products)
  app.patch("/api/admin/quotes/:id", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Quote not found" });
      }
      
      const { 
        contactName, contactEmail, contactPhone, organization,
        nickname, customerNotes, productionNotes,
        items, fees, mockups,
        totalQuantity, itemTotal, feesTotal, salesTax, totalPrice,
        customerDiscountPercent, customerDiscountAmount,
        manualDiscountEnabled, manualDiscountType, manualDiscountValue, manualDiscountAmount, manualDiscountNote,
        sendEmail, isRush, rushOrder, taxExempt, shippingCost, shippingMethod,
        garmentTotal, imprintTotal, sizeUpchargeTotal,
        overheadAmount, overheadBaked, rushFeeAmount,
        creditCardFeeEnabled, creditCardFeeRate, creditCardFeeAmount,
        customerDueDate, productionDueDate
      } = req.body;
      
      // Parse existing quote data from notes
      let existingQuoteData: any = {};
      try {
        existingQuoteData = order.notes ? JSON.parse(order.notes) : {};
      } catch {
        existingQuoteData = {};
      }
      
      // Build updated quote data
      const quoteData = {
        type: "admin_quote",
        nickname: nickname ?? existingQuoteData.nickname ?? null,
        customerNotes: customerNotes ?? existingQuoteData.customerNotes ?? null,
        productionNotes: productionNotes ?? existingQuoteData.productionNotes ?? null,
        items: items ?? existingQuoteData.items ?? [],
        fees: fees ?? existingQuoteData.fees ?? [],
        mockups: mockups ?? existingQuoteData.mockups ?? [],
        totalQuantity: totalQuantity ?? existingQuoteData.totalQuantity ?? 0,
        itemTotal: itemTotal ?? existingQuoteData.itemTotal ?? 0,
        garmentTotal: garmentTotal ?? existingQuoteData.garmentTotal ?? 0,
        imprintTotal: imprintTotal ?? existingQuoteData.imprintTotal ?? 0,
        sizeUpchargeTotal: sizeUpchargeTotal ?? existingQuoteData.sizeUpchargeTotal ?? 0,
        overheadAmount: overheadAmount ?? existingQuoteData.overheadAmount ?? 0,
        overheadBaked: overheadBaked ?? existingQuoteData.overheadBaked ?? false,
        rushOrder: rushOrder ?? isRush ?? existingQuoteData.rushOrder ?? false,
        rushFeeAmount: rushFeeAmount ?? existingQuoteData.rushFeeAmount ?? 0,
        feesTotal: feesTotal ?? existingQuoteData.feesTotal ?? 0,
        salesTax: salesTax ?? existingQuoteData.salesTax ?? 0,
        salesTaxRate: existingQuoteData.salesTaxRate ?? 0.0725,
        taxExempt: taxExempt ?? existingQuoteData.taxExempt ?? false,
        shippingCost: shippingCost ?? existingQuoteData.shippingCost ?? 0,
        shippingMethod: shippingMethod ?? existingQuoteData.shippingMethod ?? "",
        creditCardFeeEnabled: creditCardFeeEnabled ?? existingQuoteData.creditCardFeeEnabled ?? true,
        creditCardFeeRate: creditCardFeeRate ?? existingQuoteData.creditCardFeeRate ?? 3,
        creditCardFeeAmount: creditCardFeeAmount ?? existingQuoteData.creditCardFeeAmount ?? 0,
        customerDiscountPercent: customerDiscountPercent ?? existingQuoteData.customerDiscountPercent ?? 0,
        customerDiscountAmount: customerDiscountAmount ?? existingQuoteData.customerDiscountAmount ?? 0,
        manualDiscountEnabled: manualDiscountEnabled ?? existingQuoteData.manualDiscountEnabled ?? false,
        manualDiscountType: manualDiscountType ?? existingQuoteData.manualDiscountType ?? "percentage",
        manualDiscountValue: manualDiscountValue ?? existingQuoteData.manualDiscountValue ?? 0,
        manualDiscountAmount: manualDiscountAmount ?? existingQuoteData.manualDiscountAmount ?? 0,
        manualDiscountNote: manualDiscountNote ?? existingQuoteData.manualDiscountNote ?? "",
      };
      
      // Build print locations summary from items
      const updatedItems = quoteData.items;
      const printLocations = updatedItems.flatMap((item: any) => 
        (item.imprints || []).map((imp: any) => ({
          location: imp.location,
          colorCount: imp.colors || 1,
        }))
      );
      
      // Calculate max print colors across any single location
      const totalPrintColors = printLocations.length > 0 
        ? Math.max(...printLocations.map((loc: any) => loc.colorCount || 1))
        : 1;
      
      // Get first item details for garment fields
      const firstItem = updatedItems[0] || {};
      const garmentStyle = firstItem.productName || firstItem.description || order.garmentStyle;
      const garmentColor = firstItem.color || order.garmentColor;
      // Preserve existing garmentCost if unitCost not available
      let garmentUnitCost = parseFloat(order.garmentCost) || 0;
      if (updatedItems.length > 0) {
        if (firstItem.unitCost) {
          garmentUnitCost = firstItem.unitCost;
        } else if (firstItem.unitPrice) {
          garmentUnitCost = parseFloat((firstItem.unitPrice / 1.35).toFixed(2));
        }
      }
      
      // Build update object
      const updateData: any = {
        notes: JSON.stringify(quoteData),
        garmentStyle,
        garmentColor,
        garmentCost: String(garmentUnitCost),
        quantity: quoteData.totalQuantity || order.quantity,
        sizeBreakdown: firstItem.sizeQuantities || order.sizeBreakdown,
        printLocations: printLocations.length > 0 ? printLocations : order.printLocations,
        totalPrintColors,
        subtotal: (quoteData.itemTotal || 0).toFixed(2),
        totalPrice: (totalPrice ?? order.totalPrice).toString(),
        pricePerItem: quoteData.totalQuantity > 0 ? ((totalPrice ?? parseFloat(order.totalPrice)) / quoteData.totalQuantity).toFixed(2) : order.pricePerItem,
        isRushOrder: rushOrder ?? isRush ?? order.isRushOrder,
      };
      
      // Update contact info if provided
      if (contactName !== undefined) updateData.contactName = contactName;
      if (contactEmail !== undefined) updateData.contactEmail = contactEmail;
      if (contactPhone !== undefined) updateData.contactPhone = contactPhone;
      if (organization !== undefined) updateData.organizationName = organization;
      if (nickname !== undefined) updateData.nickname = nickname || null;
      if (customerDueDate !== undefined) updateData.estimatedDelivery = customerDueDate ? new Date(customerDueDate) : null;
      if (productionDueDate !== undefined) updateData.scheduledProductionDate = productionDueDate ? new Date(productionDueDate) : null;
      
      // Update the quote
      const updatedOrder = await storage.updateWholesaleOrder(order.id, updateData);
      
      // Add status history entry
      await storage.addOrderStatusHistoryEntry(order.id, order.status, "Quote updated by admin");
      
      // Upsert customer record for future autocomplete (no order increment on edit)
      const finalEmail = contactEmail || order.contactEmail;
      if (finalEmail) {
        storage.upsertCustomer({
          email: finalEmail,
          name: contactName || order.contactName || null,
          phone: contactPhone || order.contactPhone || null,
          company: organization || order.organizationName || null,
          incrementOrders: false,
        }).catch(err => console.error("Customer upsert error:", err));
      }
      
      // Send email to customer if requested
      if (sendEmail && finalEmail) {
        const finalName = contactName || order.contactName || 'Customer';
        const orderNum = updatedOrder?.orderNumber || order.orderNumber;
        const rawTotal = totalPrice ?? (order.totalPrice ? parseFloat(order.totalPrice) : 0);
        const finalTotal = isFinite(rawTotal) ? rawTotal : 0;
        const allMockups = mockups ?? existingQuoteData.mockups ?? [];
        const hasMockups = allMockups.length > 0 && allMockups.some((m: any) => m.imageUrl);
        const user = req.user as any;
        
        let emailSubject = '';
        let emailHtml = '';
        let emailText = '';
        
        try {
          const siteUrl = process.env.REPLIT_DOMAINS?.split(',')[0] ? 'https://' + process.env.REPLIT_DOMAINS.split(',')[0] : 'http://localhost:5000';
          const trackingUrl = `${siteUrl}/track-order?order=${orderNum}`;
          
          if (hasMockups) {
            const { sendHtmlEmail } = await import("./emailService");
            const mockupsHtml = allMockups.filter((m: any) => m.imageUrl).map((m: any) => `
              <div style="margin-bottom: 16px; text-align: center;">
                <img src="${m.imageUrl.startsWith('/') ? siteUrl + m.imageUrl : m.imageUrl}" alt="${m.name || 'Mockup'}" style="max-width: 100%; max-height: 400px; border-radius: 8px; border: 1px solid #e5e7eb;" />
                ${m.name ? `<p style="color: #666; font-size: 14px; margin-top: 8px;">${m.name}</p>` : ''}
              </div>
            `).join('');
            emailSubject = `Updated Quote - ${orderNum} - Neighborhood Print Shop`;
            emailHtml = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Your Updated Quote from Neighborhood Print Shop</h2>
                <p>Hello ${finalName},</p>
                <p>Your quote has been updated! Here are your mockups:</p>
                ${mockupsHtml}
                <p>Reference Number: <strong>${orderNum}</strong></p>
                ${finalTotal ? `<p>Estimated Total: <strong>$${Number(finalTotal).toFixed(2)}</strong></p>` : ''}
                <div style="margin: 30px 0; text-align: center;">
                  <a href="${trackingUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View Quote Details</a>
                </div>
                <p style="color: #666; font-size: 14px;">Reply to this email or contact us at support@neighborhoodclt.com with any questions.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                <p style="color: #999; font-size: 12px;">All proceeds support Home Front ministries' Gospel education and training programs.</p>
                <p style="color: #999; font-size: 12px;">Neighborhood Print Shop</p>
              </div>
            `;
            emailText = `Your quote ${orderNum} has been updated. View at: ${trackingUrl}`;
            await sendHtmlEmail(finalEmail, emailSubject, emailHtml, emailText);
          } else {
            const { sendQuoteConfirmation } = await import("./emailService");
            emailSubject = `Quote Updated - ${orderNum} - Neighborhood Print Shop`;
            emailText = `Your quote ${orderNum} has been updated.`;
            await sendQuoteConfirmation(finalEmail, orderNum, finalName, finalTotal || 0);
          }
          
          // Log the email in email_log so it appears in admin Messages tab
          await storage.createEmailLog({
            orderId: order.id,
            recipientEmail: finalEmail,
            recipientName: finalName,
            emailType: "quote",
            subject: emailSubject,
            body: emailText || emailHtml,
            status: "sent",
            sentAt: new Date(),
            sentBy: user?.id || null,
          });
        } catch (emailError: any) {
          console.error("Quote update email error:", emailError);
          // Log the failed email attempt
          await storage.createEmailLog({
            orderId: order.id,
            recipientEmail: finalEmail,
            recipientName: finalName || null,
            emailType: "quote",
            subject: emailSubject || `Quote Updated - ${orderNum}`,
            body: emailText || '',
            status: "failed",
            sentBy: user?.id || null,
            errorMessage: emailError.message,
          }).catch(err => console.error("Email log error:", err));
        }
      }
      
      res.json({ success: true, order: updatedOrder });
    } catch (error: any) {
      console.error("Update quote error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to update quote" });
    }
  });

  // Admin: Delete order/quote
  app.delete("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      await storage.deleteWholesaleOrder(req.params.id);
      res.json({ success: true, message: "Order deleted successfully" });
    } catch (error) {
      console.error("Delete order error:", error);
      res.status(500).json({ success: false, error: "Failed to delete order" });
    }
  });

  // Admin: Refund order via Stripe
  app.post("/api/admin/orders/:id/refund", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      
      // Check if order has a Stripe payment intent
      if (!order.stripePaymentIntentId) {
        // No Stripe payment - just mark as cancelled/refunded
        await storage.updateWholesaleOrder(req.params.id, { status: "cancelled" });
        await storage.addOrderStatusHistoryEntry(order.id, "cancelled", "Refund processed (no payment record)");
        return res.json({ success: true, message: "Order marked as cancelled (no payment to refund)" });
      }
      
      // Process Stripe refund
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", { apiVersion: "2025-04-30.basil" });
      
      const refund = await stripe.refunds.create({
        payment_intent: order.stripePaymentIntentId,
      });
      
      // Update order status
      await storage.updateWholesaleOrder(req.params.id, { status: "cancelled" });
      await storage.addOrderStatusHistoryEntry(order.id, "cancelled", `Refund processed: ${refund.id}`);
      
      // Send refund notification email
      const { sendStatusUpdate } = await import("./emailService");
      sendStatusUpdate(order.contactEmail, order.orderNumber, "refunded", order.contactName)
        .catch(err => console.error("Refund email error:", err));
      
      res.json({ success: true, message: `Refund of $${(refund.amount / 100).toFixed(2)} processed successfully`, refundId: refund.id });
    } catch (error: any) {
      console.error("Refund error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to process refund" });
    }
  });

  // Admin: Get order design files
  app.get("/api/admin/orders/:id/files", requireAdmin, async (req, res) => {
    try {
      const files = await storage.getOrderDesignFiles(req.params.id);
      // Convert objectPath to usable URL for frontend
      const filesWithUrls = files.map(file => ({
        ...file,
        // objectPath is stored as /<bucket>/<path>, serve via /objects endpoint
        url: file.objectPath ? `/objects${file.objectPath.startsWith('/') ? '' : '/'}${file.objectPath}` : null,
      }));
      res.json({ success: true, files: filesWithUrls });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch files" });
    }
  });

  // Admin: Calendar events
  app.get("/api/admin/calendar", requireAdmin, async (req, res) => {
    try {
      const { start, end } = req.query;
      const startDate = start ? new Date(start as string) : undefined;
      const endDate = end ? new Date(end as string) : undefined;
      const events = await storage.getCalendarEvents(startDate, endDate);
      res.json({ success: true, events });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch calendar events" });
    }
  });

  app.post("/api/admin/calendar", requireAdmin, async (req, res) => {
    try {
      const data = insertCalendarEventSchema.parse(req.body);
      const user = req.user as any;
      const event = await storage.createCalendarEvent({ ...data, createdBy: user?.id });
      res.json({ success: true, event });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create calendar event" });
      }
    }
  });

  app.patch("/api/admin/calendar/:id", requireAdmin, async (req, res) => {
    try {
      const event = await storage.updateCalendarEvent(req.params.id, req.body);
      if (!event) {
        return res.status(404).json({ success: false, error: "Event not found" });
      }
      res.json({ success: true, event });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update calendar event" });
    }
  });

  app.delete("/api/admin/calendar/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteCalendarEvent(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete calendar event" });
    }
  });

  // Admin: Upload file (for proofs, mockups, etc.)
  app.post("/api/admin/upload", requireAdmin, artworkUpload.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }

      const { ObjectStorageService, objectStorageClient } = await import("./replit_integrations/object_storage/objectStorage");
      const objectStorageService = new ObjectStorageService();
      
      const privateObjectDir = objectStorageService.getPrivateObjectDir();
      const objectId = randomUUID();
      const extension = req.file.originalname.split('.').pop() || '';
      const fileName = extension ? `${objectId}.${extension}` : objectId;
      
      // Organize by type if provided
      const uploadType = req.body.type || 'uploads';
      const fullPath = `${privateObjectDir}/${uploadType}/${fileName}`;

      // Parse bucket and object name from path
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);

      // Upload buffer to object storage
      await file.save(req.file.buffer, {
        contentType: req.file.mimetype,
        metadata: {
          originalName: req.file.originalname,
          uploadedBy: (req.user as any)?.id || 'admin',
          orderId: req.body.orderId || '',
        },
      });

      // Return the URL path that can be used to serve the file
      const url = `/objects/${uploadType}/${fileName}`;
      const objectPath = `/${bucketName}/${objectName}`;

      // Save a record in order_design_files if orderId is provided
      const orderId = req.body.orderId;
      if (orderId) {
        try {
          await storage.createOrderDesignFile({
            orderId,
            fileName: req.file.originalname,
            objectPath: url,
            notes: req.body.notes || null,
          });
        } catch (err) {
          console.error("Failed to save design file record:", err);
        }
      }

      res.json({ 
        success: true, 
        url,
        objectPath,
        originalName: req.file.originalname,
        size: req.file.size,
        contentType: req.file.mimetype,
      });
    } catch (error) {
      console.error("Admin upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload file" });
    }
  });

  // Admin: Email logs
  app.get("/api/admin/emails", requireAdmin, async (req, res) => {
    try {
      const { orderId } = req.query;
      const logs = await storage.getEmailLogs(orderId as string | undefined);
      res.json({ success: true, emails: logs });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch email logs" });
    }
  });

  // Admin: Send email (logs it for now, can integrate with SendGrid/Resend later)
  app.post("/api/admin/emails/send", requireAdmin, async (req, res) => {
    try {
      const { orderId, recipientEmail, recipientName, emailType, subject, body } = req.body;
      const user = req.user as any;
      
      const log = await storage.createEmailLog({
        orderId,
        recipientEmail,
        recipientName,
        emailType,
        subject,
        body,
        status: "pending",
        sentBy: user?.id,
      });

      // Save/update customer contact
      if (recipientEmail) {
        await storage.upsertCustomer({
          email: recipientEmail,
          name: recipientName,
        });
      }

      // Send via Resend
      try {
        const { sendCustomEmail } = await import("./emailService");
        await sendCustomEmail(recipientEmail, subject, body);
        await storage.updateEmailLogStatus(log.id, "sent");
        
        // Log activity if linked to order
        if (orderId) {
          const order = await storage.getWholesaleOrder(orderId);
          await storage.addOrderActivity({
            orderId,
            status: order?.status || 'quote',
            note: `Email sent: "${subject}"`,
            activityType: 'email_sent',
            actorName: user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Admin',
            actorEmail: user?.email,
            emailId: log.id,
            metadata: JSON.stringify({ subject, recipientEmail, recipientName }),
          });
        }
      } catch (emailError: any) {
        await storage.updateEmailLogStatus(log.id, "failed", emailError.message);
        throw emailError;
      }

      res.json({ success: true, email: log, message: "Email sent successfully" });
    } catch (error) {
      console.error("Email send error:", error);
      res.status(500).json({ success: false, error: "Failed to send email" });
    }
  });

  // Admin: Customer contacts for autocomplete
  app.get("/api/admin/customers", requireAdmin, async (req, res) => {
    try {
      const { search } = req.query;
      if (search && typeof search === "string" && search.length > 0) {
        const customers = await storage.searchCustomers(search);
        res.json({ success: true, customers });
      } else {
        const customers = await storage.getCustomers();
        res.json({ success: true, customers });
      }
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customers" });
    }
  });

  app.post("/api/admin/customers", requireAdmin, async (req, res) => {
    try {
      const { email, name, phone, company, notes } = req.body;
      if (!email) {
        return res.status(400).json({ success: false, error: "Email is required" });
      }
      const existing = await storage.getCustomerByEmail(email);
      if (existing) {
        return res.status(409).json({ success: false, error: "A customer with this email already exists" });
      }
      const customer = await storage.createCustomer({ email, name, phone, company, notes });
      res.json({ success: true, customer });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to create customer" });
    }
  });

  app.get("/api/admin/customers/:id", requireAdmin, async (req, res) => {
    try {
      const customer = await storage.getCustomerById(req.params.id);
      if (!customer) {
        return res.status(404).json({ success: false, error: "Customer not found" });
      }
      res.json({ success: true, customer });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customer" });
    }
  });

  app.patch("/api/admin/customers/:id", requireAdmin, async (req, res) => {
    try {
      const { email, name, phone, company, notes } = req.body;
      if (email) {
        const existing = await storage.getCustomerByEmail(email);
        if (existing && existing.id !== req.params.id) {
          return res.status(409).json({ success: false, error: "A customer with this email already exists" });
        }
      }
      const customer = await storage.updateCustomer(req.params.id, { email, name, phone, company, notes });
      if (!customer) {
        return res.status(404).json({ success: false, error: "Customer not found" });
      }
      res.json({ success: true, customer });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update customer" });
    }
  });

  app.delete("/api/admin/customers/:id", requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteCustomer(req.params.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: "Customer not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete customer" });
    }
  });

  app.get("/api/admin/customers/:id/orders", requireAdmin, async (req, res) => {
    try {
      const customer = await storage.getCustomerById(req.params.id);
      if (!customer) {
        return res.status(404).json({ success: false, error: "Customer not found" });
      }
      const orders = await storage.getWholesaleOrdersByEmail(customer.email);
      res.json({ success: true, orders });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customer orders" });
    }
  });

  // Admin: Email templates
  app.get("/api/admin/email-templates", requireAdmin, async (req, res) => {
    try {
      const templates = await storage.getEmailTemplates();
      res.json({ success: true, templates });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch templates" });
    }
  });

  app.post("/api/admin/email-templates", requireAdmin, async (req, res) => {
    try {
      const template = await storage.createEmailTemplate(req.body);
      res.json({ success: true, template });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to create template" });
    }
  });

  app.patch("/api/admin/email-templates/:id", requireAdmin, async (req, res) => {
    try {
      const template = await storage.updateEmailTemplate(req.params.id, req.body);
      res.json({ success: true, template });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update template" });
    }
  });

  app.delete("/api/admin/email-templates/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteEmailTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete template" });
    }
  });

  app.post("/api/admin/email-templates/seed", requireAdmin, async (req, res) => {
    try {
      const existing = await storage.getEmailTemplates();
      if (existing.length > 0) {
        return res.json({ success: true, message: "Templates already exist", templates: existing });
      }
      
      const defaultTemplates = [
        {
          name: "Quote Ready",
          type: "quote_ready",
          subject: "Your Quote is Ready - Neighborhood Print Shop",
          body: `Hi {{name}},

Thank you for your interest in Neighborhood Print Shop! Your quote is ready for review.

Order Details:
- Style: {{garmentStyle}}
- Color: {{garmentColor}}
- Quantity: {{quantity}}
- Estimated Total: {{totalPrice}}

To proceed with your order, please review and approve the quote at your convenience.

If you have any questions, feel free to reply to this email or call us.

Best regards,
Neighborhood Print Shop Team
support@neighborhoodclt.com`,
        },
        {
          name: "Proof Ready for Review",
          type: "proof_ready",
          subject: "Your Proof is Ready - Neighborhood Print Shop",
          body: `Hi {{name}},

Great news! Your proof is ready for review.

Please take a moment to review the artwork proof carefully. Once you approve, we'll move your order into production.

To approve your proof, simply reply to this email with "APPROVED" or contact us if you need any changes.

We look forward to hearing from you!

Best regards,
Neighborhood Print Shop Team`,
        },
        {
          name: "Order Shipped",
          type: "shipping_notice",
          subject: "Your Order Has Shipped! - Neighborhood Print Shop",
          body: `Hi {{name}},

Exciting news! Your order #{{orderNumber}} has been shipped.

Tracking Information:
- Carrier: {{carrier}}
- Tracking Number: {{trackingNumber}}

You can track your package using the tracking number above.

Thank you for choosing Neighborhood Print Shop!

Best regards,
Neighborhood Print Shop Team`,
        },
        {
          name: "Payment Reminder",
          type: "payment_reminder",
          subject: "Payment Reminder - Neighborhood Print Shop",
          body: `Hi {{name}},

This is a friendly reminder that your order #{{orderNumber}} is awaiting payment.

Order Total: {{totalPrice}}

To proceed with your order, please complete the payment at your earliest convenience.

If you have any questions about your order or need assistance with payment, please don't hesitate to reach out.

Best regards,
Neighborhood Print Shop Team`,
        },
        {
          name: "Thank You / Follow-up",
          type: "follow_up",
          subject: "Thank You for Your Order! - Neighborhood Print Shop",
          body: `Hi {{name}},

Thank you for your recent order with Neighborhood Print Shop!

We hope you're enjoying your custom apparel. If you have a moment, we'd love to hear your feedback.

If you have any questions or need anything else, please don't hesitate to reach out.

Thank you for supporting our mission!

Best regards,
Neighborhood Print Shop Team`,
        },
      ];

      const created = [];
      for (const t of defaultTemplates) {
        const template = await storage.createEmailTemplate(t);
        created.push(template);
      }

      res.json({ success: true, templates: created });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to seed templates" });
    }
  });

  // Admin: Analytics
  app.get("/api/admin/analytics/stats", requireAdmin, async (req, res) => {
    try {
      const stats = await storage.getOrderStats();
      res.json({ success: true, stats });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch analytics" });
    }
  });

  app.get("/api/admin/analytics/orders-by-month", requireAdmin, async (req, res) => {
    try {
      const data = await storage.getOrdersByMonth();
      res.json({ success: true, data });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch monthly data" });
    }
  });

  // ============ PRICING CONFIG ROUTES ============
  app.get("/api/admin/pricing", requireAdmin, async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      const configs = await storage.getPricingConfigs(category);
      res.json({ success: true, configs });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch pricing configs" });
    }
  });

  app.get("/api/admin/pricing/:key", requireAdmin, async (req, res) => {
    try {
      const config = await storage.getPricingConfig(req.params.key);
      if (!config) {
        return res.status(404).json({ success: false, error: "Config not found" });
      }
      res.json({ success: true, config });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch pricing config" });
    }
  });

  app.post("/api/admin/pricing", requireAdmin, async (req, res) => {
    try {
      const { key, value, label, description, category } = req.body;
      const user = req.user as any;
      const userId = user?.claims?.sub || user?.id;
      
      const config = await storage.upsertPricingConfig({
        key,
        value,
        label,
        description,
        category: category || "general",
        updatedBy: userId,
      });
      res.json({ success: true, config });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to save pricing config" });
    }
  });

  app.delete("/api/admin/pricing/:key", requireAdmin, async (req, res) => {
    try {
      await storage.deletePricingConfig(req.params.key);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete pricing config" });
    }
  });

  app.post("/api/admin/pricing/seed-defaults", requireAdmin, async (req, res) => {
    try {
      const user = req.user as any;
      const userId = user?.claims?.sub || user?.id;
      
      const defaults = [
        { key: "decoration_markup", value: 2.0, label: "Decoration Markup", description: "Multiplier applied to facility decoration costs (2.0 = 100% markup)", category: "markups" },
        { key: "garment_markup", value: 1.35, label: "Garment Markup", description: "Multiplier applied to wholesale garment cost", category: "markups" },
        { key: "overhead_percentage", value: 0.09, label: "Shop Overhead", description: "Percentage added for shop overhead (0.09 = 9%)", category: "fees" },
        { key: "handling_fee_per_piece", value: 1.00, label: "Handling Fee", description: "Per-piece fee for folding, QC, and packing", category: "fees" },
        { key: "rush_order_premium", value: 0.25, label: "Rush Order Premium", description: "Percentage premium for rush orders (0.25 = 25%)", category: "fees" },
        { key: "art_fee_per_hour", value: 30.00, label: "Art Fee (Hourly)", description: "Hourly rate for artwork creation", category: "art_fees" },
        { key: "embroidery_digitizing", value: 35.00, label: "Embroidery Digitizing", description: "Standard digitizing fee for embroidery", category: "art_fees" },
        { key: "embroidery_digitizing_large", value: 50.00, label: "Embroidery Digitizing (Large)", description: "Large/complex design digitizing fee", category: "art_fees" },
        { key: "editing_fee", value: 15.00, label: "Artwork Editing Fee", description: "Fee for minor artwork edits", category: "art_fees" },
        { key: "dtf_cutting_labor", value: 0.35, label: "DTF Cutting Labor", description: "Per-artwork cutting labor for DTF transfers", category: "dtf" },
        { key: "quantity_break_25", value: 0.05, label: "Quantity Discount (25+)", description: "Discount percentage for 25+ pieces", category: "quantity_breaks" },
        { key: "quantity_break_50", value: 0.10, label: "Quantity Discount (50+)", description: "Discount percentage for 50+ pieces", category: "quantity_breaks" },
        { key: "quantity_break_100", value: 0.15, label: "Quantity Discount (100+)", description: "Discount percentage for 100+ pieces", category: "quantity_breaks" },
        { key: "quantity_break_250", value: 0.20, label: "Quantity Discount (250+)", description: "Discount percentage for 250+ pieces", category: "quantity_breaks" },
        { key: "nc_sales_tax_rate", value: 0.0725, label: "NC Sales Tax Rate", description: "North Carolina sales tax rate (0.0725 = 7.25%)", category: "taxes" },
        { key: "apply_tax_to_wholesale", value: 1, label: "Apply Tax to Wholesale", description: "Apply sales tax to wholesale orders (1 = yes, 0 = no)", category: "taxes" },
        { key: "apply_tax_to_retail", value: 1, label: "Apply Tax to Retail", description: "Apply sales tax to retail orders (1 = yes, 0 = no)", category: "taxes" },
        { key: "custom_pricing_enabled", value: 0, label: "Custom Customer Pricing", description: "Enable custom pricing for specific customers (coming soon)", category: "customer_pricing" },
      ];
      
      for (const config of defaults) {
        await storage.upsertPricingConfig({
          key: config.key,
          value: config.value,
          label: config.label,
          description: config.description,
          category: config.category,
          updatedBy: userId,
        });
      }
      
      res.json({ success: true, message: "Default pricing configs seeded" });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to seed pricing configs" });
    }
  });

  // ============ CUSTOMER PRICING ROUTES ============

  // Get all customer pricing (admin)
  app.get("/api/admin/customer-pricing", requireAdmin, async (req, res) => {
    try {
      const pricingList = await storage.getCustomerPricingList();
      res.json({ success: true, pricingList });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customer pricing" });
    }
  });

  // Get customer pricing by ID (admin)
  app.get("/api/admin/customer-pricing/:id", requireAdmin, async (req, res) => {
    try {
      const pricing = await storage.getCustomerPricingById(req.params.id);
      if (!pricing) {
        return res.status(404).json({ success: false, error: "Customer pricing not found" });
      }
      res.json({ success: true, pricing });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customer pricing" });
    }
  });

  // Create customer pricing (admin)
  app.post("/api/admin/customer-pricing", requireAdmin, async (req, res) => {
    try {
      const { userId, discountPercentage, garmentMarkupOverride, decorationMarkupOverride, notes, isActive } = req.body;
      
      if (!userId) {
        return res.status(400).json({ success: false, error: "User ID is required" });
      }

      // Check if pricing already exists for this user
      const existing = await storage.getCustomerPricing(userId);
      if (existing) {
        return res.status(400).json({ success: false, error: "Customer pricing already exists for this user" });
      }

      const pricing = await storage.createCustomerPricing({
        userId,
        discountPercentage: discountPercentage ?? 0,
        garmentMarkupOverride: garmentMarkupOverride ?? null,
        decorationMarkupOverride: decorationMarkupOverride ?? null,
        notes: notes ?? null,
        isActive: isActive ?? true,
        updatedBy: (req.user as any)?.id || null,
      });

      res.json({ success: true, pricing });
    } catch (error) {
      console.error("Error creating customer pricing:", error);
      res.status(500).json({ success: false, error: "Failed to create customer pricing" });
    }
  });

  // Update customer pricing (admin)
  app.patch("/api/admin/customer-pricing/:id", requireAdmin, async (req, res) => {
    try {
      const { discountPercentage, garmentMarkupOverride, decorationMarkupOverride, notes, isActive } = req.body;
      
      const pricing = await storage.updateCustomerPricing(req.params.id, {
        discountPercentage,
        garmentMarkupOverride,
        decorationMarkupOverride,
        notes,
        isActive,
        updatedBy: (req.user as any)?.id || null,
      });

      if (!pricing) {
        return res.status(404).json({ success: false, error: "Customer pricing not found" });
      }

      res.json({ success: true, pricing });
    } catch (error) {
      console.error("Error updating customer pricing:", error);
      res.status(500).json({ success: false, error: "Failed to update customer pricing" });
    }
  });

  // Delete customer pricing (admin)
  app.delete("/api/admin/customer-pricing/:id", requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteCustomerPricing(req.params.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: "Customer pricing not found" });
      }
      res.json({ success: true, message: "Customer pricing deleted" });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete customer pricing" });
    }
  });

  // Get customer pricing for logged-in user (public)
  app.get("/api/my-pricing", async (req, res) => {
    try {
      if (!req.user) {
        return res.json({ success: true, pricing: null });
      }
      const pricing = await storage.getCustomerPricing((req.user as any).id);
      res.json({ success: true, pricing: pricing?.isActive ? pricing : null });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch pricing" });
    }
  });

  // Get customer pricing by email (admin) - for quote creation
  app.get("/api/admin/customer-pricing-by-email", requireAdmin, async (req, res) => {
    try {
      const email = req.query.email as string;
      if (!email) {
        return res.json({ success: true, pricing: null });
      }
      // Customer pricing is stored by userId which is the email
      const pricing = await storage.getCustomerPricing(email);
      res.json({ success: true, pricing: pricing?.isActive ? pricing : null });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch customer pricing" });
    }
  });

  // ============ COUPON ROUTES ============

  // Get all coupons (admin)
  app.get("/api/admin/coupons", requireAdmin, async (req, res) => {
    try {
      const coupons = await storage.getCoupons();
      res.json({ success: true, coupons });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch coupons" });
    }
  });

  // Get single coupon (admin)
  app.get("/api/admin/coupons/:id", requireAdmin, async (req, res) => {
    try {
      const coupon = await storage.getCoupon(req.params.id);
      if (!coupon) {
        return res.status(404).json({ success: false, error: "Coupon not found" });
      }
      res.json({ success: true, coupon });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch coupon" });
    }
  });

  // Create coupon (admin)
  app.post("/api/admin/coupons", requireAdmin, async (req, res) => {
    try {
      const { code, description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, isActive, startsAt, expiresAt } = req.body;
      
      if (!code || !discountType || discountValue === undefined) {
        return res.status(400).json({ success: false, error: "Code, discount type, and discount value are required" });
      }
      
      if (!['percentage', 'fixed'].includes(discountType)) {
        return res.status(400).json({ success: false, error: "Discount type must be 'percentage' or 'fixed'" });
      }
      
      // Check if code already exists
      const existing = await storage.getCouponByCode(code);
      if (existing) {
        return res.status(400).json({ success: false, error: "Coupon code already exists" });
      }
      
      const coupon = await storage.createCoupon({
        code,
        description,
        discountType,
        discountValue: String(discountValue),
        minOrderAmount: minOrderAmount ? String(minOrderAmount) : null,
        maxDiscountAmount: maxDiscountAmount ? String(maxDiscountAmount) : null,
        usageLimit: usageLimit || null,
        isActive: isActive !== false,
        startsAt: startsAt ? new Date(startsAt) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });
      
      res.json({ success: true, coupon });
    } catch (error) {
      console.error("Failed to create coupon:", error);
      res.status(500).json({ success: false, error: "Failed to create coupon" });
    }
  });

  // Update coupon (admin)
  app.patch("/api/admin/coupons/:id", requireAdmin, async (req, res) => {
    try {
      const { code, description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, isActive, startsAt, expiresAt } = req.body;
      
      const updates: any = {};
      if (code !== undefined) updates.code = code;
      if (description !== undefined) updates.description = description;
      if (discountType !== undefined) updates.discountType = discountType;
      if (discountValue !== undefined) updates.discountValue = String(discountValue);
      if (minOrderAmount !== undefined) updates.minOrderAmount = minOrderAmount ? String(minOrderAmount) : null;
      if (maxDiscountAmount !== undefined) updates.maxDiscountAmount = maxDiscountAmount ? String(maxDiscountAmount) : null;
      if (usageLimit !== undefined) updates.usageLimit = usageLimit;
      if (isActive !== undefined) updates.isActive = isActive;
      if (startsAt !== undefined) updates.startsAt = startsAt ? new Date(startsAt) : null;
      if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;
      
      const coupon = await storage.updateCoupon(req.params.id, updates);
      if (!coupon) {
        return res.status(404).json({ success: false, error: "Coupon not found" });
      }
      
      res.json({ success: true, coupon });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update coupon" });
    }
  });

  // Delete coupon (admin)
  app.delete("/api/admin/coupons/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteCoupon(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete coupon" });
    }
  });

  // Validate coupon (public - for checkout)
  app.post("/api/coupons/validate", async (req, res) => {
    try {
      const { code, orderTotal } = req.body;
      
      if (!code) {
        return res.status(400).json({ success: false, error: "Coupon code is required" });
      }
      
      const coupon = await storage.getCouponByCode(code);
      
      if (!coupon) {
        return res.status(404).json({ success: false, error: "Invalid coupon code" });
      }
      
      // Check if coupon is active
      if (!coupon.isActive) {
        return res.status(400).json({ success: false, error: "This coupon is no longer active" });
      }
      
      // Check start date
      if (coupon.startsAt && new Date(coupon.startsAt) > new Date()) {
        return res.status(400).json({ success: false, error: "This coupon is not yet valid" });
      }
      
      // Check expiry date
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        return res.status(400).json({ success: false, error: "This coupon has expired" });
      }
      
      // Check usage limit
      if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
        return res.status(400).json({ success: false, error: "This coupon has reached its usage limit" });
      }
      
      // Check minimum order amount
      if (coupon.minOrderAmount && orderTotal && Number(orderTotal) < Number(coupon.minOrderAmount)) {
        return res.status(400).json({ 
          success: false, 
          error: `Minimum order amount of $${Number(coupon.minOrderAmount).toFixed(2)} required` 
        });
      }
      
      // Calculate discount
      let discount = 0;
      if (coupon.discountType === 'percentage') {
        discount = orderTotal ? Number(orderTotal) * (Number(coupon.discountValue) / 100) : 0;
        // Apply max discount cap if set
        if (coupon.maxDiscountAmount && discount > Number(coupon.maxDiscountAmount)) {
          discount = Number(coupon.maxDiscountAmount);
        }
      } else {
        discount = Number(coupon.discountValue);
      }
      
      res.json({ 
        success: true, 
        coupon: {
          id: coupon.id,
          code: coupon.code,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
        },
        discount: discount.toFixed(2),
      });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to validate coupon" });
    }
  });

  // Apply coupon (increment usage - called after successful payment)
  app.post("/api/coupons/:id/apply", async (req, res) => {
    try {
      const coupon = await storage.incrementCouponUsage(req.params.id);
      if (!coupon) {
        return res.status(404).json({ success: false, error: "Coupon not found" });
      }
      res.json({ success: true, coupon });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to apply coupon" });
    }
  });

  // ============ CATALOG ROUTES ============

  // Get product categories (public) - auto-initializes if empty
  app.get("/api/catalog/categories", async (req, res) => {
    try {
      let categories = await storage.getProductCategories();
      
      // Auto-initialize categories if database is empty (first request in production)
      if (categories.length === 0) {
        const { initializeCategories } = await import('./ssActivewear');
        await initializeCategories();
        categories = await storage.getProductCategories();
      }
      
      res.json({ success: true, categories });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch categories" });
    }
  });

  // Search for product by style number - used by mockup builder to get supplierStyleId
  app.get("/api/catalog/products/by-style/:styleNumber", async (req, res) => {
    try {
      const { styleNumber } = req.params;
      const product = await storage.getSupplierProductByStyleNumber(styleNumber);
      if (product) {
        console.log(`[Catalog] Found product for style ${styleNumber}: supplierStyleId=${product.supplierStyleId}`);
        res.json({ success: true, products: [product] });
      } else {
        console.log(`[Catalog] No product found for style ${styleNumber}`);
        res.json({ success: true, products: [] });
      }
    } catch (error) {
      console.error('Failed to fetch product by style number:', error);
      res.status(500).json({ success: false, error: "Failed to fetch product" });
    }
  });

  // Consolidated product lookup for admin mockup builder
  // Takes a style number (like "1717") and returns full product data with all color variants
  // This handles: catalog lookup -> S&S API fetch -> SanMar fallback in one call
  app.get("/api/admin/mockup-product/:styleNumber", async (req, res) => {
    try {
      const { styleNumber } = req.params;
      const { color } = req.query;
      console.log(`[MockupProduct] Looking up style: ${styleNumber}, color hint: ${color || 'none'}`);
      
      // Step 1: Look up in catalog to get supplierStyleId
      const catalogProduct = await storage.getSupplierProductByStyleNumber(styleNumber);
      const supplierStyleId = catalogProduct?.supplierStyleId;
      
      if (!supplierStyleId) {
        console.log(`[MockupProduct] No catalog product found for ${styleNumber}, trying SanMar directly`);
        // Try SanMar by scraping the product page (same as /api/sanmar/products endpoint)
        try {
          const sanmarUrl = `https://www.sanmar.com/p/${styleNumber}`;
          const { importProductFromUrl } = await import('./urlProductImporter');
          const result = await importProductFromUrl(sanmarUrl);
          
          if (result.success && result.data) {
            const products = (result.data.colors || []).map((c: any) => ({
              styleID: styleNumber,
              styleName: styleNumber,
              colorName: c.name || 'Default',
              colorHex: c.hexCode || '#ccc',
              colorFrontImage: c.imageUrl || result.data?.imageUrl || '',
              colorBackImage: '',
              colorSideImage: '',
              colorDirectSideImage: '',
            }));
            
            if (products.length === 0 && result.data.imageUrl) {
              products.push({
                styleID: styleNumber,
                styleName: styleNumber,
                colorName: color?.toString() || 'Default',
                colorHex: '#ccc',
                colorFrontImage: result.data.imageUrl,
                colorBackImage: '',
                colorSideImage: '',
                colorDirectSideImage: '',
              });
            }
            
            console.log(`[MockupProduct] SanMar returned ${products.length} colors`);
            return res.json({ success: true, products, source: 'sanmar', catalogProduct: null });
          }
        } catch (e: any) {
          console.log(`[MockupProduct] SanMar lookup failed: ${e.message}`);
        }
        
        return res.json({ success: true, products: [], source: 'none', catalogProduct: null });
      }
      
      // Step 2: Fetch from S&S API with the correct supplierStyleId
      console.log(`[MockupProduct] Found supplierStyleId ${supplierStyleId} for style ${styleNumber}`);
      
      const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
      const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
      
      if (!accountNumber || !apiKey) {
        return res.json({ 
          success: true, 
          products: [], 
          source: 'catalog_only',
          catalogProduct,
          error: "S&S credentials not configured"
        });
      }
      
      const auth = Buffer.from(`${accountNumber}:${apiKey}`).toString('base64');
      const ssResponse = await fetch(`https://api.ssactivewear.com/v2/products/?styleID=${supplierStyleId}`, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
        },
      });
      
      if (!ssResponse.ok) {
        console.log(`[MockupProduct] S&S API returned ${ssResponse.status}`);
        // Return catalog product data as fallback
        return res.json({ 
          success: true, 
          products: [], 
          source: 'catalog_only',
          catalogProduct 
        });
      }
      
      const ssData = await ssResponse.json();
      const ssProducts = Array.isArray(ssData) ? ssData : [];
      
      // Helper to ensure full S&S image URLs
      const toFullUrl = (path: string | undefined) => {
        if (!path || path.trim() === '') return '';
        if (path.startsWith('http')) return path;
        return `https://www.ssactivewear.com/${path}`;
      };
      
      // Build color variants from S&S data
      const colorMap = new Map<string, any>();
      for (const p of ssProducts) {
        if (p.colorName && !colorMap.has(p.colorName)) {
          colorMap.set(p.colorName, {
            styleID: p.styleID,
            styleName: p.styleName,
            colorName: p.colorName,
            colorCode: p.colorCode || '',
            colorHex: p.colorHex || '#ccc',
            colorFrontImage: toFullUrl(p.colorFrontImage),
            colorBackImage: toFullUrl(p.colorBackImage),
            colorSideImage: toFullUrl(p.colorSideImage),
            colorDirectSideImage: toFullUrl(p.colorDirectSideImage),
          });
        }
      }
      
      const products = Array.from(colorMap.values());
      console.log(`[MockupProduct] S&S returned ${products.length} unique colors for ${styleNumber}`);
      
      res.json({ 
        success: true, 
        products, 
        source: 'ssactivewear',
        catalogProduct,
        supplierStyleId 
      });
      
    } catch (error: any) {
      console.error('[MockupProduct] Error:', error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get products by category for wholesale (public, approved only)
  // Only shows admin-curated products with proper category assignment
  app.get("/api/catalog/products", async (req, res) => {
    try {
      const { categoryId } = req.query;
      
      // Only fetch curated products: approved, with category assigned, limited to prevent loading legacy data
      const products = await storage.getSupplierProducts({
        categoryId: categoryId as string | undefined,
        approvedForWholesale: true,
        requireCategory: true,
        limit: 300,
      });
      
      // If catalog is incomplete, trigger seeding in background (non-blocking)
      const REQUIRED_COUNT = 200;
      if (products.length < REQUIRED_COUNT) {
        console.log(`[API] Catalog incomplete (${products.length} < ${REQUIRED_COUNT}), triggering background seed...`);
        // Fire-and-forget: don't await, let seeding happen in background
        import("./autoSeed").then(({ autoSeedCuratedProducts }) => {
          autoSeedCuratedProducts().catch(err => {
            console.error('[API] Background seeding failed:', err.message);
          });
        });
        // Return current products immediately (may be empty first time)
      }
      
      const normalizedProducts = products.map(p => ({
        ...p,
        basePrice: p.basePrice || p.manualBasePrice || null,
      }));
      res.json({ success: true, products: normalizedProducts });
    } catch (error) {
      console.error('Failed to fetch products:', error);
      res.status(500).json({ success: false, error: "Failed to fetch products" });
    }
  });

  // Get product details with variants
  app.get("/api/catalog/products/:id", async (req, res) => {
    try {
      const product = await storage.getSupplierProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      const variants = await storage.getSupplierVariants(product.id);
      res.json({ success: true, product, variants });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch product" });
    }
  });

  // Admin: Get all products (including unapproved)
  app.get("/api/admin/catalog/products", requireAdmin, async (req, res) => {
    try {
      const { categoryId, supplierId, approved } = req.query;
      const products = await storage.getSupplierProducts({
        categoryId: categoryId as string | undefined,
        supplierId: supplierId as string | undefined,
        approvedForWholesale: approved === "true" ? true : approved === "false" ? false : undefined,
      });
      res.json({ success: true, products });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch products" });
    }
  });

  // Admin: Update product (approval status, category, price, etc.)
  app.patch("/api/admin/catalog/products/:id", requireAdmin, async (req, res) => {
    try {
      const { isApprovedForWholesale, isApprovedForRetail, retailMarkup, manualCategoryId, manualBasePrice } = req.body;
      const updates: any = {};
      
      if (isApprovedForWholesale !== undefined) updates.isApprovedForWholesale = isApprovedForWholesale;
      if (isApprovedForRetail !== undefined) updates.isApprovedForRetail = isApprovedForRetail;
      if (retailMarkup !== undefined) updates.retailMarkup = retailMarkup;
      if (manualCategoryId !== undefined) updates.manualCategoryId = manualCategoryId;
      if (manualBasePrice !== undefined) updates.manualBasePrice = manualBasePrice;
      
      const product = await storage.updateSupplierProduct(req.params.id, updates);
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update product" });
    }
  });

  // Cache for S&S styles to avoid repeated API calls
  let ssStylesCache: { data: any[]; timestamp: number } | null = null;
  const SS_CACHE_TTL = 1000 * 60 * 30; // 30 minutes

  // Admin: Search S&S products by style number or brand
  app.get("/api/admin/catalog/search", requireAdmin, async (req, res) => {
    try {
      const { q } = req.query;
      if (!q || typeof q !== "string" || q.length < 2) {
        return res.json({ success: true, products: [] });
      }
      
      // Check cache first
      let allStyles: any[];
      if (ssStylesCache && Date.now() - ssStylesCache.timestamp < SS_CACHE_TTL) {
        allStyles = ssStylesCache.data;
      } else {
        const { getSSStyles } = await import("./ssActivewear");
        allStyles = await getSSStyles();
        ssStylesCache = { data: allStyles, timestamp: Date.now() };
      }
      
      const query = q.toLowerCase();
      const filtered = allStyles
        .filter(style => 
          style.partNumber?.toLowerCase().includes(query) ||
          style.styleName?.toLowerCase().includes(query) ||
          style.brandName?.toLowerCase().includes(query)
        )
        .slice(0, 20) // Limit to 20 results for performance
        .map(style => ({
          styleId: style.styleID,
          styleNumber: style.partNumber,
          styleName: style.styleName,
          brandName: style.brandName,
          description: style.description,
          basePrice: style.basePrice,
          imageUrl: style.styleImage ? `https://www.ssactivewear.com/${style.styleImage}` : null,
          baseCategory: style.baseCategory,
        }));
      
      res.json({ success: true, products: filtered });
    } catch (error: any) {
      console.error("Search error:", error);
      res.status(500).json({ success: false, error: error.message || "Search failed" });
    }
  });

  // Admin: Add product from S&S to curated catalog
  app.post("/api/admin/catalog/add-product", requireAdmin, async (req, res) => {
    try {
      const { styleId, styleNumber, styleName, brandName, basePrice, imageUrl, categoryId } = req.body;
      
      if (!styleNumber || !styleName || !categoryId) {
        return res.status(400).json({ success: false, error: "Missing required fields: style number, name, and category are required" });
      }
      
      // Check if product already exists
      const existing = await storage.getSupplierProductByStyleNumber(styleNumber);
      if (existing) {
        return res.status(400).json({ success: false, error: "This product is already in your catalog" });
      }
      
      // Get supplier (create S&S if doesn't exist)
      let supplier = await storage.getSupplierByCode("ss-activewear");
      if (!supplier) {
        supplier = await storage.createSupplier({
          name: "S&S Activewear",
          code: "ss-activewear",
          isActive: true,
        });
      }
      
      // Create the product with all required fields
      const product = await storage.createSupplierProduct({
        supplierId: supplier.id,
        supplierStyleId: styleId?.toString() || styleNumber, // Required field
        styleNumber,
        styleName,
        brandName: brandName || null,
        description: null,
        basePrice: basePrice || null,
        imageUrl: imageUrl || null,
        categoryId,
        manualCategoryId: categoryId, // Set manual override so it stays in chosen category
        isApprovedForWholesale: true,
        isApprovedForRetail: false,
        isActive: true,
      });
      
      res.json({ success: true, product });
    } catch (error: any) {
      console.error("Add product error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to add product" });
    }
  });

  // Admin: Import product from external URL (SanMar, AS Colour, etc.)
  app.post("/api/admin/catalog/import-url", requireAdmin, async (req, res) => {
    try {
      const { url } = req.body;
      
      if (!url) {
        return res.status(400).json({ success: false, error: "URL is required" });
      }
      
      const { importProductFromUrl } = await import("./urlProductImporter");
      const result = await importProductFromUrl(url);
      
      res.json(result);
    } catch (error: any) {
      console.error("URL import error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to import product from URL" });
    }
  });

  // Admin: Save imported custom product
  app.post("/api/admin/catalog/add-custom-product", requireAdmin, async (req, res) => {
    try {
      const { 
        brandName, styleName, styleNumber, description, basePrice, 
        imageUrl, categoryId, colors, sizes, sourceUrl, sourceSite 
      } = req.body;
      
      // Server-side validation for required fields
      const missingFields = [];
      if (!styleName) missingFields.push("product name");
      if (!styleNumber) missingFields.push("style number");
      if (!brandName) missingFields.push("brand");
      if (!categoryId) missingFields.push("category");
      
      if (missingFields.length > 0) {
        return res.status(400).json({ 
          success: false, 
          error: `Required fields missing: ${missingFields.join(", ")}` 
        });
      }
      
      // Check if product already exists
      const existing = await storage.getSupplierProductByStyleNumber(styleNumber);
      if (existing) {
        return res.status(400).json({ success: false, error: "A product with this style number already exists" });
      }
      
      // Get or create custom products supplier
      let supplier = await storage.getSupplierByCode("custom");
      if (!supplier) {
        supplier = await storage.createSupplier({
          name: "Custom Products",
          code: "custom",
          isActive: true,
        });
      }
      
      // Generate a style number if not provided
      const finalStyleNumber = styleNumber || `CUSTOM-${Date.now()}`;
      
      // Use a unique supplier style ID that won't conflict with S&S Activewear IDs
      // Prefix with "CUSTOM-" to prevent the Order Builder from querying S&S API
      const customSupplierStyleId = `CUSTOM-${finalStyleNumber}-${Date.now()}`;
      
      // Create the custom product
      const product = await storage.createSupplierProduct({
        supplierId: supplier.id,
        supplierStyleId: customSupplierStyleId,
        styleNumber: finalStyleNumber,
        styleName,
        brandName: brandName || sourceSite || 'Custom',
        description: description || null,
        basePrice: basePrice || null,
        imageUrl: imageUrl || null,
        categoryId,
        manualCategoryId: categoryId,
        availableColors: colors || null,
        availableSizes: sizes || null,
        isApprovedForWholesale: true,
        isApprovedForRetail: false,
        isCustomProduct: true,
        sourceUrl: sourceUrl || null,
      });
      
      res.json({ success: true, product });
    } catch (error: any) {
      console.error("Add custom product error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to add custom product" });
    }
  });

  // Admin: Test S&S connection
  app.get("/api/admin/catalog/test-connection", requireAdmin, async (req, res) => {
    try {
      const { testSSConnection } = await import("./ssActivewear");
      const result = await testSSConnection();
      res.json(result);
    } catch (error: any) {
      res.json({ success: false, message: error.message });
    }
  });

  // Admin: Sync catalog from S&S
  app.post("/api/admin/catalog/sync", requireAdmin, async (req, res) => {
    try {
      const { categoryFilter, limit, popularOnly, skipVariants } = req.body;
      const { syncSSCatalog } = await import("./ssActivewear");
      const result = await syncSSCatalog({ categoryFilter, limit, popularOnly, skipVariants });
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Recategorize all products
  app.post("/api/admin/catalog/recategorize", requireAdmin, async (req, res) => {
    try {
      const { recategorizeProducts } = await import("./ssActivewear");
      const result = await recategorizeProducts();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Update products with S&S category info (fetches from S&S API)
  app.post("/api/admin/catalog/update-ss-categories", requireAdmin, async (req, res) => {
    try {
      const { updateProductsWithSSCategories } = await import("./ssActivewear");
      const result = await updateProductsWithSSCategories();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Update product descriptions from S&S API
  app.post("/api/admin/catalog/update-descriptions", requireAdmin, async (req, res) => {
    try {
      const { updateProductDescriptions } = await import("./ssActivewear");
      const result = await updateProductDescriptions();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Sync product colors and sizes from S&S API
  app.post("/api/admin/catalog/sync-colors", requireAdmin, async (req, res) => {
    try {
      const { syncProductColors } = await import("./ssActivewear");
      const result = await syncProductColors();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Manually set a product's category (creates override)
  app.post("/api/admin/catalog/products/:id/set-category", requireAdmin, async (req, res) => {
    try {
      const { categoryId, permanent } = req.body;
      if (!categoryId) {
        return res.status(400).json({ success: false, error: "Category ID required" });
      }
      
      // If permanent is true, set as manual override (won't be changed by recategorization)
      const updates: any = { categoryId };
      if (permanent) {
        updates.manualCategoryId = categoryId;
      }
      
      const product = await storage.updateSupplierProduct(req.params.id, updates);
      res.json({ success: true, product });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Clear manual category override
  app.post("/api/admin/catalog/products/:id/clear-override", requireAdmin, async (req, res) => {
    try {
      const product = await storage.updateSupplierProduct(req.params.id, { manualCategoryId: null });
      res.json({ success: true, product });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Set product category (PATCH version for consistency)
  app.patch("/api/admin/catalog/products/:id/category", requireAdmin, async (req, res) => {
    try {
      const { categoryId } = req.body;
      if (!categoryId) {
        return res.status(400).json({ success: false, error: "Category ID required" });
      }
      
      // Always set as manual override
      const updates = { categoryId, manualCategoryId: categoryId };
      const product = await storage.updateSupplierProduct(req.params.id, updates);
      res.json({ success: true, product });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Bulk set category for multiple products
  app.post("/api/admin/catalog/products/bulk-set-category", requireAdmin, async (req, res) => {
    try {
      const { productIds, categoryId } = req.body;
      if (!Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ success: false, error: "No products selected" });
      }
      if (!categoryId) {
        return res.status(400).json({ success: false, error: "Category ID required" });
      }
      
      // Update all products with the new category and manual override
      const updates = { categoryId, manualCategoryId: categoryId };
      const count = await storage.bulkUpdateSupplierProducts(productIds, updates);
      res.json({ success: true, updatedCount: count });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Set up curated category products with specific ordering
  app.post("/api/admin/catalog/setup-curated", requireAdmin, async (req, res) => {
    try {
      const { categorySlug, styleNumbers, preferredBrands } = req.body;
      if (!categorySlug || !Array.isArray(styleNumbers)) {
        return res.status(400).json({ success: false, error: "categorySlug and styleNumbers array required" });
      }
      
      // Get the category by slug
      const categories = await storage.getProductCategories();
      const category = categories.find(c => c.slug === categorySlug);
      if (!category) {
        return res.status(404).json({ success: false, error: "Category not found" });
      }
      
      // Get all products in the category
      const allProducts = await storage.getSupplierProducts();
      
      // First, clear all wholesaleDisplayOrder and approval for this category
      const categoryProducts = allProducts.filter(p => p.categoryId === category.id);
      for (const product of categoryProducts) {
        await storage.updateSupplierProduct(product.id, { 
          wholesaleDisplayOrder: null,
          isApprovedForWholesale: false 
        });
      }
      
      const preferredBrandList = preferredBrands || [
        "BELLA + CANVAS", "Gildan", "Next Level", "Comfort Colors", "Hanes", "ComfortWash by Hanes"
      ];
      
      // Find and set up each requested product in order
      const results: { styleNumber: string; found: boolean; productId?: string; brand?: string }[] = [];
      let displayOrder = 1;
      
      for (const styleNumber of styleNumbers) {
        const normalizedStyle = styleNumber.toString().toUpperCase().trim();
        
        // Find matching products by styleName which contains the part number (like "3001")
        // Note: In our DB, styleName = part number, styleNumber = S&S internal ID
        const matches = allProducts.filter(p => 
          p.styleName?.toUpperCase().trim() === normalizedStyle
        );
        
        if (matches.length === 0) {
          results.push({ styleNumber, found: false });
          continue;
        }
        
        // Prefer products from preferred brands
        let selectedProduct = matches[0];
        for (const brand of preferredBrandList) {
          const brandMatch = matches.find(p => p.brandName?.toLowerCase().includes(brand.toLowerCase()));
          if (brandMatch) {
            selectedProduct = brandMatch;
            break;
          }
        }
        
        // Update the product
        await storage.updateSupplierProduct(selectedProduct.id, {
          categoryId: category.id,
          manualCategoryId: category.id,
          isApprovedForWholesale: true,
          wholesaleDisplayOrder: displayOrder,
        });
        
        results.push({ 
          styleNumber, 
          found: true, 
          productId: selectedProduct.id,
          brand: selectedProduct.brandName || undefined
        });
        displayOrder++;
      }
      
      res.json({ 
        success: true, 
        categoryId: category.id,
        results,
        foundCount: results.filter(r => r.found).length,
        notFoundCount: results.filter(r => !r.found).length
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Admin: Get suppliers
  app.get("/api/admin/catalog/suppliers", requireAdmin, async (req, res) => {
    try {
      const suppliers = await storage.getSuppliers();
      res.json({ success: true, suppliers });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch suppliers" });
    }
  });

  // Admin: Delete a product
  app.delete("/api/admin/catalog/products/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSupplierProduct(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete product" });
    }
  });

  // Admin: Bulk update products
  app.post("/api/admin/catalog/products/bulk-update", requireAdmin, async (req, res) => {
    try {
      const { ids, updates } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, error: "No products selected" });
      }
      const count = await storage.bulkUpdateSupplierProducts(ids, updates);
      res.json({ success: true, updatedCount: count });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to bulk update products" });
    }
  });

  // Admin: Create category
  app.post("/api/admin/catalog/categories", requireAdmin, async (req, res) => {
    try {
      const category = await storage.createProductCategory(req.body);
      res.json({ success: true, category });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to create category" });
    }
  });

  // Admin: Update category
  app.patch("/api/admin/catalog/categories/:id", requireAdmin, async (req, res) => {
    try {
      const category = await storage.updateProductCategory(req.params.id, req.body);
      if (!category) {
        return res.status(404).json({ success: false, error: "Category not found" });
      }
      res.json({ success: true, category });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update category" });
    }
  });

  // Admin: Delete category
  app.delete("/api/admin/catalog/categories/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteProductCategory(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message || "Failed to delete category" });
    }
  });

  // Admin: Trigger catalog sync from S&S Activewear
  app.post("/api/admin/catalog/sync-inventory", requireAdmin, async (req, res) => {
    try {
      const result = await syncSSCatalog({ skipVariants: true });
      res.json({ 
        success: true, 
        message: "Catalog sync completed",
        stats: {
          productsAdded: result.productsAdded,
          variantsAdded: result.variantsAdded,
          errors: result.errors.length
        }
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || "Failed to sync catalog" });
    }
  });

  // Admin: Sync SanMar inventory for imported products
  app.post("/api/admin/catalog/sync-sanmar-inventory", requireAdmin, async (req, res) => {
    try {
      const { syncAllSanMarInventory } = await import("./sanmarService");
      const result = await syncAllSanMarInventory();
      res.json({ 
        success: true, 
        message: `Synced inventory for ${result.syncedProducts} SanMar products`,
        syncedProducts: result.syncedProducts,
        totalInventory: result.totalInventory
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || "Failed to sync SanMar inventory" });
    }
  });

  // Admin: Seed products from fixture (fallback when API unavailable)
  app.post("/api/admin/catalog/seed-from-fixture", requireAdmin, async (req, res) => {
    try {
      const { seedFromFixture } = await import("./autoSeed");
      const result = await seedFromFixture();
      const message = result.productsAdded > 0 
        ? `Added ${result.productsAdded} products` 
        : result.skipped > 0 
          ? `All ${result.skipped} products already exist` 
          : "Seeding failed";
      res.json({ 
        success: result.success, 
        message,
        productsAdded: result.productsAdded,
        skipped: result.skipped,
        errors: result.errors
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || "Failed to seed from fixture" });
    }
  });

  // ============ RETAIL PRODUCTS (Admin-added products for shop) ============

  // Get all retail products (public)
  app.get("/api/retail/products", async (req, res) => {
    try {
      const products = await storage.getRetailProducts();
      res.json({ success: true, products });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch retail products" });
    }
  });

  // Get single retail product (public)
  app.get("/api/retail/products/:id", async (req, res) => {
    try {
      const product = await storage.getRetailProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch product" });
    }
  });

  // Retail checkout - create Stripe checkout session
  app.post("/api/retail/checkout", async (req, res) => {
    try {
      const { items } = req.body;
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: "Cart is empty" });
      }

      // Import Stripe client
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();

      // Calculate subtotal for tax
      const subtotal = items.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);
      
      // Get sales tax rate
      const taxRate = await getSalesTaxRate('retail');
      const taxAmount = subtotal * taxRate;
      const taxAmountCents = Math.round(taxAmount * 100);

      // Build line items for Stripe checkout
      const lineItems: any[] = items.map((item: any) => {
        const descParts = [`Size: ${item.size}`];
        if (item.color) descParts.push(`Color: ${item.color}`);
        return {
          price_data: {
            currency: "usd",
            product_data: {
              name: item.name,
              description: descParts.join(", "),
              images: item.imageUrl ? [item.imageUrl] : [],
            },
            unit_amount: Math.round(item.price * 100), // Stripe uses cents
          },
          quantity: item.quantity,
        };
      });
      
      // Add tax as separate line item if applicable
      if (taxAmountCents > 0) {
        lineItems.push({
          price_data: {
            currency: "usd",
            product_data: {
              name: "NC Sales Tax",
              description: `${(taxRate * 100).toFixed(2)}% North Carolina Sales Tax`,
            },
            unit_amount: taxAmountCents,
          },
          quantity: 1,
        });
      }

      // Get the domain for redirect URLs
      const domain = process.env.REPLIT_DOMAINS?.split(",")[0] || "localhost:5000";
      const protocol = domain.includes("localhost") ? "http" : "https";

      // Create Stripe checkout session
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: lineItems,
        mode: "payment",
        success_url: `${protocol}://${domain}/shop/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${protocol}://${domain}/shop`,
        shipping_address_collection: {
          allowed_countries: ["US"],
        },
        metadata: {
          source: "retail_shop",
          taxAmount: taxAmount.toFixed(2),
          taxRate: (taxRate * 100).toFixed(2),
          items: JSON.stringify(items.map((i: any) => ({
            productId: i.productId,
            name: i.name,
            size: i.size,
            color: i.color,
            quantity: i.quantity,
          }))),
        },
      });

      res.json({ success: true, url: session.url });
    } catch (error: any) {
      console.error("Checkout error:", error);
      res.status(500).json({ success: false, error: error.message || "Checkout failed" });
    }
  });

  // Retail: create PaymentIntent (embedded Stripe Payment Element)
  app.post("/api/retail/payment-intent", async (req, res) => {
    try {
      const { items } = req.body;
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: "Cart is empty" });
      }

      const stripe = await getUncachableStripeClient();
      const subtotal = items.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);
      const taxRate = await getSalesTaxRate("retail");
      const taxAmount = subtotal * taxRate;
      const total = Math.round((subtotal + taxAmount) * 100);

      const itemsStr = JSON.stringify(items.map((i: any) => ({
        productId: i.productId,
        name: i.name,
        size: i.size,
        color: i.color,
        quantity: i.quantity,
      })));

      const paymentIntent = await stripe.paymentIntents.create({
        amount: total,
        currency: "usd",
        description: `Retail order – ${items.length} item(s)`,
        metadata: {
          orderType: "retail",
          source: "retail_shop",
          taxAmount: taxAmount.toFixed(2),
          taxRate: (taxRate * 100).toFixed(2),
          items: itemsStr.slice(0, 500),
        },
      });

      const description = `${items.length} item(s)${taxRate > 0 ? ` + ${(taxRate * 100).toFixed(2)}% tax` : ""}`;
      res.json({ success: true, clientSecret: paymentIntent.client_secret, amount: total, description });
    } catch (error: any) {
      console.error("[PaymentIntent/retail] Error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to create payment intent" });
    }
  });

  // Admin: Create retail product
  app.post("/api/admin/retail/products", requireAdmin, async (req, res) => {
    try {
      const data = insertRetailProductSchema.parse(req.body);
      const product = await storage.createRetailProduct(data);
      res.json({ success: true, product });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create product" });
      }
    }
  });

  // Admin: Update retail product
  app.patch("/api/admin/retail/products/:id", requireAdmin, async (req, res) => {
    try {
      const product = await storage.updateRetailProduct(req.params.id, req.body);
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update product" });
    }
  });

  // Admin: Delete retail product
  app.delete("/api/admin/retail/products/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteRetailProduct(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete product" });
    }
  });

  // ============ BLOG POSTS (SEO Content) ============

  // Get all published blog posts (public)
  app.get("/api/blog/posts", async (req, res) => {
    try {
      const posts = await storage.getBlogPosts(true);
      res.json({ success: true, posts });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch blog posts" });
    }
  });

  // Get single blog post by slug (public)
  app.get("/api/blog/posts/:slug", async (req, res) => {
    try {
      const post = await storage.getBlogPostBySlug(req.params.slug);
      if (!post || !post.isPublished) {
        return res.status(404).json({ success: false, error: "Post not found" });
      }
      res.json({ success: true, post });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch blog post" });
    }
  });

  // Seed initial blog posts (admin only - one-time setup)
  app.post("/api/blog/seed", requireAdmin, async (req, res) => {
    try {
      const existingPosts = await storage.getBlogPosts(false);
      if (existingPosts.length > 0) {
        return res.json({ success: true, message: "Blog already seeded", count: existingPosts.length });
      }

      const seedPosts = [
        {
          slug: "screen-printing-vs-dtf-which-is-right-for-your-project",
          title: "Screen Printing vs DTF: Which is Right for Your Project?",
          excerpt: "Learn the key differences between traditional screen printing and modern DTF (Direct-to-Film) printing to choose the best method for your custom apparel order.",
          content: `<h2>Understanding Your Options for Custom Apparel Printing</h2>
<p>When it comes to creating custom t-shirts, hoodies, and other apparel, two popular methods stand out: traditional screen printing and modern DTF (Direct-to-Film) printing. Each has its strengths, and choosing the right one can make a big difference in quality, cost, and appearance.</p>

<h3>Screen Printing: The Classic Choice</h3>
<p>Screen printing has been the industry standard for decades. It works by pushing ink through a mesh screen onto fabric, creating vibrant, durable prints that last for years.</p>
<p><strong>Best for:</strong></p>
<ul>
<li>Large orders (50+ pieces)</li>
<li>Designs with 1-6 colors</li>
<li>Bold, solid graphics</li>
<li>Athletic wear and uniforms</li>
</ul>

<h3>DTF Printing: The Modern Alternative</h3>
<p>DTF printing transfers a full-color design onto a special film, which is then heat-pressed onto the garment. This method excels at complex, multi-color designs.</p>
<p><strong>Best for:</strong></p>
<ul>
<li>Smaller orders (under 50 pieces)</li>
<li>Photo-realistic or highly detailed designs</li>
<li>Designs with many colors or gradients</li>
<li>Quick turnaround projects</li>
</ul>

<h3>Cost Comparison</h3>
<p>Screen printing typically costs less per piece for large orders because once screens are made, production is fast. DTF has no setup cost, making it more economical for smaller runs.</p>

<h3>Our Recommendation</h3>
<p>At Neighborhood Print Shop, we'll help you choose the right method based on your design, quantity, and budget. Contact us for a free quote and we'll recommend the best approach for your project.</p>`,
          category: "Printing Guide",
          tags: ["screen printing", "DTF", "custom apparel", "printing methods"],
          metaTitle: "Screen Printing vs DTF Printing - Which Method is Best? | Neighborhood Print Shop",
          metaDescription: "Compare screen printing and DTF printing methods for custom t-shirts. Learn which is best for your order based on quantity, design complexity, and budget.",
          author: "Neighborhood Print Shop",
        },
        {
          slug: "how-to-design-custom-team-uniforms",
          title: "How to Design Custom Team Uniforms: A Complete Guide",
          excerpt: "Everything you need to know about creating professional-looking team uniforms for sports, corporate events, and organizations.",
          content: `<h2>Creating Uniforms That Unite Your Team</h2>
<p>Whether you're outfitting a youth soccer team, a corporate bowling league, or a volunteer organization, well-designed uniforms create team identity and pride. Here's how to get it right.</p>

<h3>Start With Your Brand</h3>
<p>Before picking colors or fonts, consider what you want your uniforms to communicate:</p>
<ul>
<li>Your team or organization name</li>
<li>Colors that represent your brand</li>
<li>Any logos or mascots</li>
<li>Sponsor logos (if applicable)</li>
</ul>

<h3>Choose the Right Garments</h3>
<p>Different activities need different apparel:</p>
<ul>
<li><strong>Sports teams:</strong> Moisture-wicking performance fabrics</li>
<li><strong>Corporate teams:</strong> Professional polos or soft cotton tees</li>
<li><strong>Events:</strong> Comfortable, affordable t-shirts</li>
</ul>

<h3>Design Tips for Great-Looking Uniforms</h3>
<ol>
<li><strong>Keep it simple:</strong> Don't overcrowd your design</li>
<li><strong>Consider all sizes:</strong> Your design should look good from S to 4XL</li>
<li><strong>Think about placement:</strong> Left chest for logos, full back for numbers/names</li>
<li><strong>Choose readable fonts:</strong> Avoid overly decorative text for names and numbers</li>
</ol>

<h3>Sizing and Ordering</h3>
<p>Collect sizes before ordering. We recommend ordering a few extras in popular sizes. Most teams find M, L, and XL are most requested.</p>

<h3>Get a Quote</h3>
<p>Ready to outfit your team? Neighborhood Print Shop offers volume discounts and can help with design. Contact us today!</p>`,
          category: "Design Tips",
          tags: ["team uniforms", "sports apparel", "custom design", "bulk orders"],
          metaTitle: "Custom Team Uniform Design Guide | Neighborhood Print Shop",
          metaDescription: "Learn how to design professional custom team uniforms for sports, corporate events, and organizations. Tips on colors, sizing, and ordering.",
          author: "Neighborhood Print Shop",
        },
        {
          slug: "best-t-shirt-brands-for-custom-printing",
          title: "Best T-Shirt Brands for Custom Printing in 2025",
          excerpt: "A guide to the top blank t-shirt brands for screen printing and DTF, including Bella+Canvas, Gildan, Next Level, and more.",
          content: `<h2>Choosing Quality Blanks for Your Custom Apparel</h2>
<p>The foundation of great custom apparel is choosing the right blank garment. Here are our top recommendations for 2025.</p>

<h3>Bella+Canvas 3001</h3>
<p>The industry favorite for soft, retail-quality t-shirts.</p>
<ul>
<li>100% airlume combed cotton</li>
<li>Slim, modern fit</li>
<li>Over 90 color options</li>
<li>Great for: Retail brands, events, merchandise</li>
</ul>

<h3>Gildan 5000</h3>
<p>The reliable workhorse for budget-conscious orders.</p>
<ul>
<li>100% cotton, preshrunk</li>
<li>Classic, relaxed fit</li>
<li>Very affordable at volume</li>
<li>Great for: Giveaways, large events, promotional items</li>
</ul>

<h3>Next Level 6210</h3>
<p>Premium quality with a fashion-forward fit.</p>
<ul>
<li>60% cotton, 40% polyester blend</li>
<li>Ultra-soft hand feel</li>
<li>Fitted modern silhouette</li>
<li>Great for: Streetwear brands, retail</li>
</ul>

<h3>Comfort Colors 1717</h3>
<p>Vintage, garment-dyed aesthetic.</p>
<ul>
<li>100% ring-spun cotton</li>
<li>Pre-shrunk, relaxed fit</li>
<li>Unique muted color palette</li>
<li>Great for: Greek life, beach/vacation themes, vintage looks</li>
</ul>

<h3>How to Choose</h3>
<p>Consider your audience, budget, and desired feel. We stock all these brands and can send you samples. Contact Neighborhood Print Shop to discuss your project!</p>`,
          category: "Product Guide",
          tags: ["t-shirt brands", "Bella Canvas", "Gildan", "blank apparel", "custom printing"],
          metaTitle: "Best T-Shirt Brands for Custom Printing 2025 | Neighborhood Print Shop",
          metaDescription: "Compare top blank t-shirt brands for custom printing: Bella+Canvas, Gildan, Next Level, Comfort Colors. Find the perfect fit for your project.",
          author: "Neighborhood Print Shop",
        },
        {
          slug: "custom-t-shirt-printing-turnaround-times-explained",
          title: "Custom T-Shirt Printing Turnaround Times Explained",
          excerpt: "How long does custom apparel printing take? Learn about standard and rush turnaround times for screen printing and DTF orders.",
          content: `<h2>When Will My Custom Apparel Be Ready?</h2>
<p>One of the most common questions we get is "How long will my order take?" Here's what to expect.</p>

<h3>Standard Turnaround Times</h3>
<ul>
<li><strong>Screen printing:</strong> 10-14 business days</li>
<li><strong>DTF printing:</strong> 7-10 business days</li>
<li><strong>Embroidery:</strong> 14-21 business days</li>
</ul>

<h3>What Affects Turnaround Time?</h3>
<ol>
<li><strong>Order size:</strong> Larger orders take longer</li>
<li><strong>Design complexity:</strong> More colors/locations = more time</li>
<li><strong>Proof approval:</strong> We don't start until you approve the design</li>
<li><strong>Garment availability:</strong> Some styles may need to be ordered</li>
</ol>

<h3>Rush Orders</h3>
<p>Need it faster? We offer rush production for an additional 25% fee:</p>
<ul>
<li><strong>Rush screen printing:</strong> 5-7 business days</li>
<li><strong>Rush DTF:</strong> 3-5 business days</li>
</ul>

<h3>Tips for Faster Turnaround</h3>
<ul>
<li>Have your design ready to go</li>
<li>Approve proofs quickly</li>
<li>Be flexible on garment colors/styles</li>
<li>Order early for events</li>
</ul>

<h3>Planning for Events</h3>
<p>We recommend ordering at least 3 weeks before your event date. For large orders (500+ pieces), allow 4-6 weeks.</p>

<p>Questions about timing? Contact Neighborhood Print Shop and we'll work with your deadline.</p>`,
          category: "FAQ",
          tags: ["turnaround time", "rush orders", "custom printing", "delivery"],
          metaTitle: "Custom T-Shirt Printing Turnaround Times | Neighborhood Print Shop",
          metaDescription: "Learn how long custom apparel printing takes. Standard and rush turnaround times for screen printing, DTF, and embroidery orders.",
          author: "Neighborhood Print Shop",
        },
      ];

      for (const post of seedPosts) {
        await storage.createBlogPost(post);
      }

      res.json({ success: true, message: "Blog seeded successfully", count: seedPosts.length });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || "Failed to seed blog" });
    }
  });

  // Admin: Get all blog posts (including unpublished)
  app.get("/api/admin/blog/posts", requireAdmin, async (req, res) => {
    try {
      const posts = await storage.getBlogPosts(false);
      res.json({ success: true, posts });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch blog posts" });
    }
  });

  // Admin: Create blog post
  app.post("/api/admin/blog/posts", requireAdmin, async (req, res) => {
    try {
      const data = insertBlogPostSchema.parse(req.body);
      const post = await storage.createBlogPost(data);
      res.json({ success: true, post });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to create blog post" });
      }
    }
  });

  // Admin: Update blog post
  app.patch("/api/admin/blog/posts/:id", requireAdmin, async (req, res) => {
    try {
      const data = insertBlogPostSchema.partial().parse(req.body);
      const post = await storage.updateBlogPost(req.params.id, data);
      if (!post) {
        return res.status(404).json({ success: false, error: "Post not found" });
      }
      res.json({ success: true, post });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ success: false, errors: error.errors });
      } else {
        res.status(500).json({ success: false, error: "Failed to update blog post" });
      }
    }
  });

  // Admin: Delete blog post
  app.delete("/api/admin/blog/posts/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteBlogPost(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete blog post" });
    }
  });

  // Convert vector files (AI, EPS, PDF, SVG) to PNG preview
  app.post("/api/convert-vector", vectorUpload.single("file"), async (req: Request, res) => {
    const tempDir = os.tmpdir();
    const fileId = randomUUID();
    let inputPath = '';
    let outputPath = '';
    let tempOutputPath = '';
    
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: "No file provided or unsupported file type" });
      }

      const ext = path.extname(req.file.originalname).toLowerCase();
      const allowedExtensions = ['.ai', '.eps', '.pdf', '.svg'];
      if (!allowedExtensions.includes(ext)) {
        return res.status(400).json({ success: false, error: "Unsupported file type" });
      }
      
      inputPath = path.join(tempDir, `${fileId}${ext}`);
      outputPath = path.join(tempDir, `${fileId}.png`);
      tempOutputPath = path.join(tempDir, `${fileId}_tmp.png`);

      await fsPromises.writeFile(inputPath, req.file.buffer);

      let args: string[];
      let command: string;
      
      if (ext === '.svg') {
        command = 'convert';
        args = ['-background', 'none', '-density', '150', inputPath, '-resize', '800x800>', outputPath];
      } else if (ext === '.pdf') {
        command = 'convert';
        args = ['-density', '150', '-alpha', 'on', '-background', 'none', `${inputPath}[0]`, '-resize', '800x800>', outputPath];
      } else if (ext === '.ai' || ext === '.eps') {
        // Use pngalpha device for transparency support
        command = 'gs';
        args = ['-dNOPAUSE', '-dBATCH', '-dQUIET', '-sDEVICE=pngalpha', '-r150', '-dFirstPage=1', '-dLastPage=1', `-sOutputFile=${outputPath}`, inputPath];
      } else {
        return res.status(400).json({ success: false, error: "Unsupported file type" });
      }

      const { spawn } = await import('child_process');
      
      await new Promise<void>((resolve, reject) => {
        const proc = spawn(command, args, { timeout: 30000 });
        let stderr = '';
        proc.stderr?.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
        proc.on('close', (code) => {
          if (code === 0) resolve();
          else {
            console.error(`Vector conversion ${command} stderr:`, stderr);
            reject(new Error(`Process exited with code ${code}: ${stderr.slice(0, 200)}`));
          }
        });
        proc.on('error', reject);
      });
      
      if (ext === '.ai' || ext === '.eps') {
        await new Promise<void>((resolve, reject) => {
          // Preserve transparency during resize
          const proc = spawn('convert', [outputPath, '-alpha', 'on', '-background', 'none', '-resize', '800x800>', tempOutputPath], { timeout: 10000 });
          proc.on('close', async (code) => {
            if (code === 0) {
              await fsPromises.rename(tempOutputPath, outputPath);
              resolve();
            } else {
              resolve();
            }
          });
          proc.on('error', () => resolve());
        });
      }

      const pngExists = await fsPromises.access(outputPath).then(() => true).catch(() => false);
      if (!pngExists) {
        return res.status(500).json({ success: false, error: "Conversion produced no output" });
      }

      const pngBuffer = await fsPromises.readFile(outputPath);
      const base64 = pngBuffer.toString('base64');
      const previewUrl = `data:image/png;base64,${base64}`;

      res.json({ 
        success: true, 
        previewUrl,
        originalName: req.file.originalname,
        convertedSize: pngBuffer.length
      });

    } catch (error: any) {
      console.error('Vector conversion error:', error);
      res.status(500).json({ success: false, error: "Failed to convert vector file" });
    } finally {
      try {
        if (inputPath) await fsPromises.unlink(inputPath).catch(() => {});
        if (outputPath) await fsPromises.unlink(outputPath).catch(() => {});
        if (tempOutputPath) await fsPromises.unlink(tempOutputPath).catch(() => {});
      } catch {}
    }
  });

  // Proof approval routes (admin-only for management)
  app.get("/api/proofs/order/:orderId", requireAdmin, async (req, res) => {
    try {
      const proofs = await storage.getProofs(req.params.orderId);
      const proofsWithItems = await Promise.all(
        proofs.map(async (proof) => ({
          ...proof,
          items: await storage.getProofItems(proof.id)
        }))
      );
      res.json({ success: true, proofs: proofsWithItems });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch proofs" });
    }
  });

  app.post("/api/proofs", requireAdmin, async (req, res) => {
    try {
      console.log("[Proofs] Creating proof with body:", JSON.stringify(req.body, null, 2));
      const { orderId, title, instructions, items } = req.body;
      
      if (!orderId) {
        console.log("[Proofs] Error: Order ID is required");
        return res.status(400).json({ success: false, error: "Order ID is required" });
      }
      
      const proofToken = randomBytes(32).toString('hex');
      console.log("[Proofs] Generated token, creating proof for order:", orderId);
      
      const proof = await storage.createProof({
        orderId,
        proofToken,
        title: title || 'Proof for Review',
        instructions,
        status: 'pending'
      });
      console.log("[Proofs] Proof created:", proof.id);
      
      if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
          await storage.createProofItem({
            proofId: proof.id,
            name: items[i].name,
            imageUrl: items[i].imageUrl,
            objectPath: items[i].objectPath,
            notes: items[i].notes,
            sortOrder: i
          });
        }
      }
      
      const proofWithItems = {
        ...proof,
        items: await storage.getProofItems(proof.id)
      };
      
      res.json({ success: true, proof: proofWithItems });
    } catch (error) {
      console.error("[Proofs] Create proof error:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to create proof";
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  app.get("/api/proofs/:id", requireAdmin, async (req, res) => {
    try {
      const proof = await storage.getProof(req.params.id);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      const items = await storage.getProofItems(proof.id);
      res.json({ success: true, proof: { ...proof, items } });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch proof" });
    }
  });

  app.patch("/api/proofs/:id", requireAdmin, async (req, res) => {
    try {
      const allowedFields = ['title', 'instructions', 'status', 'expiresAt'];
      const updates: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ success: false, error: "No valid fields to update" });
      }
      
      const proof = await storage.updateProof(req.params.id, updates);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      res.json({ success: true, proof });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update proof" });
    }
  });

  app.delete("/api/proofs/:id", requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteProof(req.params.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete proof" });
    }
  });

  app.post("/api/proofs/:id/items", requireAdmin, async (req, res) => {
    try {
      const { name, imageUrl } = req.body;
      if (!name || !imageUrl) {
        return res.status(400).json({ success: false, error: "Name and image URL are required" });
      }
      const item = await storage.createProofItem({
        proofId: req.params.id,
        ...req.body
      });
      res.json({ success: true, item });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to add proof item" });
    }
  });

  app.delete("/api/proofs/items/:id", requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteProofItem(req.params.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: "Item not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to delete item" });
    }
  });

  // Public proof approval page - no auth required
  app.get("/api/proof/approve/:token", async (req, res) => {
    try {
      const proof = await storage.getProofByToken(req.params.token);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      
      // Mark as viewed
      if (!proof.viewedAt) {
        await storage.updateProof(proof.id, { viewedAt: new Date() });
      }
      
      const items = await storage.getProofItems(proof.id);
      const order = await storage.getWholesaleOrder(proof.orderId);
      
      res.json({ 
        success: true, 
        proof: { ...proof, items },
        orderNumber: order?.orderNumber,
        customerName: order?.contactName
      });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch proof" });
    }
  });

  app.post("/api/proof/approve/:token", async (req, res) => {
    try {
      const proof = await storage.getProofByToken(req.params.token);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      
      if (proof.status !== 'pending') {
        return res.status(400).json({ success: false, error: "Proof has already been processed" });
      }
      
      const { approvedByName, approvedByEmail, signatureDataUrl } = req.body;
      
      if (!approvedByName || !signatureDataUrl) {
        return res.status(400).json({ success: false, error: "Name and signature required" });
      }
      
      const updatedProof = await storage.updateProof(proof.id, {
        status: 'approved',
        approvedByName,
        approvedByEmail,
        signatureDataUrl,
        approvedAt: new Date()
      });

      const order = await storage.getWholesaleOrder(proof.orderId);

      // Update order status to invoice_sent and auto-generate Stripe invoice
      await storage.updateWholesaleOrder(proof.orderId, { status: 'invoice_sent' });
      await storage.addOrderStatusHistoryEntry(proof.orderId, 'invoice_sent', `Proof approved by ${approvedByName} — Stripe invoice auto-generated`);

      // Auto-generate and send Stripe invoice
      if (order) {
        try {
          const stripe = await getUncachableStripeClient();
          const amountCents = Math.round(Number(order.totalPrice) * 100);
          // Find or create Stripe customer
          const existingCustomers = await stripe.customers.list({ email: order.contactEmail, limit: 1 });
          const customer = existingCustomers.data.length > 0
            ? existingCustomers.data[0]
            : await stripe.customers.create({ email: order.contactEmail, name: order.contactName });

          // Create invoice item then invoice
          await stripe.invoiceItems.create({
            customer: customer.id,
            amount: amountCents,
            currency: 'usd',
            description: `Order ${order.orderNumber} – ${order.garmentStyle} (${order.quantity} pcs)`,
          });
          const invoice = await stripe.invoices.create({
            customer: customer.id,
            auto_advance: false,
            metadata: { orderNumber: order.orderNumber, orderId: order.id },
          });
          const finalizedInvoice = await stripe.invoices.finalizeInvoice(invoice.id);
          await stripe.invoices.sendInvoice(finalizedInvoice.id);

          // Store invoice URL on the order
          if (finalizedInvoice.hosted_invoice_url) {
            await storage.updateWholesaleOrder(order.id, { stripePaymentIntentId: finalizedInvoice.id });
          }
          sendAdminProofApproved(order.orderNumber, order.contactName, order.contactEmail).catch(() => {});
        } catch (invoiceErr) {
          console.error('[Stripe] Failed to create invoice after proof approval:', invoiceErr);
          // Don't fail the approval — notify admin fallback
          sendAdminProofApproved(order.orderNumber, order.contactName, order.contactEmail).catch(() => {});
        }
      }

      res.json({ success: true, proof: updatedProof });
    } catch (error) {
      console.error("Proof approval error:", error);
      res.status(500).json({ success: false, error: "Failed to approve proof" });
    }
  });

  app.post("/api/proof/reject/:token", async (req, res) => {
    try {
      const proof = await storage.getProofByToken(req.params.token);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      
      if (proof.status !== 'pending') {
        return res.status(400).json({ success: false, error: "Proof has already been processed" });
      }
      
      const { rejectionReason, customerName } = req.body;
      
      const updatedProof = await storage.updateProof(proof.id, {
        status: 'rejected',
        rejectedAt: new Date(),
        rejectionReason
      });
      
      // Update order status back to pending_proof (revision needed)
      const order = await storage.getWholesaleOrder(proof.orderId);
      await storage.updateWholesaleOrder(proof.orderId, { status: 'pending_proof' });
      await storage.addOrderStatusHistoryEntry(proof.orderId, 'pending_proof', `Revision requested: ${rejectionReason || 'No reason provided'}`);

      if (order) {
        sendAdminProofChangesRequested(order.orderNumber, order.contactName, rejectionReason || 'No reason provided').catch(() => {});
      }

      res.json({ success: true, proof: updatedProof });
    } catch (error) {
      console.error("Proof rejection error:", error);
      res.status(500).json({ success: false, error: "Failed to reject proof" });
    }
  });

  // Send proof approval email
  app.post("/api/proofs/:id/send", requireAdmin, async (req, res) => {
    try {
      const proof = await storage.getProof(req.params.id);
      if (!proof) {
        return res.status(404).json({ success: false, error: "Proof not found" });
      }
      
      const order = await storage.getWholesaleOrder(proof.orderId);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      
      const items = await storage.getProofItems(proof.id);
      const siteUrl = process.env.REPLIT_DOMAINS?.split(',')[0] ? 'https://' + process.env.REPLIT_DOMAINS.split(',')[0] : 'http://localhost:5000';
      const approvalUrl = `${siteUrl}/proof/${proof.proofToken}`;

      const imageItems = items.filter(item => item.imageUrl);
      const imagesHtml = imageItems.length > 0 ? `
        <div style="margin: 20px 0;">
          ${imageItems.map(item => `
            <div style="margin-bottom: 16px; text-align: center;">
              <img src="${item.imageUrl.startsWith('/') ? siteUrl + item.imageUrl : item.imageUrl}" alt="${item.name}" style="max-width: 100%; max-height: 400px; border-radius: 8px; border: 1px solid #e5e7eb;" />
              <p style="color: #666; font-size: 14px; margin-top: 8px;">${item.name}${item.notes ? ` - ${item.notes}` : ''}</p>
            </div>
          `).join('')}
        </div>
      ` : `
        <ul>
          ${items.map(item => `<li>${item.name}${item.notes ? ` - ${item.notes}` : ''}</li>`).join('')}
        </ul>
      `;
      
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Your Proof is Ready!</h2>
          <p>Hello ${order.contactName},</p>
          <p>Your proof for Order #${order.orderNumber} is ready for your review and approval.</p>
          ${proof.title ? `<p><strong>${proof.title}</strong></p>` : ''}
          ${proof.instructions ? `<p>${proof.instructions}</p>` : ''}
          ${imagesHtml}
          <div style="margin: 30px 0; text-align: center;">
            <a href="${approvalUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">Review & Approve Proof</a>
          </div>
          <p style="color: #666; font-size: 14px;">If you have any questions or need changes, please use the link above to request revisions.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
          <p style="color: #999; font-size: 12px;">Neighborhood Print Shop</p>
        </div>
      `;
      
      const { sendHtmlEmail } = await import('./emailService');
      const success = await sendHtmlEmail(
        order.contactEmail,
        `Proof Ready for Approval - Order ${order.orderNumber}`,
        html,
        `Your proof for Order #${order.orderNumber} is ready. Review and approve at: ${approvalUrl}`
      );
      
      if (success) {
        await storage.updateProof(proof.id, { sentAt: new Date() });
        await storage.addOrderStatusHistoryEntry(proof.orderId, order.status, 'Proof approval email sent');
        res.json({ success: true });
      } else {
        res.status(500).json({ success: false, error: "Failed to send email" });
      }
    } catch (error) {
      console.error("Send proof email error:", error);
      res.status(500).json({ success: false, error: "Failed to send proof email" });
    }
  });

  // On-access store close check: auto-close expired stores and send notification
  app.get("/api/stores/:slug/check-status", async (req, res) => {
    try {
      const store = await storage.getCustomStoreBySlug(req.params.slug);
      if (!store) {
        return res.status(404).json({ success: false, error: "Store not found" });
      }

      if (store.status === 'active' && store.endDate && new Date(store.endDate) < new Date()) {
        await storage.updateCustomStore(store.id, { status: 'closed' } as any);

        const orders = await storage.getCustomStoreOrders(store.id);
        const completedOrders = orders.filter(o => o.paymentStatus === 'completed');

        const productTotals: Record<string, { productName: string; quantity: number; revenue: number }> = {};
        for (const order of completedOrders) {
          const orderItems = (order.items as any[]) || [];
          for (const item of orderItems) {
            const key = item.productName || 'Unknown';
            if (!productTotals[key]) {
              productTotals[key] = { productName: key, quantity: 0, revenue: 0 };
            }
            productTotals[key].quantity += Number(item.quantity || 0);
            productTotals[key].revenue += Number(item.unitPrice || item.totalPrice || 0) * Number(item.quantity || 0);
          }
        }

        sendStoreClosedNotification(store, {
          totalOrders: completedOrders.length,
          totalRevenue: completedOrders.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0),
          items: Object.values(productTotals),
        }).catch(err => console.error('[Email] Failed to send store closed notification:', err));

        return res.json({ success: true, status: 'closed', justClosed: true });
      }

      res.json({ success: true, status: store.status });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to check store status" });
    }
  });

  // ── Quote approval workflow ──────────────────────────────────────────────

  // Admin: send quote to customer for approval
  app.post("/api/wholesale/orders/:id/send-quote", requireAdmin, async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) return res.status(404).json({ success: false, error: "Order not found" });

      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // 90 days
      await storage.updateWholesaleOrder(order.id, {
        quoteToken: token,
        quoteTokenExpiresAt: expiresAt,
        status: "quote_sent",
      });
      await storage.addOrderStatusHistoryEntry(order.id, "quote_sent", "Quote sent to customer for approval");

      const siteUrl = process.env.REPLIT_DOMAINS?.split(",")[0]
        ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
        : "http://localhost:5000";
      const approvalUrl = `${siteUrl}/approve/quote/${token}`;

      await sendQuoteForApproval(
        order.contactEmail,
        order.contactName,
        order.orderNumber,
        approvalUrl,
        Number(order.totalPrice)
      ).catch((err) => console.error("[Email] Failed to send quote approval email:", err));

      res.json({ success: true, approvalUrl });
    } catch (error) {
      console.error("Send quote error:", error);
      res.status(500).json({ success: false, error: "Failed to send quote" });
    }
  });

  // Public: get order info by quote token
  app.get("/api/approve/quote/:token", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByQuoteToken(req.params.token);
      if (!order) return res.status(404).json({ success: false, error: "Quote not found" });
      if (order.quoteTokenExpiresAt && new Date(order.quoteTokenExpiresAt) < new Date()) {
        return res.status(410).json({ success: false, error: "This quote link has expired" });
      }
      // Return safe subset of order data for the approval page
      const printLocations = (order.printLocations as any[]) || [];
      res.json({
        success: true,
        order: {
          orderNumber: order.orderNumber,
          contactName: order.contactName,
          organizationName: order.organizationName,
          garmentStyle: order.garmentStyle,
          garmentColor: order.garmentColor,
          quantity: order.quantity,
          sizeBreakdown: order.sizeBreakdown,
          printLocations,
          totalPrintColors: order.totalPrintColors,
          isRushOrder: order.isRushOrder,
          rushFee: order.rushFee,
          laborCost: order.laborCost,
          subtotal: order.subtotal,
          totalPrice: order.totalPrice,
          pricePerItem: order.pricePerItem,
          depositAmount: order.depositAmount,
          estimatedDelivery: order.estimatedDelivery,
          notes: order.notes,
          status: order.status,
          nickname: order.nickname,
        },
      });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch quote" });
    }
  });

  // Public: customer approves quote
  app.post("/api/approve/quote/:token/approve", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByQuoteToken(req.params.token);
      if (!order) return res.status(404).json({ success: false, error: "Quote not found" });
      if (order.quoteTokenExpiresAt && new Date(order.quoteTokenExpiresAt) < new Date()) {
        return res.status(410).json({ success: false, error: "This quote link has expired" });
      }
      if (order.status !== "quote_sent") {
        return res.status(400).json({ success: false, error: "This quote has already been processed" });
      }

      await storage.updateWholesaleOrder(order.id, { status: "pending_proof" });
      await storage.addOrderStatusHistoryEntry(order.id, "pending_proof", "Quote approved by customer");

      sendAdminQuoteApproved(order.orderNumber, order.contactName, order.contactEmail).catch(() => {});

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to approve quote" });
    }
  });

  // Public: customer requests changes on quote
  app.post("/api/approve/quote/:token/reject", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrderByQuoteToken(req.params.token);
      if (!order) return res.status(404).json({ success: false, error: "Quote not found" });
      if (order.quoteTokenExpiresAt && new Date(order.quoteTokenExpiresAt) < new Date()) {
        return res.status(410).json({ success: false, error: "This quote link has expired" });
      }
      if (order.status !== "quote_sent") {
        return res.status(400).json({ success: false, error: "This quote has already been processed" });
      }

      const { notes } = req.body;
      await storage.updateWholesaleOrder(order.id, { status: "quote" });
      await storage.addOrderStatusHistoryEntry(order.id, "quote", `Customer requested changes: ${notes || "No notes"}`);

      sendAdminQuoteChangesRequested(order.orderNumber, order.contactName, order.contactEmail, notes || "No notes provided").catch(() => {});

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to submit changes request" });
    }
  });

  return httpServer;
}
