import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { quoteRequestSchema, insertRetailProductSchema, insertCustomStoreSchema, insertCustomStoreProductSchema } from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";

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

  return httpServer;
}
