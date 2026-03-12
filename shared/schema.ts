import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, boolean, timestamp, jsonb, serial, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export { users, sessions } from "./models/auth";

export const orderStatusEnum = [
  "quote",           // Initial quote request / new lead
  "quote_sent",      // Quote sent to customer for approval
  "pending_proof",   // Customer approved quote; awaiting proof creation
  "proof_sent",      // Proof sent to customer for review
  "proof_approved",  // Customer approved proof
  "invoice_sent",    // Stripe invoice auto-sent after proof approval
  "paid",            // Payment received
  "in_production",   // Order is being produced
  "quality_check",   // Production complete, quality review
  "shipped",         // Order shipped / ready for pickup
  "delivered",       // Order delivered
  "cancelled",       // Order cancelled
  "pending_payment", // Legacy: Awaiting payment/deposit
] as const;
export type OrderStatus = typeof orderStatusEnum[number];

// Status configuration for UI display
export const ORDER_STATUS_CONFIG: Record<OrderStatus, { label: string; description: string; color: string }> = {
  quote: { label: "New Lead", description: "Quote request received and being reviewed", color: "bg-slate-500" },
  quote_sent: { label: "Quote Sent", description: "Quote has been sent to the customer for approval", color: "bg-yellow-500" },
  pending_proof: { label: "Pending Art/Proof", description: "Quote approved — our design team is preparing your proof", color: "bg-blue-500" },
  proof_sent: { label: "Proof Sent", description: "Proof sent to customer for review", color: "bg-purple-500" },
  proof_approved: { label: "Proof Approved", description: "Customer approved the design proof", color: "bg-indigo-500" },
  invoice_sent: { label: "Invoice Sent", description: "Invoice has been sent — awaiting payment", color: "bg-amber-500" },
  paid: { label: "Payment Received", description: "Payment confirmed — ready for production", color: "bg-green-500" },
  in_production: { label: "In Production", description: "Your order is being printed", color: "bg-cyan-500" },
  quality_check: { label: "Quality Check", description: "Final inspection before shipping", color: "bg-teal-500" },
  shipped: { label: "Shipped/Pickup", description: "Your order is on its way or ready for pickup", color: "bg-emerald-500" },
  delivered: { label: "Delivered", description: "Order has been delivered", color: "bg-green-600" },
  cancelled: { label: "Cancelled", description: "Order has been cancelled", color: "bg-red-500" },
  pending_payment: { label: "Awaiting Payment", description: "Payment or deposit required to proceed", color: "bg-amber-400" },
};

export const retailProducts = pgTable("retail_products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  sizes: text("sizes").array(),
  colors: text("colors").array(),
  inStock: boolean("in_stock").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRetailProductSchema = createInsertSchema(retailProducts, {
  price: z.coerce.string(),
}).omit({
  id: true,
  createdAt: true,
});
export type InsertRetailProduct = z.infer<typeof insertRetailProductSchema>;
export type RetailProduct = typeof retailProducts.$inferSelect;

export const wholesaleOrders = pgTable("wholesale_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderNumber: text("order_number").notNull().unique(),
  userId: varchar("user_id"),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  organizationName: text("organization_name"),
  status: text("status").notNull().default("quote"),
  garmentStyle: text("garment_style").notNull(),
  garmentColor: text("garment_color").notNull(),
  garmentCost: decimal("garment_cost", { precision: 10, scale: 2 }).notNull(),
  quantity: integer("quantity").notNull(),
  sizeBreakdown: jsonb("size_breakdown"),
  printLocations: jsonb("print_locations").notNull(),
  totalPrintColors: integer("total_print_colors").notNull(),
  laborCost: decimal("labor_cost", { precision: 10, scale: 2 }).notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  profitMargin: decimal("profit_margin", { precision: 5, scale: 2 }).notNull().default("35.00"),
  totalPrice: decimal("total_price", { precision: 10, scale: 2 }).notNull(),
  pricePerItem: decimal("price_per_item", { precision: 10, scale: 2 }).notNull(),
  isRushOrder: boolean("is_rush_order").default(false),
  rushFee: decimal("rush_fee", { precision: 10, scale: 2 }),
  depositAmount: decimal("deposit_amount", { precision: 10, scale: 2 }),
  depositPaid: boolean("deposit_paid").default(false),
  paidAmount: decimal("paid_amount", { precision: 10, scale: 2 }).default("0.00"),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paymentStatus: text("payment_status").default("unpaid"),
  lastPaymentDate: timestamp("last_payment_date"),
  proofUrl: text("proof_url"),
  proofApprovedAt: timestamp("proof_approved_at"),
  nickname: text("nickname"),
  trackingNumber: text("tracking_number"),
  trackingCarrier: text("tracking_carrier"),
  estimatedDelivery: timestamp("estimated_delivery"),
  scheduledProductionDate: timestamp("scheduled_production_date"),
  notes: text("notes"),
  quoteToken: varchar("quote_token").unique(),
  quoteTokenExpiresAt: timestamp("quote_token_expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWholesaleOrderSchema = createInsertSchema(wholesaleOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertWholesaleOrder = z.infer<typeof insertWholesaleOrderSchema>;
export type WholesaleOrder = typeof wholesaleOrders.$inferSelect;

export const orderDesignFiles = pgTable("order_design_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull(),
  fileName: text("file_name").notNull(),
  objectPath: text("object_path").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrderDesignFileSchema = createInsertSchema(orderDesignFiles).omit({
  id: true,
  createdAt: true,
});
export type InsertOrderDesignFile = z.infer<typeof insertOrderDesignFileSchema>;
export type OrderDesignFile = typeof orderDesignFiles.$inferSelect;

export const activityTypeEnum = [
  "status_change",
  "email_sent",
  "email_received",
  "artwork_requested",
  "artwork_uploaded",
  "proof_sent",
  "proof_approved",
  "proof_rejected",
  "payment_received",
  "payment_requested",
  "note_added",
  "order_created",
  "order_updated",
] as const;
export type ActivityType = typeof activityTypeEnum[number];

export const orderStatusHistory = pgTable("order_status_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull(),
  status: text("status").notNull(),
  note: text("note"),
  activityType: text("activity_type").default("status_change"),
  actorName: text("actor_name"),
  actorEmail: text("actor_email"),
  metadata: text("metadata"),
  emailId: varchar("email_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrderStatusHistorySchema = createInsertSchema(orderStatusHistory).omit({
  id: true,
  createdAt: true,
});
export type InsertOrderStatusHistory = z.infer<typeof insertOrderStatusHistorySchema>;
export type OrderStatusHistory = typeof orderStatusHistory.$inferSelect;

// Proof approvals for customer signature workflow
export const proofs = pgTable("proofs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull(),
  proofToken: varchar("proof_token").notNull().unique(),
  title: text("title"),
  instructions: text("instructions"),
  status: text("status").notNull().default("pending"),
  approvedByName: text("approved_by_name"),
  approvedByEmail: text("approved_by_email"),
  signatureDataUrl: text("signature_data_url"),
  approvedAt: timestamp("approved_at"),
  rejectedAt: timestamp("rejected_at"),
  rejectionReason: text("rejection_reason"),
  sentAt: timestamp("sent_at"),
  viewedAt: timestamp("viewed_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertProofSchema = createInsertSchema(proofs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProof = z.infer<typeof insertProofSchema>;
export type Proof = typeof proofs.$inferSelect;

// Proof mockup images
export const proofItems = pgTable("proof_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  proofId: varchar("proof_id").notNull(),
  name: text("name").notNull(),
  imageUrl: text("image_url").notNull(),
  objectPath: text("object_path"),
  notes: text("notes"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProofItemSchema = createInsertSchema(proofItems).omit({
  id: true,
  createdAt: true,
});
export type InsertProofItem = z.infer<typeof insertProofItemSchema>;
export type ProofItem = typeof proofItems.$inferSelect;

// Payment transactions table for income tracking
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull(),
  orderNumber: text("order_number").notNull(),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("usd"),
  paymentType: text("payment_type").notNull(), // 'deposit' | 'full' | 'balance'
  status: text("status").notNull().default("pending"), // 'pending' | 'completed' | 'failed' | 'refunded'
  customerEmail: text("customer_email"),
  customerName: text("customer_name"),
  stripeReceiptUrl: text("stripe_receipt_url"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
});
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

export const abandonedCarts = pgTable("abandoned_carts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  cartData: jsonb("cart_data").notNull(),
  emailSent: boolean("email_sent").default(false),
  emailSentAt: timestamp("email_sent_at"),
  recovered: boolean("recovered").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAbandonedCartSchema = createInsertSchema(abandonedCarts).omit({
  id: true,
  emailSent: true,
  emailSentAt: true,
  recovered: true,
  createdAt: true,
});
export type InsertAbandonedCart = z.infer<typeof insertAbandonedCartSchema>;
export type AbandonedCart = typeof abandonedCarts.$inferSelect;

export const customStores = pgTable("custom_stores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  logoUrl: text("logo_url"),
  bannerUrl: text("banner_url"),
  primaryColor: text("primary_color"),
  secondaryColor: text("secondary_color"),
  organizationName: text("organization_name"),
  organizationType: text("organization_type"),
  contactEmail: text("contact_email").notNull(),
  phone: text("phone"),
  fundraisingGoal: decimal("fundraising_goal", { precision: 10, scale: 2 }),
  amountRaised: decimal("amount_raised", { precision: 10, scale: 2 }).default("0"),
  status: text("status").default("pending"),
  template: text("template").default("classic"),
  artworkFiles: jsonb("artwork_files"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomStoreSchema = createInsertSchema(customStores, {
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
}).omit({
  id: true,
  createdAt: true,
});
export type InsertCustomStore = z.infer<typeof insertCustomStoreSchema>;
export type CustomStore = typeof customStores.$inferSelect;

export const customStoreProducts = pgTable("custom_store_products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storeId: varchar("store_id").notNull(),
  productName: text("product_name").notNull(),
  productDescription: text("product_description"),
  baseCost: decimal("base_cost", { precision: 10, scale: 2 }).notNull(),
  sellingPrice: decimal("selling_price", { precision: 10, scale: 2 }).notNull(),
  sizes: text("sizes").array(),
  colors: text("colors").array(),
  imageUrl: text("image_url"),
  catalogProductId: varchar("catalog_product_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomStoreProductSchema = createInsertSchema(customStoreProducts, {
  baseCost: z.coerce.string(),
  sellingPrice: z.coerce.string(),
}).omit({
  id: true,
  createdAt: true,
});
export type InsertCustomStoreProduct = z.infer<typeof insertCustomStoreProductSchema>;
export type CustomStoreProduct = typeof customStoreProducts.$inferSelect;

export const customStoreOrders = pgTable("custom_store_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storeId: varchar("store_id").notNull(),
  orderNumber: text("order_number").notNull(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  shippingAddress: jsonb("shipping_address"),
  items: jsonb("items").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  totalPrice: decimal("total_price", { precision: 10, scale: 2 }).notNull(),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paymentStatus: text("payment_status").default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomStoreOrderSchema = createInsertSchema(customStoreOrders, {
  subtotal: z.coerce.string(),
  totalPrice: z.coerce.string(),
}).omit({
  id: true,
  createdAt: true,
});
export type InsertCustomStoreOrder = z.infer<typeof insertCustomStoreOrderSchema>;
export type CustomStoreOrder = typeof customStoreOrders.$inferSelect;

export const quoteRequestSchema = z.object({
  garmentStyle: z.string().min(1, "Garment style is required"),
  garmentColor: z.string().min(1, "Garment color is required"),
  garmentCost: z.number().positive("Garment cost must be positive"),
  quantity: z.number().int().min(12, "Minimum order is 12 pieces"),
  printLocations: z.array(z.object({
    location: z.string(),
    colors: z.number().int().min(1).max(8),
  })).min(1, "At least one print location is required"),
  contactName: z.string().min(1, "Contact name is required"),
  contactEmail: z.string().email("Valid email is required"),
  contactPhone: z.string().optional(),
  organizationName: z.string().optional(),
  notes: z.string().optional(),
  rushOrder: z.boolean().optional(),
  printMethod: z.enum(['screen', 'dtf', 'embroidery']).optional(),
  artworkWidth: z.number().optional(),
  artworkHeight: z.number().optional(),
  stitchCount: z.number().optional(),
  shippingMethod: z.enum(['standard', 'expedited', 'pickup']).optional(),
  sizeQuantities: z.record(z.string(), z.number()).optional(),
});

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

// Calendar events for production scheduling
export const calendarEvents = pgTable("calendar_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  orderId: varchar("order_id"),
  eventType: text("event_type").notNull().default("production"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  allDay: boolean("all_day").default(true),
  color: text("color"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCalendarEventSchema = createInsertSchema(calendarEvents, {
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCalendarEvent = z.infer<typeof insertCalendarEventSchema>;
export type CalendarEvent = typeof calendarEvents.$inferSelect;

// Email log for tracking customer communications
export const emailLog = pgTable("email_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id"),
  recipientEmail: text("recipient_email").notNull(),
  recipientName: text("recipient_name"),
  emailType: text("email_type").notNull(),
  subject: text("subject").notNull(),
  body: text("body"),
  status: text("status").notNull().default("pending"),
  sentAt: timestamp("sent_at"),
  sentBy: varchar("sent_by"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEmailLogSchema = createInsertSchema(emailLog).omit({
  id: true,
  createdAt: true,
});
export type InsertEmailLog = z.infer<typeof insertEmailLogSchema>;
export type EmailLog = typeof emailLog.$inferSelect;

// Customer contacts for email autocomplete
export const customers = pgTable("customers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  name: text("name"),
  company: text("company"),
  phone: text("phone"),
  notes: text("notes"),
  lastOrderAt: timestamp("last_order_at"),
  totalOrders: integer("total_orders").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCustomerSchema = createInsertSchema(customers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Customer = typeof customers.$inferSelect;

// Email templates for quick messaging
export const emailTemplates = pgTable("email_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;

// ============ SUPPLIER CATALOG SYSTEM ============

// Suppliers (S&S Activewear, SanMar, etc.)
export const suppliers = pgTable("suppliers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  apiEndpoint: text("api_endpoint"),
  isActive: boolean("is_active").default(true),
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupplierSchema = createInsertSchema(suppliers).omit({
  id: true,
  createdAt: true,
});
export type InsertSupplier = z.infer<typeof insertSupplierSchema>;
export type Supplier = typeof suppliers.$inferSelect;

// Product categories for organizing catalog
export const productCategories = pgTable("product_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  displayOrder: integer("display_order").default(0),
  icon: text("icon"),
  isActive: boolean("is_active").default(true),
});

export const insertProductCategorySchema = createInsertSchema(productCategories).omit({
  id: true,
});
export type InsertProductCategory = z.infer<typeof insertProductCategorySchema>;
export type ProductCategory = typeof productCategories.$inferSelect;

// Supplier products (style-level data from suppliers)
export const supplierProducts = pgTable("supplier_products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  supplierId: varchar("supplier_id").notNull(),
  supplierStyleId: text("supplier_style_id").notNull(),
  categoryId: varchar("category_id"),
  // Original S&S category info (source of truth from supplier)
  ssCategoryId: integer("ss_category_id"),
  ssCategoryName: text("ss_category_name"),
  // Manual admin override (takes highest precedence when set)
  manualCategoryId: varchar("manual_category_id"),
  brandName: text("brand_name"),
  styleName: text("style_name").notNull(),
  styleNumber: text("style_number").notNull(),
  description: text("description"),
  basePrice: decimal("base_price", { precision: 10, scale: 2 }),
  // Manual price override - takes highest precedence when set (for products where S&S pricing is incorrect)
  manualBasePrice: decimal("manual_base_price", { precision: 10, scale: 2 }),
  imageUrl: text("image_url"),
  thumbnailUrl: text("thumbnail_url"),
  availableColors: jsonb("available_colors"),
  availableSizes: jsonb("available_sizes"),
  isApprovedForWholesale: boolean("is_approved_for_wholesale").default(false),
  isApprovedForRetail: boolean("is_approved_for_retail").default(false),
  retailMarkup: decimal("retail_markup", { precision: 5, scale: 2 }),
  // Display order for curated category lists (lower = shown first, null = not featured)
  wholesaleDisplayOrder: integer("wholesale_display_order"),
  // Custom product fields (for non-S&S products imported via URL or manual entry)
  isCustomProduct: boolean("is_custom_product").default(false),
  sourceUrl: text("source_url"), // Original product page URL for reference
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSupplierProductSchema = createInsertSchema(supplierProducts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSupplierProduct = z.infer<typeof insertSupplierProductSchema>;
export type SupplierProduct = typeof supplierProducts.$inferSelect;

// Supplier variants (size/color SKUs with inventory and pricing)
export const supplierVariants = pgTable("supplier_variants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull(),
  supplierSku: text("supplier_sku").notNull(),
  colorName: text("color_name").notNull(),
  colorCode: text("color_code"),
  colorHexCode: text("color_hex_code"),
  colorSwatchImage: text("color_swatch_image"),
  sizeName: text("size_name").notNull(),
  sizeCode: text("size_code"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  casePrice: decimal("case_price", { precision: 10, scale: 2 }),
  caseQty: integer("case_qty"),
  inventory: integer("inventory").default(0),
  isAvailable: boolean("is_available").default(true),
  imageUrl: text("image_url"),
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupplierVariantSchema = createInsertSchema(supplierVariants).omit({
  id: true,
  createdAt: true,
});
export type InsertSupplierVariant = z.infer<typeof insertSupplierVariantSchema>;
export type SupplierVariant = typeof supplierVariants.$inferSelect;

// Pricing configuration (admin-editable)
export const pricingConfig = pgTable("pricing_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
  label: text("label").notNull(),
  description: text("description"),
  category: text("category").notNull().default("general"),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by"),
});

export const insertPricingConfigSchema = createInsertSchema(pricingConfig).omit({
  id: true,
  updatedAt: true,
});
export type InsertPricingConfig = z.infer<typeof insertPricingConfigSchema>;
export type PricingConfig = typeof pricingConfig.$inferSelect;

// Customer-specific pricing (personalized discounts)
export const customerPricing = pgTable("customer_pricing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  discountPercentage: real("discount_percentage").notNull().default(0), // e.g., 0.10 = 10% discount
  garmentMarkupOverride: real("garment_markup_override"), // Optional override for garment markup
  decorationMarkupOverride: real("decoration_markup_override"), // Optional override for decoration markup
  notes: text("notes"), // Admin notes about this customer's pricing
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by"),
});

export type InsertCustomerPricing = typeof customerPricing.$inferInsert;
export type CustomerPricing = typeof customerPricing.$inferSelect;

// Blog posts for SEO content
export const blogPosts = pgTable("blog_posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  content: text("content").notNull(),
  featuredImage: text("featured_image"),
  author: text("author").notNull().default("Neighborhood Print Shop"),
  category: text("category").notNull(),
  tags: text("tags").array(),
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  isPublished: boolean("is_published").default(true),
  publishedAt: timestamp("published_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBlogPostSchema = createInsertSchema(blogPosts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBlogPost = z.infer<typeof insertBlogPostSchema>;
export type BlogPost = typeof blogPosts.$inferSelect;

// Coupons for discounts
export const coupons = pgTable("coupons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  description: text("description"),
  discountType: text("discount_type").notNull(), // 'percentage' or 'fixed'
  discountValue: decimal("discount_value", { precision: 10, scale: 2 }).notNull(),
  minOrderAmount: decimal("min_order_amount", { precision: 10, scale: 2 }),
  maxDiscountAmount: decimal("max_discount_amount", { precision: 10, scale: 2 }),
  usageLimit: integer("usage_limit"),
  usageCount: integer("usage_count").default(0),
  isActive: boolean("is_active").default(true),
  startsAt: timestamp("starts_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  organization: text("organization"),
  source: text("source").default("order_builder"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
});
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

export const insertCouponSchema = createInsertSchema(coupons, {
  discountValue: z.coerce.string(),
  minOrderAmount: z.coerce.string().optional(),
  maxDiscountAmount: z.coerce.string().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
}).omit({
  id: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCoupon = z.infer<typeof insertCouponSchema>;
export type Coupon = typeof coupons.$inferSelect;
