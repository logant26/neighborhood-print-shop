import { 
  type RetailProduct, 
  type InsertRetailProduct,
  type WholesaleOrder,
  type InsertWholesaleOrder,
  type CustomStore,
  type InsertCustomStore,
  type CustomStoreProduct,
  type InsertCustomStoreProduct,
  type CustomStoreOrder,
  type InsertCustomStoreOrder,
  type OrderStatusHistory,
  type InsertOrderStatusHistory,
  type CalendarEvent,
  type InsertCalendarEvent,
  type EmailLog,
  type InsertEmailLog,
  type Customer,
  type InsertCustomer,
  type EmailTemplate,
  type InsertEmailTemplate,
  type Supplier,
  type InsertSupplier,
  type ProductCategory,
  type InsertProductCategory,
  type SupplierProduct,
  type InsertSupplierProduct,
  type SupplierVariant,
  type InsertSupplierVariant,
  type BlogPost,
  type InsertBlogPost,
  type PricingConfig,
  type InsertPricingConfig,
  type Coupon,
  type InsertCoupon,
  type AbandonedCart,
  type InsertAbandonedCart,
  type Payment,
  type InsertPayment,
  type Proof,
  type InsertProof,
  type ProofItem,
  type InsertProofItem,
  type OrderDesignFile,
  type InsertOrderDesignFile,
  type CustomerPricing,
  type InsertCustomerPricing,
  type Lead,
  type InsertLead,
  retailProducts,
  payments,
  proofs,
  proofItems,
  customerPricing,
  wholesaleOrders,
  customStores,
  customStoreProducts,
  customStoreOrders,
  orderStatusHistory,
  calendarEvents,
  emailLog,
  customers,
  emailTemplates,
  orderDesignFiles,
  suppliers,
  productCategories,
  supplierProducts,
  supplierVariants,
  blogPosts,
  pricingConfig,
  coupons,
  abandonedCarts,
  leads,
} from "@shared/schema";
import { users, type User } from "@shared/models/auth";
import { db } from "./db";
import { eq, desc, gte, lte, and, sql, inArray, isNotNull } from "drizzle-orm";

export interface IStorage {
  getRetailProducts(): Promise<RetailProduct[]>;
  getRetailProduct(id: string): Promise<RetailProduct | undefined>;
  createRetailProduct(product: InsertRetailProduct): Promise<RetailProduct>;
  updateRetailProduct(id: string, updates: Partial<InsertRetailProduct>): Promise<RetailProduct | undefined>;
  deleteRetailProduct(id: string): Promise<boolean>;
  
  getWholesaleOrders(): Promise<WholesaleOrder[]>;
  getWholesaleOrdersByEmail(email: string): Promise<WholesaleOrder[]>;
  getWholesaleOrder(id: string): Promise<WholesaleOrder | undefined>;
  getWholesaleOrderByNumber(orderNumber: string): Promise<WholesaleOrder | undefined>;
  getWholesaleOrderByQuoteToken(token: string): Promise<WholesaleOrder | undefined>;
  createWholesaleOrder(order: InsertWholesaleOrder): Promise<WholesaleOrder>;
  updateWholesaleOrderStatus(id: string, status: string): Promise<WholesaleOrder | undefined>;
  updateOrderStatus(id: string, status: string, note?: string): Promise<WholesaleOrder | undefined>;
  updateWholesaleOrder(id: string, updates: Partial<WholesaleOrder>): Promise<WholesaleOrder | undefined>;
  deleteWholesaleOrder(id: string): Promise<boolean>;
  getOrderStatusHistory(orderId: string): Promise<OrderStatusHistory[]>;
  addOrderStatusHistoryEntry(orderId: string, status: string, note?: string): Promise<void>;
  addOrderActivity(entry: {
    orderId: string;
    status: string;
    note?: string;
    activityType: string;
    actorName?: string;
    actorEmail?: string;
    metadata?: string;
    emailId?: string;
  }): Promise<OrderStatusHistory>;
  getOrderDesignFiles(orderId: string): Promise<any[]>;
  createOrderDesignFile(file: InsertOrderDesignFile): Promise<OrderDesignFile>;
  
  getCustomStores(): Promise<CustomStore[]>;
  getCustomStore(id: string): Promise<CustomStore | undefined>;
  getCustomStoreBySlug(slug: string): Promise<CustomStore | undefined>;
  createCustomStore(store: InsertCustomStore): Promise<CustomStore>;
  
  getCustomStoreProducts(storeId: string): Promise<CustomStoreProduct[]>;
  createCustomStoreProduct(product: InsertCustomStoreProduct): Promise<CustomStoreProduct>;
  updateCustomStore(id: string, updates: Partial<InsertCustomStore>): Promise<CustomStore | undefined>;
  deleteCustomStore(id: string): Promise<boolean>;
  updateCustomStoreProduct(id: string, updates: Partial<InsertCustomStoreProduct>): Promise<CustomStoreProduct | undefined>;
  deleteCustomStoreProduct(id: string): Promise<boolean>;
  getCustomStoreOrders(storeId: string): Promise<CustomStoreOrder[]>;
  createCustomStoreOrder(order: InsertCustomStoreOrder): Promise<CustomStoreOrder>;
  updateCustomStoreOrder(id: string, updates: Partial<CustomStoreOrder>): Promise<CustomStoreOrder | undefined>;
  getCustomStoreOrderBySession(sessionId: string): Promise<CustomStoreOrder | undefined>;

  // Admin: User management
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  updateUser(id: string, updates: { firstName?: string; lastName?: string; phone?: string }): Promise<User | undefined>;
  setUserAdmin(userId: string, isAdmin: boolean): Promise<User | undefined>;
  getAdminUsers(): Promise<User[]>;
  hasAnyAdmin(): Promise<boolean>;

  // Admin: Calendar events
  getCalendarEvents(startDate?: Date, endDate?: Date): Promise<CalendarEvent[]>;
  getCalendarEvent(id: string): Promise<CalendarEvent | undefined>;
  createCalendarEvent(event: InsertCalendarEvent): Promise<CalendarEvent>;
  updateCalendarEvent(id: string, updates: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined>;
  deleteCalendarEvent(id: string): Promise<boolean>;

  // Admin: Email log
  getEmailLogs(orderId?: string): Promise<EmailLog[]>;
  createEmailLog(log: InsertEmailLog): Promise<EmailLog>;
  updateEmailLogStatus(id: string, status: string, errorMessage?: string): Promise<EmailLog | undefined>;

  // Admin: Customer contacts (for autocomplete)
  getCustomers(): Promise<Customer[]>;
  searchCustomers(query: string): Promise<Customer[]>;
  getCustomerByEmail(email: string): Promise<Customer | undefined>;
  getCustomerById(id: string): Promise<Customer | undefined>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;
  updateCustomer(id: string, updates: Partial<InsertCustomer>): Promise<Customer | undefined>;
  deleteCustomer(id: string): Promise<boolean>;
  upsertCustomer(customer: InsertCustomer & { incrementOrders?: boolean }): Promise<Customer>;

  // Admin: Email templates
  getEmailTemplates(): Promise<EmailTemplate[]>;
  getEmailTemplate(id: string): Promise<EmailTemplate | undefined>;
  createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate>;
  updateEmailTemplate(id: string, updates: Partial<InsertEmailTemplate>): Promise<EmailTemplate | undefined>;
  deleteEmailTemplate(id: string): Promise<boolean>;

  // Admin: Analytics
  getOrderStats(): Promise<{ totalOrders: number; totalRevenue: number; avgOrderValue: number }>;
  getOrdersByMonth(): Promise<{ month: string; count: number; revenue: number }[]>;

  // Supplier Catalog
  getSuppliers(): Promise<Supplier[]>;
  getSupplierByCode(code: string): Promise<Supplier | undefined>;
  createSupplier(supplier: InsertSupplier): Promise<Supplier>;
  updateSupplierLastSync(id: string): Promise<Supplier | undefined>;

  getProductCategories(): Promise<ProductCategory[]>;
  getProductCategory(id: string): Promise<ProductCategory | undefined>;
  createProductCategory(category: InsertProductCategory): Promise<ProductCategory>;
  updateProductCategory(id: string, updates: Partial<InsertProductCategory>): Promise<ProductCategory | undefined>;
  deleteProductCategory(id: string): Promise<boolean>;

  getSupplierProducts(options?: { categoryId?: string; supplierId?: string; approvedForWholesale?: boolean; approvedForRetail?: boolean; limit?: number; requireCategory?: boolean }): Promise<SupplierProduct[]>;
  getSupplierProduct(id: string): Promise<SupplierProduct | undefined>;
  getSupplierProductByStyleId(supplierId: string, styleId: string): Promise<SupplierProduct | undefined>;
  getSupplierProductByStyleNumber(styleNumber: string): Promise<SupplierProduct | undefined>;
  createSupplierProduct(product: InsertSupplierProduct): Promise<SupplierProduct>;
  updateSupplierProduct(id: string, updates: Partial<InsertSupplierProduct>): Promise<SupplierProduct | undefined>;
  deleteSupplierProduct(id: string): Promise<boolean>;
  deleteAllSupplierProducts(): Promise<number>;
  bulkUpdateSupplierProducts(ids: string[], updates: Partial<InsertSupplierProduct>): Promise<number>;

  getSupplierVariants(productId: string): Promise<SupplierVariant[]>;
  getSupplierVariant(id: string): Promise<SupplierVariant | undefined>;
  getSupplierVariantBySku(sku: string): Promise<SupplierVariant | undefined>;
  createSupplierVariant(variant: InsertSupplierVariant): Promise<SupplierVariant>;
  updateSupplierVariant(id: string, updates: Partial<InsertSupplierVariant>): Promise<SupplierVariant | undefined>;
  upsertSupplierVariant(variant: InsertSupplierVariant): Promise<SupplierVariant>;

  // Blog posts
  getBlogPosts(publishedOnly?: boolean): Promise<BlogPost[]>;
  getBlogPost(id: string): Promise<BlogPost | undefined>;
  getBlogPostBySlug(slug: string): Promise<BlogPost | undefined>;
  createBlogPost(post: InsertBlogPost): Promise<BlogPost>;
  updateBlogPost(id: string, updates: Partial<InsertBlogPost>): Promise<BlogPost | undefined>;
  deleteBlogPost(id: string): Promise<boolean>;

  // Pricing configuration
  getPricingConfigs(category?: string): Promise<PricingConfig[]>;
  getPricingConfig(key: string): Promise<PricingConfig | undefined>;
  upsertPricingConfig(config: InsertPricingConfig): Promise<PricingConfig>;
  deletePricingConfig(key: string): Promise<boolean>;

  // Coupons
  getCoupons(): Promise<Coupon[]>;
  getCoupon(id: string): Promise<Coupon | undefined>;
  getCouponByCode(code: string): Promise<Coupon | undefined>;
  createCoupon(coupon: InsertCoupon): Promise<Coupon>;
  updateCoupon(id: string, updates: Partial<InsertCoupon>): Promise<Coupon | undefined>;
  deleteCoupon(id: string): Promise<boolean>;
  incrementCouponUsage(id: string): Promise<Coupon | undefined>;

  // Payment tracking
  updateOrderStripeSession(orderId: string, sessionId: string): Promise<WholesaleOrder | undefined>;
  updateOrderPaymentConfirmed(orderId: string, paymentIntentId: string, amount: string, depositType: string): Promise<WholesaleOrder | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePaymentStatus(sessionId: string, status: string, paymentIntentId?: string, receiptUrl?: string): Promise<Payment | undefined>;
  getPaymentBySessionId(sessionId: string): Promise<Payment | undefined>;
  getPayments(options?: { orderId?: string; startDate?: Date; endDate?: Date }): Promise<Payment[]>;
  getPaymentStats(): Promise<{ totalPayments: number; totalAmount: number; completedCount: number }>;

  // Proof approvals
  getProofs(orderId: string): Promise<Proof[]>;
  getProof(id: string): Promise<Proof | undefined>;
  getProofByToken(token: string): Promise<Proof | undefined>;
  createProof(proof: InsertProof): Promise<Proof>;
  updateProof(id: string, updates: Partial<InsertProof>): Promise<Proof | undefined>;
  deleteProof(id: string): Promise<boolean>;
  getProofItems(proofId: string): Promise<ProofItem[]>;
  createProofItem(item: InsertProofItem): Promise<ProofItem>;
  deleteProofItem(id: string): Promise<boolean>;

  // Customer pricing
  getCustomerPricingList(): Promise<CustomerPricing[]>;
  getCustomerPricing(userId: string): Promise<CustomerPricing | undefined>;
  getCustomerPricingById(id: string): Promise<CustomerPricing | undefined>;
  createCustomerPricing(pricing: InsertCustomerPricing): Promise<CustomerPricing>;
  updateCustomerPricing(id: string, updates: Partial<InsertCustomerPricing>): Promise<CustomerPricing | undefined>;
  deleteCustomerPricing(id: string): Promise<boolean>;

  // Leads
  getLeads(): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  deleteLead(id: number): Promise<boolean>;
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

  async updateRetailProduct(id: string, updates: Partial<InsertRetailProduct>): Promise<RetailProduct | undefined> {
    const [updated] = await db.update(retailProducts)
      .set(updates)
      .where(eq(retailProducts.id, id))
      .returning();
    return updated;
  }

  async deleteRetailProduct(id: string): Promise<boolean> {
    const result = await db.delete(retailProducts).where(eq(retailProducts.id, id));
    return true;
  }

  async getWholesaleOrders(): Promise<WholesaleOrder[]> {
    return db.select().from(wholesaleOrders);
  }

  async getWholesaleOrdersByEmail(email: string): Promise<WholesaleOrder[]> {
    return db.select().from(wholesaleOrders).where(eq(wholesaleOrders.contactEmail, email)).orderBy(desc(wholesaleOrders.createdAt));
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

  async getWholesaleOrderByNumber(orderNumber: string): Promise<WholesaleOrder | undefined> {
    const [order] = await db.select().from(wholesaleOrders).where(eq(wholesaleOrders.orderNumber, orderNumber));
    return order;
  }

  async getWholesaleOrderByQuoteToken(token: string): Promise<WholesaleOrder | undefined> {
    const [order] = await db.select().from(wholesaleOrders).where(eq(wholesaleOrders.quoteToken, token));
    return order;
  }

  async updateOrderStatus(id: string, status: string, note?: string): Promise<WholesaleOrder | undefined> {
    // Get current order to check if already scheduled
    const [currentOrder] = await db.select().from(wholesaleOrders).where(eq(wholesaleOrders.id, id));
    
    // Auto-schedule for production when order reaches paid status (if not already scheduled)
    const productionStatuses = ["paid", "pending_proof", "proof_sent", "proof_approved", "in_production"];
    const shouldAutoSchedule = productionStatuses.includes(status) && 
      currentOrder && !currentOrder.scheduledProductionDate;
    
    const updates: any = { status, updatedAt: new Date() };
    if (shouldAutoSchedule) {
      const scheduleDate = new Date();
      scheduleDate.setDate(scheduleDate.getDate() + 7); // Schedule 7 days out
      updates.scheduledProductionDate = scheduleDate;
    }
    
    const [updated] = await db.update(wholesaleOrders)
      .set(updates)
      .where(eq(wholesaleOrders.id, id))
      .returning();
    
    if (updated) {
      await db.insert(orderStatusHistory).values({
        orderId: id,
        status,
        note,
      });
    }
    
    return updated;
  }

  async getOrderStatusHistory(orderId: string): Promise<OrderStatusHistory[]> {
    return db.select()
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(desc(orderStatusHistory.createdAt));
  }

  async addOrderStatusHistoryEntry(orderId: string, status: string, note?: string): Promise<void> {
    await db.insert(orderStatusHistory).values({
      orderId,
      status,
      note: note || `Status changed to ${status.replace(/_/g, ' ')}`,
      activityType: 'status_change',
    });
  }

  async addOrderActivity(entry: {
    orderId: string;
    status: string;
    note?: string;
    activityType: string;
    actorName?: string;
    actorEmail?: string;
    metadata?: string;
    emailId?: string;
  }): Promise<OrderStatusHistory> {
    const [created] = await db.insert(orderStatusHistory).values(entry).returning();
    return created;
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

  async updateCustomStore(id: string, updates: Partial<InsertCustomStore>): Promise<CustomStore | undefined> {
    const [updated] = await db.update(customStores).set(updates).where(eq(customStores.id, id)).returning();
    return updated;
  }

  async deleteCustomStore(id: string): Promise<boolean> {
    await db.delete(customStoreProducts).where(eq(customStoreProducts.storeId, id));
    await db.delete(customStoreOrders).where(eq(customStoreOrders.storeId, id));
    const result = await db.delete(customStores).where(eq(customStores.id, id));
    return true;
  }

  async updateCustomStoreProduct(id: string, updates: Partial<InsertCustomStoreProduct>): Promise<CustomStoreProduct | undefined> {
    const [updated] = await db.update(customStoreProducts).set(updates).where(eq(customStoreProducts.id, id)).returning();
    return updated;
  }

  async deleteCustomStoreProduct(id: string): Promise<boolean> {
    await db.delete(customStoreProducts).where(eq(customStoreProducts.id, id));
    return true;
  }

  async getCustomStoreOrders(storeId: string): Promise<CustomStoreOrder[]> {
    return db.select().from(customStoreOrders).where(eq(customStoreOrders.storeId, storeId)).orderBy(desc(customStoreOrders.createdAt));
  }

  async createCustomStoreOrder(order: InsertCustomStoreOrder): Promise<CustomStoreOrder> {
    const [created] = await db.insert(customStoreOrders).values(order).returning();
    return created;
  }

  async updateCustomStoreOrder(id: string, updates: Partial<CustomStoreOrder>): Promise<CustomStoreOrder | undefined> {
    const [updated] = await db.update(customStoreOrders).set(updates).where(eq(customStoreOrders.id, id)).returning();
    return updated;
  }

  async getCustomStoreOrderBySession(sessionId: string): Promise<CustomStoreOrder | undefined> {
    const [order] = await db.select().from(customStoreOrders).where(eq(customStoreOrders.stripeSessionId, sessionId));
    return order;
  }

  async updateWholesaleOrder(id: string, updates: Partial<WholesaleOrder>): Promise<WholesaleOrder | undefined> {
    const [updated] = await db.update(wholesaleOrders)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(wholesaleOrders.id, id))
      .returning();
    return updated;
  }

  async deleteWholesaleOrder(id: string): Promise<boolean> {
    // First delete related records
    await db.delete(orderStatusHistory).where(eq(orderStatusHistory.orderId, id));
    await db.delete(orderDesignFiles).where(eq(orderDesignFiles.orderId, id));
    // Then delete the order
    const result = await db.delete(wholesaleOrders).where(eq(wholesaleOrders.id, id));
    return true;
  }

  async getOrderDesignFiles(orderId: string): Promise<any[]> {
    return db.select().from(orderDesignFiles).where(eq(orderDesignFiles.orderId, orderId));
  }

  async createOrderDesignFile(file: InsertOrderDesignFile): Promise<OrderDesignFile> {
    const [created] = await db.insert(orderDesignFiles).values(file).returning();
    return created;
  }

  // Admin: User management
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async updateUser(id: string, updates: { firstName?: string; lastName?: string; phone?: string }): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async setUserAdmin(userId: string, isAdmin: boolean): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set({ isAdmin, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  async getAdminUsers(): Promise<User[]> {
    return db.select().from(users).where(eq(users.isAdmin, true));
  }

  async hasAnyAdmin(): Promise<boolean> {
    const admins = await db.select({ id: users.id }).from(users).where(eq(users.isAdmin, true)).limit(1);
    return admins.length > 0;
  }

  // Admin: Calendar events
  async getCalendarEvents(startDate?: Date, endDate?: Date): Promise<CalendarEvent[]> {
    if (startDate && endDate) {
      return db.select().from(calendarEvents)
        .where(and(
          gte(calendarEvents.startDate, startDate),
          lte(calendarEvents.startDate, endDate)
        ))
        .orderBy(calendarEvents.startDate);
    }
    return db.select().from(calendarEvents).orderBy(calendarEvents.startDate);
  }

  async getCalendarEvent(id: string): Promise<CalendarEvent | undefined> {
    const [event] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id));
    return event;
  }

  async createCalendarEvent(event: InsertCalendarEvent): Promise<CalendarEvent> {
    const [created] = await db.insert(calendarEvents).values(event).returning();
    return created;
  }

  async updateCalendarEvent(id: string, updates: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined> {
    const [updated] = await db.update(calendarEvents)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(calendarEvents.id, id))
      .returning();
    return updated;
  }

  async deleteCalendarEvent(id: string): Promise<boolean> {
    const result = await db.delete(calendarEvents).where(eq(calendarEvents.id, id));
    return true;
  }

  // Admin: Email log
  async getEmailLogs(orderId?: string): Promise<EmailLog[]> {
    if (orderId) {
      return db.select().from(emailLog)
        .where(eq(emailLog.orderId, orderId))
        .orderBy(desc(emailLog.createdAt));
    }
    return db.select().from(emailLog).orderBy(desc(emailLog.createdAt));
  }

  async createEmailLog(log: InsertEmailLog): Promise<EmailLog> {
    const [created] = await db.insert(emailLog).values(log).returning();
    return created;
  }

  async updateEmailLogStatus(id: string, status: string, errorMessage?: string): Promise<EmailLog | undefined> {
    const [updated] = await db.update(emailLog)
      .set({ 
        status, 
        errorMessage,
        sentAt: status === 'sent' ? new Date() : undefined 
      })
      .where(eq(emailLog.id, id))
      .returning();
    return updated;
  }

  // Admin: Customer contacts (for autocomplete)
  async getCustomers(): Promise<Customer[]> {
    return db.select().from(customers).orderBy(desc(customers.lastOrderAt));
  }

  async searchCustomers(query: string): Promise<Customer[]> {
    const lowerQuery = query.toLowerCase();
    const allCustomers = await db.select().from(customers);
    return allCustomers.filter(c => 
      c.email.toLowerCase().includes(lowerQuery) ||
      (c.name && c.name.toLowerCase().includes(lowerQuery)) ||
      (c.company && c.company.toLowerCase().includes(lowerQuery))
    ).slice(0, 10);
  }

  async getCustomerByEmail(email: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.email, email.toLowerCase()));
    return customer;
  }

  async getCustomerById(id: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id));
    return customer;
  }

  async createCustomer(customer: InsertCustomer): Promise<Customer> {
    const [created] = await db.insert(customers)
      .values({ ...customer, email: customer.email.toLowerCase() })
      .returning();
    return created;
  }

  async updateCustomer(id: string, updates: Partial<InsertCustomer>): Promise<Customer | undefined> {
    if (updates.email) {
      updates.email = updates.email.toLowerCase();
    }
    const [updated] = await db.update(customers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(customers.id, id))
      .returning();
    return updated;
  }

  async deleteCustomer(id: string): Promise<boolean> {
    const result = await db.delete(customers).where(eq(customers.id, id)).returning();
    return result.length > 0;
  }

  async upsertCustomer(customer: InsertCustomer & { incrementOrders?: boolean }): Promise<Customer> {
    const { incrementOrders, ...customerData } = customer;
    const existing = await this.getCustomerByEmail(customerData.email);
    if (existing) {
      const updateFields: any = {
        name: customerData.name || existing.name,
        phone: customerData.phone || existing.phone,
        company: customerData.company || existing.company,
        updatedAt: new Date(),
      };
      if (incrementOrders) {
        updateFields.totalOrders = (existing.totalOrders || 0) + 1;
        updateFields.lastOrderAt = new Date();
      }
      const [updated] = await db.update(customers)
        .set(updateFields)
        .where(eq(customers.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(customers)
      .values({ ...customerData, email: customerData.email.toLowerCase(), totalOrders: 1, lastOrderAt: new Date() })
      .returning();
    return created;
  }

  // Admin: Email templates
  async getEmailTemplates(): Promise<EmailTemplate[]> {
    return db.select().from(emailTemplates).orderBy(emailTemplates.name);
  }

  async getEmailTemplate(id: string): Promise<EmailTemplate | undefined> {
    const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.id, id));
    return template;
  }

  async createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate> {
    const [created] = await db.insert(emailTemplates).values(template).returning();
    return created;
  }

  async updateEmailTemplate(id: string, updates: Partial<InsertEmailTemplate>): Promise<EmailTemplate | undefined> {
    const [updated] = await db.update(emailTemplates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(emailTemplates.id, id))
      .returning();
    return updated;
  }

  async deleteEmailTemplate(id: string): Promise<boolean> {
    await db.delete(emailTemplates).where(eq(emailTemplates.id, id));
    return true;
  }

  // Admin: Analytics
  async getOrderStats(): Promise<{ totalOrders: number; totalRevenue: number; avgOrderValue: number }> {
    const orders = await db.select().from(wholesaleOrders);
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.totalPrice || '0'), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    return { totalOrders, totalRevenue, avgOrderValue };
  }

  async getOrdersByMonth(): Promise<{ month: string; count: number; revenue: number }[]> {
    const orders = await db.select().from(wholesaleOrders).orderBy(wholesaleOrders.createdAt);
    const monthlyData: Record<string, { count: number; revenue: number }> = {};
    
    orders.forEach(order => {
      if (order.createdAt) {
        const month = order.createdAt.toISOString().slice(0, 7);
        if (!monthlyData[month]) {
          monthlyData[month] = { count: 0, revenue: 0 };
        }
        monthlyData[month].count++;
        monthlyData[month].revenue += parseFloat(order.totalPrice || '0');
      }
    });
    
    return Object.entries(monthlyData)
      .map(([month, data]) => ({ month, ...data }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  // Supplier Catalog
  async getSuppliers(): Promise<Supplier[]> {
    return db.select().from(suppliers).orderBy(suppliers.name);
  }

  async getSupplierByCode(code: string): Promise<Supplier | undefined> {
    const [supplier] = await db.select().from(suppliers).where(eq(suppliers.code, code));
    return supplier;
  }

  async createSupplier(supplier: InsertSupplier): Promise<Supplier> {
    const [created] = await db.insert(suppliers).values(supplier).returning();
    return created;
  }

  async updateSupplierLastSync(id: string): Promise<Supplier | undefined> {
    const [updated] = await db.update(suppliers)
      .set({ lastSyncAt: new Date() })
      .where(eq(suppliers.id, id))
      .returning();
    return updated;
  }

  async getProductCategories(): Promise<ProductCategory[]> {
    return db.select().from(productCategories).orderBy(productCategories.displayOrder);
  }

  async getProductCategory(id: string): Promise<ProductCategory | undefined> {
    const [category] = await db.select().from(productCategories).where(eq(productCategories.id, id));
    return category;
  }

  async createProductCategory(category: InsertProductCategory): Promise<ProductCategory> {
    const [created] = await db.insert(productCategories).values(category).returning();
    return created;
  }

  async updateProductCategory(id: string, updates: Partial<InsertProductCategory>): Promise<ProductCategory | undefined> {
    const [updated] = await db.update(productCategories)
      .set(updates)
      .where(eq(productCategories.id, id))
      .returning();
    return updated;
  }

  async deleteProductCategory(id: string): Promise<boolean> {
    // Check both categoryId and manualCategoryId
    const productsInCategory = await db.select().from(supplierProducts)
      .where(sql`COALESCE(${supplierProducts.manualCategoryId}, ${supplierProducts.categoryId}) = ${id}`)
      .limit(1);
    if (productsInCategory.length > 0) {
      throw new Error("Cannot delete category with products. Remove or reassign products first.");
    }
    await db.delete(productCategories).where(eq(productCategories.id, id));
    return true;
  }

  async getSupplierProducts(options?: { categoryId?: string; supplierId?: string; approvedForWholesale?: boolean; approvedForRetail?: boolean; limit?: number; requireCategory?: boolean }): Promise<SupplierProduct[]> {
    const conditions = [];
    
    if (options?.categoryId) {
      // Use manualCategoryId if set, otherwise fall back to categoryId
      conditions.push(sql`COALESCE(${supplierProducts.manualCategoryId}, ${supplierProducts.categoryId}) = ${options.categoryId}`);
    }
    if (options?.supplierId) {
      conditions.push(eq(supplierProducts.supplierId, options.supplierId));
    }
    if (options?.approvedForWholesale !== undefined) {
      conditions.push(eq(supplierProducts.isApprovedForWholesale, options.approvedForWholesale));
    }
    if (options?.approvedForRetail !== undefined) {
      conditions.push(eq(supplierProducts.isApprovedForRetail, options.approvedForRetail));
    }
    if (options?.requireCategory) {
      conditions.push(isNotNull(supplierProducts.categoryId));
    }
    
    const orderBy = [
      sql`COALESCE(${supplierProducts.wholesaleDisplayOrder}, 999999)`,
      sql`COALESCE(${supplierProducts.styleName}, ${supplierProducts.styleNumber}, '')`
    ];
    
    let query = db.select().from(supplierProducts);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as typeof query;
    }
    
    query = query.orderBy(...orderBy) as typeof query;
    
    if (options?.limit) {
      query = query.limit(options.limit) as typeof query;
    }
    
    return query;
  }

  async getSupplierProduct(id: string): Promise<SupplierProduct | undefined> {
    const [product] = await db.select().from(supplierProducts).where(eq(supplierProducts.id, id));
    return product;
  }

  async getSupplierProductByStyleId(supplierId: string, styleId: string): Promise<SupplierProduct | undefined> {
    const [product] = await db.select().from(supplierProducts)
      .where(and(
        eq(supplierProducts.supplierId, supplierId),
        eq(supplierProducts.supplierStyleId, styleId)
      ));
    return product;
  }

  async getSupplierProductByStyleNumber(styleNumber: string): Promise<SupplierProduct | undefined> {
    // Search by styleNumber first, then by styleName (which contains display style like "3600")
    let [product] = await db.select().from(supplierProducts)
      .where(eq(supplierProducts.styleNumber, styleNumber));
    if (!product) {
      // Fall back to searching by styleName exact match (e.g., "SS4500")
      [product] = await db.select().from(supplierProducts)
        .where(eq(supplierProducts.styleName, styleNumber));
    }
    if (!product) {
      // Try ILIKE partial match on styleName (e.g., "4500" matches "SS4500")
      const results = await db.select().from(supplierProducts)
        .where(sql`${supplierProducts.styleName} ILIKE ${'%' + styleNumber}`);
      if (results.length > 0) product = results[0];
    }
    if (!product) {
      // Try ILIKE partial match on styleName with prefix wildcard (e.g., "SS4500" when given "4500")
      const results = await db.select().from(supplierProducts)
        .where(sql`${supplierProducts.styleName} ILIKE ${'%' + styleNumber + '%'}`);
      if (results.length > 0) product = results[0];
    }
    return product;
  }

  async createSupplierProduct(product: InsertSupplierProduct): Promise<SupplierProduct> {
    const [created] = await db.insert(supplierProducts).values(product).returning();
    return created;
  }

  async updateSupplierProduct(id: string, updates: Partial<InsertSupplierProduct>): Promise<SupplierProduct | undefined> {
    const [updated] = await db.update(supplierProducts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(supplierProducts.id, id))
      .returning();
    return updated;
  }

  async deleteSupplierProduct(id: string): Promise<boolean> {
    await db.delete(supplierVariants).where(eq(supplierVariants.productId, id));
    await db.delete(supplierProducts).where(eq(supplierProducts.id, id));
    return true;
  }

  async deleteAllSupplierProducts(): Promise<number> {
    await db.delete(supplierVariants);
    const result = await db.delete(supplierProducts);
    return result.rowCount || 0;
  }

  async bulkUpdateSupplierProducts(ids: string[], updates: Partial<InsertSupplierProduct>): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db.update(supplierProducts)
      .set({ ...updates, updatedAt: new Date() })
      .where(inArray(supplierProducts.id, ids));
    return ids.length;
  }

  async getSupplierVariants(productId: string): Promise<SupplierVariant[]> {
    return db.select().from(supplierVariants)
      .where(eq(supplierVariants.productId, productId))
      .orderBy(supplierVariants.sizeName);
  }

  async getSupplierVariant(id: string): Promise<SupplierVariant | undefined> {
    const [variant] = await db.select().from(supplierVariants).where(eq(supplierVariants.id, id));
    return variant;
  }

  async getSupplierVariantBySku(sku: string): Promise<SupplierVariant | undefined> {
    const [variant] = await db.select().from(supplierVariants).where(eq(supplierVariants.supplierSku, sku));
    return variant;
  }

  async createSupplierVariant(variant: InsertSupplierVariant): Promise<SupplierVariant> {
    const [created] = await db.insert(supplierVariants).values(variant).returning();
    return created;
  }

  async updateSupplierVariant(id: string, updates: Partial<InsertSupplierVariant>): Promise<SupplierVariant | undefined> {
    const [updated] = await db.update(supplierVariants)
      .set(updates)
      .where(eq(supplierVariants.id, id))
      .returning();
    return updated;
  }

  async upsertSupplierVariant(variant: InsertSupplierVariant): Promise<SupplierVariant> {
    const existing = await this.getSupplierVariantBySku(variant.supplierSku);
    if (existing) {
      const updated = await this.updateSupplierVariant(existing.id, variant);
      return updated!;
    }
    return this.createSupplierVariant(variant);
  }

  // Blog posts
  async getBlogPosts(publishedOnly: boolean = true): Promise<BlogPost[]> {
    if (publishedOnly) {
      return db.select().from(blogPosts)
        .where(eq(blogPosts.isPublished, true))
        .orderBy(desc(blogPosts.publishedAt));
    }
    return db.select().from(blogPosts).orderBy(desc(blogPosts.publishedAt));
  }

  async getBlogPost(id: string): Promise<BlogPost | undefined> {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, id));
    return post;
  }

  async getBlogPostBySlug(slug: string): Promise<BlogPost | undefined> {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug));
    return post;
  }

  async createBlogPost(post: InsertBlogPost): Promise<BlogPost> {
    const [created] = await db.insert(blogPosts).values(post).returning();
    return created;
  }

  async updateBlogPost(id: string, updates: Partial<InsertBlogPost>): Promise<BlogPost | undefined> {
    const [updated] = await db.update(blogPosts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(blogPosts.id, id))
      .returning();
    return updated;
  }

  async deleteBlogPost(id: string): Promise<boolean> {
    await db.delete(blogPosts).where(eq(blogPosts.id, id));
    return true;
  }

  // Pricing configuration
  async getPricingConfigs(category?: string): Promise<PricingConfig[]> {
    if (category) {
      return db.select().from(pricingConfig).where(eq(pricingConfig.category, category));
    }
    return db.select().from(pricingConfig);
  }

  async getPricingConfig(key: string): Promise<PricingConfig | undefined> {
    const [config] = await db.select().from(pricingConfig).where(eq(pricingConfig.key, key));
    return config;
  }

  async upsertPricingConfig(config: InsertPricingConfig): Promise<PricingConfig> {
    const existing = await this.getPricingConfig(config.key);
    if (existing) {
      const [updated] = await db.update(pricingConfig)
        .set({ value: config.value, label: config.label, description: config.description, category: config.category, updatedAt: new Date(), updatedBy: config.updatedBy })
        .where(eq(pricingConfig.key, config.key))
        .returning();
      return updated;
    }
    const [created] = await db.insert(pricingConfig).values(config).returning();
    return created;
  }

  async deletePricingConfig(key: string): Promise<boolean> {
    await db.delete(pricingConfig).where(eq(pricingConfig.key, key));
    return true;
  }

  // Coupons
  async getCoupons(): Promise<Coupon[]> {
    return db.select().from(coupons).orderBy(desc(coupons.createdAt));
  }

  async getCoupon(id: string): Promise<Coupon | undefined> {
    const [coupon] = await db.select().from(coupons).where(eq(coupons.id, id));
    return coupon;
  }

  async getCouponByCode(code: string): Promise<Coupon | undefined> {
    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code.toUpperCase()));
    return coupon;
  }

  async createCoupon(coupon: InsertCoupon): Promise<Coupon> {
    const [created] = await db.insert(coupons).values({
      ...coupon,
      code: coupon.code.toUpperCase(),
    }).returning();
    return created;
  }

  async updateCoupon(id: string, updates: Partial<InsertCoupon>): Promise<Coupon | undefined> {
    const updateData: any = { ...updates, updatedAt: new Date() };
    if (updates.code) {
      updateData.code = updates.code.toUpperCase();
    }
    const [updated] = await db.update(coupons)
      .set(updateData)
      .where(eq(coupons.id, id))
      .returning();
    return updated;
  }

  async deleteCoupon(id: string): Promise<boolean> {
    await db.delete(coupons).where(eq(coupons.id, id));
    return true;
  }

  async incrementCouponUsage(id: string): Promise<Coupon | undefined> {
    const [updated] = await db.update(coupons)
      .set({ 
        usageCount: sql`${coupons.usageCount} + 1`,
        updatedAt: new Date() 
      })
      .where(eq(coupons.id, id))
      .returning();
    return updated;
  }

  // Abandoned Carts
  async createAbandonedCart(cart: InsertAbandonedCart): Promise<AbandonedCart> {
    const [created] = await db.insert(abandonedCarts).values(cart).returning();
    return created;
  }

  async updateAbandonedCart(id: string, cartData: any): Promise<void> {
    await db.update(abandonedCarts)
      .set({ cartData, createdAt: new Date() })
      .where(eq(abandonedCarts.id, id));
  }

  async getAbandonedCartByEmail(email: string): Promise<AbandonedCart | undefined> {
    const [cart] = await db.select()
      .from(abandonedCarts)
      .where(and(
        eq(abandonedCarts.customerEmail, email),
        eq(abandonedCarts.recovered, false)
      ))
      .orderBy(desc(abandonedCarts.createdAt))
      .limit(1);
    return cart;
  }

  async markAbandonedCartEmailSent(id: string): Promise<void> {
    await db.update(abandonedCarts)
      .set({ emailSent: true, emailSentAt: new Date() })
      .where(eq(abandonedCarts.id, id));
  }

  async markAbandonedCartRecovered(email: string): Promise<void> {
    await db.update(abandonedCarts)
      .set({ recovered: true })
      .where(eq(abandonedCarts.customerEmail, email));
  }

  async getUnsentAbandonedCarts(): Promise<AbandonedCart[]> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return db.select()
      .from(abandonedCarts)
      .where(and(
        eq(abandonedCarts.emailSent, false),
        eq(abandonedCarts.recovered, false),
        lte(abandonedCarts.createdAt, twentyFourHoursAgo)
      ));
  }

  // Payment tracking methods
  async updateOrderStripeSession(orderId: string, sessionId: string): Promise<WholesaleOrder | undefined> {
    const [updated] = await db.update(wholesaleOrders)
      .set({ 
        stripeSessionId: sessionId,
        paymentStatus: 'pending'
      })
      .where(eq(wholesaleOrders.id, orderId))
      .returning();
    return updated;
  }

  async updateOrderPaymentConfirmed(orderId: string, paymentIntentId: string, amount: string, depositType: string): Promise<WholesaleOrder | undefined> {
    const currentOrder = await this.getWholesaleOrder(orderId);
    const currentPaid = parseFloat(currentOrder?.paidAmount || '0');
    const newPaidAmount = (currentPaid + parseFloat(amount)).toFixed(2);
    const totalPrice = parseFloat(currentOrder?.totalPrice || '0');
    const isFullyPaid = parseFloat(newPaidAmount) >= totalPrice - 0.01;
    const newStatus = isFullyPaid ? 'paid' : 'pending_payment';
    
    const [updated] = await db.update(wholesaleOrders)
      .set({ 
        stripePaymentIntentId: paymentIntentId,
        paidAmount: newPaidAmount,
        paymentStatus: isFullyPaid ? 'paid' : 'partial',
        depositPaid: !isFullyPaid ? true : undefined,
        lastPaymentDate: new Date(),
        status: newStatus
      })
      .where(eq(wholesaleOrders.id, orderId))
      .returning();
    
    if (updated) {
      const label = depositType === 'full' ? 'Full payment' : depositType === 'remaining' ? 'Remaining balance' : '50% deposit';
      await this.addOrderStatusHistoryEntry(orderId, newStatus, 
        `Payment confirmed: $${amount} (${label})`);
    }
    
    return updated;
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [created] = await db.insert(payments).values(payment).returning();
    return created;
  }

  async updatePaymentStatus(sessionId: string, status: string, paymentIntentId?: string, receiptUrl?: string): Promise<Payment | undefined> {
    const updateData: Record<string, any> = { 
      status,
      completedAt: status === 'completed' ? new Date() : undefined
    };
    if (paymentIntentId) updateData.stripePaymentIntentId = paymentIntentId;
    if (receiptUrl) updateData.stripeReceiptUrl = receiptUrl;
    
    const [updated] = await db.update(payments)
      .set(updateData)
      .where(eq(payments.stripeSessionId, sessionId))
      .returning();
    return updated;
  }

  async getPaymentBySessionId(sessionId: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.stripeSessionId, sessionId));
    return payment;
  }

  async getPayments(options?: { orderId?: string; startDate?: Date; endDate?: Date }): Promise<Payment[]> {
    let query = db.select().from(payments);
    const conditions: any[] = [];
    
    if (options?.orderId) conditions.push(eq(payments.orderId, options.orderId));
    if (options?.startDate) conditions.push(gte(payments.createdAt, options.startDate));
    if (options?.endDate) conditions.push(lte(payments.createdAt, options.endDate));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    return query.orderBy(desc(payments.createdAt));
  }

  async getPaymentStats(): Promise<{ totalPayments: number; totalAmount: number; completedCount: number }> {
    const allPayments = await db.select().from(payments).where(eq(payments.status, 'completed'));
    const totalAmount = allPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    return {
      totalPayments: allPayments.length,
      totalAmount,
      completedCount: allPayments.length
    };
  }

  async getProofs(orderId: string): Promise<Proof[]> {
    return db.select().from(proofs).where(eq(proofs.orderId, orderId)).orderBy(desc(proofs.createdAt));
  }

  async getProof(id: string): Promise<Proof | undefined> {
    const [proof] = await db.select().from(proofs).where(eq(proofs.id, id));
    return proof;
  }

  async getProofByToken(token: string): Promise<Proof | undefined> {
    const [proof] = await db.select().from(proofs).where(eq(proofs.proofToken, token));
    return proof;
  }

  async createProof(proof: InsertProof): Promise<Proof> {
    const [created] = await db.insert(proofs).values(proof).returning();
    return created;
  }

  async updateProof(id: string, updates: Partial<InsertProof>): Promise<Proof | undefined> {
    const [updated] = await db.update(proofs)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(proofs.id, id))
      .returning();
    return updated;
  }

  async deleteProof(id: string): Promise<boolean> {
    await db.delete(proofItems).where(eq(proofItems.proofId, id));
    const result = await db.delete(proofs).where(eq(proofs.id, id));
    return result.rowCount !== null && result.rowCount > 0;
  }

  async getProofItems(proofId: string): Promise<ProofItem[]> {
    return db.select().from(proofItems).where(eq(proofItems.proofId, proofId)).orderBy(proofItems.sortOrder);
  }

  async createProofItem(item: InsertProofItem): Promise<ProofItem> {
    const [created] = await db.insert(proofItems).values(item).returning();
    return created;
  }

  async deleteProofItem(id: string): Promise<boolean> {
    const result = await db.delete(proofItems).where(eq(proofItems.id, id));
    return result.rowCount !== null && result.rowCount > 0;
  }

  // Customer pricing
  async getCustomerPricingList(): Promise<CustomerPricing[]> {
    return db.select().from(customerPricing).orderBy(desc(customerPricing.createdAt));
  }

  async getCustomerPricing(userId: string): Promise<CustomerPricing | undefined> {
    const [pricing] = await db.select().from(customerPricing).where(eq(customerPricing.userId, userId));
    return pricing;
  }

  async getCustomerPricingById(id: string): Promise<CustomerPricing | undefined> {
    const [pricing] = await db.select().from(customerPricing).where(eq(customerPricing.id, id));
    return pricing;
  }

  async createCustomerPricing(pricing: InsertCustomerPricing): Promise<CustomerPricing> {
    const [created] = await db.insert(customerPricing).values(pricing).returning();
    return created;
  }

  async updateCustomerPricing(id: string, updates: Partial<InsertCustomerPricing>): Promise<CustomerPricing | undefined> {
    const [updated] = await db.update(customerPricing)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(customerPricing.id, id))
      .returning();
    return updated;
  }

  async deleteCustomerPricing(id: string): Promise<boolean> {
    const result = await db.delete(customerPricing).where(eq(customerPricing.id, id));
    return result.rowCount !== null && result.rowCount > 0;
  }

  async getLeads(): Promise<Lead[]> {
    return db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  async createLead(lead: InsertLead): Promise<Lead> {
    const [result] = await db.insert(leads).values(lead)
      .onConflictDoUpdate({
        target: leads.email,
        set: { name: lead.name, phone: lead.phone, organization: lead.organization, createdAt: new Date() },
      })
      .returning();
    return result;
  }

  async deleteLead(id: number): Promise<boolean> {
    const result = await db.delete(leads).where(eq(leads.id, id));
    return result.rowCount !== null && result.rowCount > 0;
  }
}

export const storage = new DatabaseStorage();
