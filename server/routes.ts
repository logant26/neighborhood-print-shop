import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { quoteRequestSchema, insertRetailProductSchema, insertCustomStoreSchema, insertCustomStoreProductSchema, insertCalendarEventSchema, insertBlogPostSchema } from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { syncSSCatalog } from "./ssActivewear";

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
}

let ssProductCache: Map<string, { data: SSProductImage[], timestamp: number }> = new Map();
const CACHE_TTL = 3600000;

function calculateQuote(data: z.infer<typeof quoteRequestSchema>) {
  const { garmentCost, quantity, printLocations } = data;
  
  const laborRatePerColor = 1.50;
  const totalPrintColors = printLocations.reduce((sum, loc) => sum + loc.colors, 0);
  const laborCost = totalPrintColors * laborRatePerColor * quantity;
  const garmentTotal = Number(garmentCost) * quantity;
  const subtotal = garmentTotal + laborCost;
  const profitMargin = 35;
  const totalPrice = subtotal * (1 + profitMargin / 100);
  const pricePerItem = totalPrice / quantity;

  return {
    garmentCost: garmentTotal,
    laborCost,
    subtotal,
    profitMargin,
    totalPrice,
    pricePerItem,
    totalPrintColors,
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.post("/api/quote/calculate", async (req, res) => {
    try {
      const data = quoteRequestSchema.parse(req.body);
      const quote = calculateQuote(data);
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
      const quote = calculateQuote(data);
      
      const order = await storage.createWholesaleOrder({
        orderNumber: generateOrderNumber(),
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        organizationName: data.organizationName,
        status: "quote",
        garmentStyle: data.garmentStyle,
        garmentColor: data.garmentColor,
        garmentCost: String(data.garmentCost),
        quantity: data.quantity,
        printLocations: data.printLocations,
        totalPrintColors: quote.totalPrintColors,
        laborCost: String(quote.laborCost),
        subtotal: String(quote.subtotal),
        profitMargin: String(quote.profitMargin),
        totalPrice: String(quote.totalPrice),
        pricePerItem: String(quote.pricePerItem),
        notes: data.notes,
      });
      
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

  app.post("/api/wholesale/checkout", async (req, res) => {
    try {
      const data = quoteRequestSchema.parse(req.body);
      const quote = calculateQuote(data);
      
      const order = await storage.createWholesaleOrder({
        orderNumber: generateOrderNumber(),
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        organizationName: data.organizationName,
        status: "pending_payment",
        garmentStyle: data.garmentStyle,
        garmentColor: data.garmentColor,
        garmentCost: String(data.garmentCost),
        quantity: data.quantity,
        printLocations: data.printLocations,
        totalPrintColors: quote.totalPrintColors,
        laborCost: String(quote.laborCost),
        subtotal: String(quote.subtotal),
        profitMargin: String(quote.profitMargin),
        totalPrice: String(quote.totalPrice),
        pricePerItem: String(quote.pricePerItem),
        notes: data.notes,
      });

      const stripe = await getUncachableStripeClient();
      const totalAmountCents = Math.round(quote.totalPrice * 100);
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: `Custom Order: ${data.garmentStyle}`,
              description: `Quantity: ${data.quantity} | Locations: ${data.printLocations.length} | Colors: ${quote.totalPrintColors}`,
            },
            unit_amount: totalAmountCents,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${req.protocol}://${req.get('host')}/order-confirmation/${order.orderNumber}`,
        cancel_url: `${req.protocol}://${req.get('host')}/wholesale`,
        customer_email: data.contactEmail,
        metadata: {
          orderNumber: order.orderNumber,
          orderId: order.id.toString(),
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

  app.get("/api/ss-activewear/products/:styleId", async (req, res) => {
    try {
      const { styleId } = req.params;
      const cacheKey = `products_${styleId}`;
      
      const cached = ssProductCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return res.json({ success: true, products: cached.data });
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
      
      const colorMap = new Map<string, SSProductImage>();
      for (const product of data) {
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
          });
        }
      }

      const products = Array.from(colorMap.values());
      ssProductCache.set(cacheKey, { data: products, timestamp: Date.now() });
      
      res.json({ success: true, products });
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
      res.json({ success: true, order });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to fetch order" });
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

  app.get("/api/stripe/config", async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ success: true, publishableKey });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to get Stripe config" });
    }
  });

  app.post("/api/wholesale/orders/:id/checkout", async (req, res) => {
    try {
      const order = await storage.getWholesaleOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }

      const { depositType } = req.body;
      const totalPrice = parseFloat(order.totalPrice);
      
      let amount: number;
      let description: string;
      
      if (depositType === "full") {
        amount = Math.round(totalPrice * 100);
        description = `Full payment for Order ${order.orderNumber}`;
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
        success_url: `${req.protocol}://${req.get('host')}/order-confirmation/${order.orderNumber}?payment=success`,
        cancel_url: `${req.protocol}://${req.get('host')}/wholesale?payment=cancelled`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          depositType,
        },
      });

      if (depositType === "full") {
        await storage.updateOrderStatus(order.id, "paid", "Full payment received");
      } else {
        await storage.updateOrderStatus(order.id, "deposit_paid", "50% deposit received");
      }

      res.json({ success: true, url: session.url });
    } catch (error) {
      console.error('Checkout error:', error);
      res.status(500).json({ success: false, error: "Failed to create checkout session" });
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
      const order = await storage.updateWholesaleOrder(req.params.id, req.body);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found" });
      }
      res.json({ success: true, order });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update order" });
    }
  });

  // Admin: Get order design files
  app.get("/api/admin/orders/:id/files", requireAdmin, async (req, res) => {
    try {
      const files = await storage.getOrderDesignFiles(req.params.id);
      res.json({ success: true, files });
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

      // TODO: Integrate with SendGrid/Resend here
      // For now, mark as sent after "sending"
      await storage.updateEmailLogStatus(log.id, "sent");

      res.json({ success: true, email: log, message: "Email logged successfully" });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to send email" });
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
        { key: "overhead_percentage", value: 0.12, label: "Shop Overhead", description: "Percentage added for shop overhead (0.12 = 12%)", category: "fees" },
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

  // Get products by category for wholesale (public, approved only)
  // Only shows admin-curated products with proper category assignment
  app.get("/api/catalog/products", async (req, res) => {
    try {
      const { categoryId } = req.query;
      
      // Only fetch products that are approved AND have a category assigned (curated)
      let products = await storage.getSupplierProducts({
        categoryId: categoryId as string | undefined,
        approvedForWholesale: true,
      });
      
      // Filter to only show products with a category (properly curated)
      products = products.filter(p => p.categoryId != null);
      
      // Auto-seed from fixture if catalog is incomplete (production fallback)
      // Expected: 217 curated products. If we have far fewer, force reseed.
      const EXPECTED_CURATED_COUNT = 200; // Threshold to trigger reseed
      if (products.length < EXPECTED_CURATED_COUNT && !categoryId) {
        console.log(`[API] Only ${products.length} curated products found (expected ~217), triggering fixture reseed...`);
        
        // Clear old incorrect ss-activewear products before reseeding
        const allProducts = await storage.getSupplierProducts({});
        const ssProducts = allProducts.filter(p => p.source === "ss-activewear" || !p.source);
        console.log(`[API] Clearing ${ssProducts.length} old supplier products...`);
        for (const p of ssProducts) {
          await storage.deleteSupplierProduct(p.id);
        }
        
        const { seedFromFixture } = await import("./autoSeed");
        const seedResult = await seedFromFixture();
        console.log(`[API] Fixture seed result: added=${seedResult.productsAdded}, skipped=${seedResult.skipped}, errors=${seedResult.errors.length}`);
        
        // Re-fetch after seeding
        products = await storage.getSupplierProducts({ approvedForWholesale: true });
        products = products.filter(p => p.categoryId != null);
      }
      
      // For products without basePrice, fetch max variant price as fallback
      const productsWithPrices = await Promise.all(products.map(async (product) => {
        const basePrice = parseFloat(product.basePrice || "0");
        if (basePrice > 0) {
          return product;
        }
        // Get max variant price for products without base price
        const variants = await storage.getSupplierVariants(product.id);
        if (variants.length > 0) {
          const maxPrice = Math.max(...variants.map(v => parseFloat(v.price || "0")).filter(p => p > 0));
          if (maxPrice > 0) {
            return { ...product, basePrice: maxPrice.toFixed(2) };
          }
        }
        return product;
      }));
      
      res.json({ success: true, products: productsWithPrices });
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

  // Admin: Update product approval status
  app.patch("/api/admin/catalog/products/:id", requireAdmin, async (req, res) => {
    try {
      const { isApprovedForWholesale, isApprovedForRetail, retailMarkup } = req.body;
      const product = await storage.updateSupplierProduct(req.params.id, {
        isApprovedForWholesale,
        isApprovedForRetail,
        retailMarkup,
      });
      if (!product) {
        return res.status(404).json({ success: false, error: "Product not found" });
      }
      res.json({ success: true, product });
    } catch (error) {
      res.status(500).json({ success: false, error: "Failed to update product" });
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

  // Admin: Complete production setup - creates categories and sets up all curated products
  app.post("/api/admin/catalog/setup-production", requireAdmin, async (req, res) => {
    try {
      const results: { step: string; status: string; details?: any }[] = [];
      
      // Step 0: Check if products exist, run sync if needed
      const existingProducts = await storage.getSupplierProducts();
      if (existingProducts.length === 0) {
        try {
          const syncResult = await syncSSCatalog({ skipVariants: true });
          results.push({ step: "Catalog Sync", status: "complete", details: { productsAdded: syncResult.productsAdded } });
        } catch (syncError: any) {
          results.push({ step: "Catalog Sync", status: "failed", details: syncError.message });
          return res.status(500).json({ success: false, error: "Failed to sync products", results });
        }
      } else {
        results.push({ step: "Catalog Sync", status: "skipped", details: `${existingProducts.length} products already exist` });
      }
      
      // Step 1: Ensure all categories exist
      const categoryDefinitions = [
        { name: "T-Shirts", slug: "t-shirts", displayOrder: 0, icon: "Shirt" },
        { name: "Activewear", slug: "activewear", displayOrder: 1, icon: "Shirt" },
        { name: "Long Sleeves", slug: "long-sleeves", displayOrder: 2, icon: "Shirt" },
        { name: "Tank Tops", slug: "tank-tops", displayOrder: 3, icon: "Shirt" },
        { name: "Hoodies", slug: "hoodies", displayOrder: 4, icon: "Shirt" },
        { name: "Sweatshirts & Crews", slug: "sweatshirts", displayOrder: 5, icon: "Shirt" },
        { name: "Shorts, Pants & Joggers", slug: "pants", displayOrder: 6, icon: "Shirt" },
        { name: "Jackets & Outerwear", slug: "jackets", displayOrder: 7, icon: "Shirt" },
        { name: "Bags & Totes", slug: "bags", displayOrder: 8, icon: "ShoppingBag" },
        { name: "Hats & Caps", slug: "hats", displayOrder: 9, icon: "HardHat" },
        { name: "Youth Apparel", slug: "youth", displayOrder: 10, icon: "Baby" },
        { name: "Polos", slug: "polos", displayOrder: 11, icon: "Shirt" },
        { name: "Other", slug: "other", displayOrder: 12, icon: "Package" },
      ];
      
      const existingCategories = await storage.getProductCategories();
      const existingSlugs = new Set(existingCategories.map(c => c.slug));
      let categoriesCreated = 0;
      
      for (const catDef of categoryDefinitions) {
        if (!existingSlugs.has(catDef.slug)) {
          await storage.createProductCategory({
            name: catDef.name,
            slug: catDef.slug,
            displayOrder: catDef.displayOrder,
            icon: catDef.icon,
            isActive: true,
          });
          categoriesCreated++;
        }
      }
      results.push({ step: "Categories", status: "complete", details: { created: categoriesCreated, total: categoryDefinitions.length } });
      
      // Step 2: Get fresh category list and all products
      const categories = await storage.getProductCategories();
      const categoryMap = new Map(categories.map(c => [c.slug, c]));
      const allProducts = await storage.getSupplierProducts();
      
      // Curated product lists per category (style numbers)
      const curatedLists: { [slug: string]: string[] } = {
        "t-shirts": ["3001", "3001CVC", "3600", "3413", "5000", "1717", "64000CVC", "6210", "290", "6010", "5100", "64000", "8000", "6901", "202", "2000", "6030", "TT11", "4980", "2300", "GDH100"],
        "activewear": ["8000", "TT11", "5100", "5200", "TT31", "4120", "CE111", "4105", "5104", "200", "4104", "TT31H", "TT31W", "29MR", "695HBM", "88181P", "TT11Y", "6200", "CE10", "A401", "29LSR", "88181", "220", "1376844", "TT51", "A588", "210"],
        "long-sleeves": ["2400", "5400", "6014", "6071", "202LS", "4410", "5104", "5186", "3501", "8400", "TT11L", "6211", "29lsr", "3501cvc", "64400", "2410", "3513", "3601", "3512", "291", "210", "Tt41", "48400", "Ce10l"],
        "tank-tops": ["6008", "3480", "5200", "3480CVC", "2200", "6733", "TT11M", "1533", "9360", "6682", "8800", "3633", "5033", "3483", "6003", "8804", "8803", "2529"],
        "hoodies": ["4719", "1567", "19500", "18500", "SS4500", "PRM4500", "P170", "18600", "996MR", "320", "S700", "3739", "IND4000", "SS4500Z", "OG700", "3719"],
        "sweatshirts": ["P160", "1566", "PRM3500", "340", "18000", "GDH400", "SF000", "562MR", "3945", "F260", "3901", "4711", "3739", "209573"],
        "pants": ["SF100", "4737", "3727", "1379774", "5107", "8187", "18200", "1469", "PRM20SRT", "IND20PNT", "973MR", "RF491", "TT11SH", "IND20SRT", "7219"],
        "hats": ["112", "6606", "6006", "6245CM", "4700", "112FP", "256", "115", "5054", "2050", "SP12", "1501KC", "168", "HTA", "112FPR", "CB400", "258", "X210B", "146R", "3523"],
        "other": ["8808", "FT001", "RP150", "RP137", "T18", "CNM", "BE258", "3339", "JS130-132", "SP07", "8110"],
      };
      
      const preferredBrands = ["BELLA + CANVAS", "Gildan", "Next Level", "Comfort Colors", "Hanes", "ComfortWash by Hanes", "Augusta Sportswear", "Bayside", "C2 Sport"];
      
      // Step 3: Set up curated products for each category
      for (const [slug, styleNumbers] of Object.entries(curatedLists)) {
        const category = categoryMap.get(slug);
        if (!category) {
          results.push({ step: `Curated ${slug}`, status: "skipped", details: "Category not found" });
          continue;
        }
        
        // Clear existing approvals for this category
        const categoryProducts = allProducts.filter(p => p.categoryId === category.id);
        for (const product of categoryProducts) {
          await storage.updateSupplierProduct(product.id, { 
            wholesaleDisplayOrder: null,
            isApprovedForWholesale: false 
          });
        }
        
        let foundCount = 0;
        let displayOrder = 1;
        
        for (const styleNumber of styleNumbers) {
          const normalizedStyle = styleNumber.toString().toUpperCase().trim();
          
          // Match on styleName which contains the part number (like "3001")
          // Note: In our DB, styleName = part number, styleNumber = S&S internal ID
          const matches = allProducts.filter(p => 
            p.styleName?.toUpperCase().trim() === normalizedStyle
          );
          
          if (matches.length === 0) continue;
          
          let selectedProduct = matches[0];
          for (const brand of preferredBrands) {
            const brandMatch = matches.find(p => p.brandName?.toLowerCase().includes(brand.toLowerCase()));
            if (brandMatch) {
              selectedProduct = brandMatch;
              break;
            }
          }
          
          await storage.updateSupplierProduct(selectedProduct.id, {
            categoryId: category.id,
            manualCategoryId: category.id,
            isApprovedForWholesale: true,
            wholesaleDisplayOrder: displayOrder,
          });
          
          foundCount++;
          displayOrder++;
        }
        
        results.push({ 
          step: `Curated ${slug}`, 
          status: "complete", 
          details: { found: foundCount, requested: styleNumbers.length } 
        });
      }
      
      res.json({ 
        success: true, 
        message: "Production setup completed",
        results 
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message || "Failed to setup production" });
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

  return httpServer;
}
