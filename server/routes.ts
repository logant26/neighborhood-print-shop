import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { quoteRequestSchema, insertRetailProductSchema, insertCustomStoreSchema, insertCustomStoreProductSchema } from "@shared/schema";
import { z } from "zod";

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

  return httpServer;
}
