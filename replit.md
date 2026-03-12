# Neighborhood Print Shop

## Overview

This project is a custom apparel e-commerce platform for "Neighborhood Print Shop," supporting screen printing and embroidery services. It offers three primary customer experiences: wholesale custom apparel ordering with a guided builder and quote system, a retail shop for purchasing pre-designed products, and a facility for creating custom fundraising stores for organizations. The platform aims to generate proceeds to support Home Front ministries' Gospel education and training programs.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack React Query for server state; React useState for local state
- **UI Components**: shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS with custom theming (light/dark mode)
- **Build Tool**: Vite (with Replit integration)

### Backend
- **Framework**: Express.js with TypeScript
- **Server**: Node.js, serving API routes and static files
- **Development**: Vite dev server with HMR
- **Production**: ESBuild for server, Vite for client assets

### Data Storage
- **ORM**: Drizzle ORM (PostgreSQL dialect)
- **Database**: PostgreSQL
- **Schema**: Defined in `shared/schema.ts` and `shared/models/auth.ts`
- **Migrations**: Drizzle Kit

### Authentication
- **Strategy**: Replit Auth (OpenID Connect)
- **Session Management**: PostgreSQL-backed sessions using `connect-pg-simple`
- **Integration**: Passport with `openid-client` strategy
- **User Management**: Automatic user upsert on authentication

### Project Structure
- `client/`: React frontend
- `server/`: Express backend
- `shared/`: Shared types, schemas, and models
- `migrations/`: Database migrations

### Key Design Patterns
- **Monorepo**: Client and server colocated with shared types.
- **Path Aliases**: `@/` for client, `@shared/` for shared modules.
- **Storage Interface**: Abstract `IStorage` for data access.

### Features
- **Custom Apparel Ordering**: Step-by-step order builder, quote calculation, decoration method selection (screen print, DTF, embroidery), artwork manipulation (resize, rotate, color erase).
- **Retail Shop**: Display and purchase pre-designed products.
- **Custom Stores**: Full-featured fundraising store system. Store creation form with logo/banner uploads, brand color pickers, organization type, fundraising goals, and product selection from the full wholesale catalog. Color selection per product: organizers choose which garment colors to offer from the supplier's available colors (shown as swatches in Step 2 and Step 3); selected colors are saved to the `colors` text[] column on `custom_store_products`. Customer-facing store pages show a color dropdown alongside size/quantity selectors. Artwork upload section in Step 2 (PNG, JPG, PDF, AI, SVG up to 25MB) with per-file label, decoration type, placement, and notes. Three store page templates (Classic, Modern, Bold) selectable during setup with visual previews. Public customer-facing store pages (`/store/:slug`) with branded theming, countdown timer, fundraising progress, product shopping cart, and Stripe checkout — template-driven layout. Admin management section (`/admin/stores`) for approving/rejecting stores, editing all details including template and artwork, managing products/pricing, viewing orders and revenue. Email notifications at each lifecycle stage (submitted with artwork details, approved, closed, fulfilled). Database tables: `custom_stores` (includes `template`, `artwork_files` columns), `custom_store_products`, `custom_store_orders`.
- **Admin Dashboard**: Management of orders, pricing, coupons, custom stores, and production workflow.
- **Pricing System**: Unified pricing engine in `shared/pricing.ts` used by both frontend (QuoteCalculator, OrderBuilder) and backend (order/checkout routes via `calculateQuoteFromPricingEngine`). Covers garments with 30% markup, decoration (screen print tiers, DTF, embroidery) with 2x/1.65x markup, 9% overhead, size upcharges, shipping, and rush fees. DTF is enforced for orders under 40 pieces; 40+ compares screen vs DTF and picks cheaper. Customer-visible print size inputs (width/height in inches) drive DTF pricing directly.
- **Due Dates**: Customer Due Date (estimatedDelivery) and Production Due Date (scheduledProductionDate) on quotes. Calendar drag/drop only updates Production Due Date; Customer Due Date is manual-only. Both editable in quote editor.
- **Embedded Stripe Payments**: All three checkout flows use Stripe Payment Element (no redirects). `POST /api/wholesale/orders/:id/payment-intent`, `POST /api/retail/payment-intent`, `POST /api/stores/:slug/payment-intent` create PaymentIntents. `EmbeddedPayment` component (Dialog) wraps `<PaymentElement>` with `stripe.confirmPayment({ redirect: 'if_required' })` for in-page success. Supports Apple Pay, Google Pay, and all major payment methods. Post-3DS flow uses `/payment-complete` page. Webhook handles both `checkout.session.completed` (legacy) and `payment_intent.succeeded` (new) to update orders and send confirmation emails. Old `checkout.session` routes retained for backward compatibility.
- **Customer Portal** (`/dashboard`): Authenticated order portal with 6-step visual progress tracker (Quote → Payment → Proofing → Production → Shipped → Delivered), order detail sheet with proof viewer + inline approve/request-changes flow, Stripe invoice payment, receipt link, tracking info. "My Account" tab with editable name/phone. "Contact Us" tab. Backend: `GET /api/my-orders/:id`, `GET /api/my-orders/:id/proofs`, `POST .../proofs/:proofId/approve`, `POST .../proofs/:proofId/reject`, `PATCH /api/my-account`.
- **Order Tracking**: Customer-facing order tracking page and order confirmation.
- **Coupon System**: Percentage and fixed amount discounts with validation and usage limits.
- **Email Service**: Resend integration for order confirmations, abandoned cart recovery, and admin notifications (new orders, quotes ready).
- **PWA Support**: Manifest, service worker, and mobile optimization for installability and offline access.
- **Quote Generation**: PDF quote generation for customer approval.
- **Automated Quote→Proof→Invoice Pipeline**: Full lifecycle automation. `POST /api/wholesale/orders/:id/send-quote` generates a 90-day token, emails the customer an approval link (`/approve/quote/:token`), and transitions status to `quote_sent`. Token-based customer quote approval page (`ApproveQuote.tsx`) at `/approve/quote/:token`. On proof approval via token, system auto-generates a Stripe invoice (find/create customer → invoiceItem → invoice → finalize → send) and transitions to `invoice_sent`. Email notifications at each stage (quote sent, quote approved, quote changes requested, proof approved, proof changes requested). New order status flow: `quote` → `quote_sent` → `pending_proof` → `proof_sent` → `proof_approved` → `invoice_sent` → `paid` → `in_production` → `quality_check` → `shipped` → `delivered`.
- **Pipeline Kanban View**: AdminOrders.tsx has a List/Kanban toggle. Kanban view shows 11 status columns (New Lead through Delivered) with draggable order cards. Drop a card onto a column to update its status. Clicking a card switches to list view and expands the detail panel. Send Quote button visible on `quote` and `quote_sent` orders.
- **Admin Dashboard Redesign**: Action Items section (urgency-coded: critical=red, warning=amber, normal=blue) for unsent quotes, overdue invoices, follow-ups, and upcoming due dates. Today's Production section for in-production orders. Revenue summary (this week, this month, all time). Pipeline Snapshot with per-status order counts.
- **SEO**: Per-page meta tags, Open Graph, Twitter Cards, and JSON-LD structured data via `SEOHead` component on all 20 public pages. Server-side meta tag injection in production (`server/seo.ts` + `server/static.ts`) for social media crawler compatibility.

## External Dependencies

### Third-Party Services
- **Replit Auth**: OpenID Connect provider.
- **PostgreSQL**: Relational database.
- **Resend**: Email delivery service.

### Key NPM Packages
- `@radix-ui/*`, `shadcn/ui`: UI components.
- `react-hook-form`, `@hookform/resolvers`, `zod`: Form management and validation.
- `@tanstack/react-query`: Data fetching and caching.
- `drizzle-orm`, `pg`: ORM and PostgreSQL driver.
- `express-session`, `connect-pg-simple`: Session management.
- `passport`, `openid-client`: Authentication.

### Environment Variables
- `DATABASE_URL`
- `SESSION_SECRET`
- `ISSUER_URL`
- `REPL_ID`