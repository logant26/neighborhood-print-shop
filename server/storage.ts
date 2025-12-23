import { 
  type RetailProduct, 
  type InsertRetailProduct,
  type WholesaleOrder,
  type InsertWholesaleOrder,
  type CustomStore,
  type InsertCustomStore,
  type CustomStoreProduct,
  type InsertCustomStoreProduct,
  retailProducts,
  wholesaleOrders,
  customStores,
  customStoreProducts,
} from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

export interface IStorage {
  getRetailProducts(): Promise<RetailProduct[]>;
  getRetailProduct(id: string): Promise<RetailProduct | undefined>;
  createRetailProduct(product: InsertRetailProduct): Promise<RetailProduct>;
  
  getWholesaleOrders(): Promise<WholesaleOrder[]>;
  getWholesaleOrder(id: string): Promise<WholesaleOrder | undefined>;
  createWholesaleOrder(order: InsertWholesaleOrder): Promise<WholesaleOrder>;
  updateWholesaleOrderStatus(id: string, status: string): Promise<WholesaleOrder | undefined>;
  
  getCustomStores(): Promise<CustomStore[]>;
  getCustomStore(id: string): Promise<CustomStore | undefined>;
  getCustomStoreBySlug(slug: string): Promise<CustomStore | undefined>;
  createCustomStore(store: InsertCustomStore): Promise<CustomStore>;
  
  getCustomStoreProducts(storeId: string): Promise<CustomStoreProduct[]>;
  createCustomStoreProduct(product: InsertCustomStoreProduct): Promise<CustomStoreProduct>;
}

export class DatabaseStorage implements IStorage {
  async getRetailProducts(): Promise<RetailProduct[]> {
    return db.select().from(retailProducts);
  }

  async getRetailProduct(id: string): Promise<RetailProduct | undefined> {
    const [product] = await db.select().from(retailProducts).where(eq(retailProducts.id, id));
    return product;
  }

  async createRetailProduct(product: InsertRetailProduct): Promise<RetailProduct> {
    const [created] = await db.insert(retailProducts).values(product).returning();
    return created;
  }

  async getWholesaleOrders(): Promise<WholesaleOrder[]> {
    return db.select().from(wholesaleOrders);
  }

  async getWholesaleOrder(id: string): Promise<WholesaleOrder | undefined> {
    const [order] = await db.select().from(wholesaleOrders).where(eq(wholesaleOrders.id, id));
    return order;
  }

  async createWholesaleOrder(order: InsertWholesaleOrder): Promise<WholesaleOrder> {
    const [created] = await db.insert(wholesaleOrders).values(order).returning();
    return created;
  }

  async updateWholesaleOrderStatus(id: string, status: string): Promise<WholesaleOrder | undefined> {
    const [updated] = await db.update(wholesaleOrders)
      .set({ status, updatedAt: new Date() })
      .where(eq(wholesaleOrders.id, id))
      .returning();
    return updated;
  }

  async getCustomStores(): Promise<CustomStore[]> {
    return db.select().from(customStores);
  }

  async getCustomStore(id: string): Promise<CustomStore | undefined> {
    const [store] = await db.select().from(customStores).where(eq(customStores.id, id));
    return store;
  }

  async getCustomStoreBySlug(slug: string): Promise<CustomStore | undefined> {
    const [store] = await db.select().from(customStores).where(eq(customStores.slug, slug));
    return store;
  }

  async createCustomStore(store: InsertCustomStore): Promise<CustomStore> {
    const [created] = await db.insert(customStores).values(store).returning();
    return created;
  }

  async getCustomStoreProducts(storeId: string): Promise<CustomStoreProduct[]> {
    return db.select().from(customStoreProducts).where(eq(customStoreProducts.storeId, storeId));
  }

  async createCustomStoreProduct(product: InsertCustomStoreProduct): Promise<CustomStoreProduct> {
    const [created] = await db.insert(customStoreProducts).values(product).returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
