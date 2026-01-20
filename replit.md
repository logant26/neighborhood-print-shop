# Neighborhood Print Shop

## Overview

This is a custom apparel e-commerce platform for "Neighborhood Print Shop" - a screen printing and embroidery business. The platform supports three distinct customer paths:

1. **Wholesale Orders** - Bulk custom apparel orders with a step-by-step order builder and quote calculator
2. **Retail Shop** - Curated pre-designed products ready to purchase
3. **Custom Stores** - Fundraising store creation for organizations

All proceeds support Home Front ministries' Gospel education and training programs.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state, React useState for local state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom theme configuration and CSS variables for theming (light/dark mode support)
- **Build Tool**: Vite with custom plugins for Replit integration

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Server**: Node.js with HTTP server supporting both API routes and static file serving
- **Development**: Vite dev server with HMR integration for client-side development
- **Production**: ESBuild bundles server code, Vite builds client assets

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Database**: PostgreSQL (requires DATABASE_URL environment variable)
- **Schema Location**: `shared/schema.ts` for main schema, `shared/models/auth.ts` for auth-related tables
- **Migrations**: Drizzle Kit with output to `./migrations` directory

### Authentication
- **Strategy**: Replit Auth via OpenID Connect (OIDC)
- **Session Storage**: PostgreSQL-backed sessions using connect-pg-simple
- **Passport Integration**: passport with openid-client strategy
- **User Management**: Automatic user upsert on authentication

### Project Structure
```
├── client/src/          # React frontend application
│   ├── components/      # Reusable UI components
│   ├── pages/           # Route page components
│   ├── hooks/           # Custom React hooks
│   └── lib/             # Utilities and configuration
├── server/              # Express backend
│   ├── replit_integrations/  # Replit-specific auth integration
│   └── routes.ts        # API route definitions
├── shared/              # Shared types and schemas
│   ├── schema.ts        # Drizzle database schema
│   └── models/          # Domain-specific models
└── migrations/          # Database migrations
```

### Key Design Patterns
- **Monorepo Structure**: Client and server code colocated with shared types
- **Path Aliases**: `@/` for client source, `@shared/` for shared modules
- **Component Examples**: Each custom component has an example file in `components/examples/`
- **Storage Interface**: Abstract IStorage interface for data access layer (currently MemStorage, easily swappable to DB)

### Email Service
- **Provider**: Resend (`server/emailService.ts`)
- **From Address**: onboarding@resend.dev (staging); needs verified domain for production
- **Admin Notifications**: Sent to support@neighborhoodclt.com for new orders
- **Customer Emails**: Order confirmations with tracking links
- **Templates**: HTML email templates for admin_new_order, order_confirmation, quote_ready
- **Error Handling**: Non-blocking async (fire-and-forget) to avoid request delays

## Recent Changes

### January 20, 2026
- Fixed product descriptions not showing in OrderBuilder:
  - ProductDetail API was returning description correctly but OrderBuilder was using selectedProduct (from list) instead of productDetail.product
  - Updated description display to use productDetail?.product?.description with fallback to selectedProduct.description
  - Added syncProductDescriptions() to startup sequence to auto-sync missing descriptions from S&S API
- Fixed size upcharges not calculating for 2XL/3XL+ sizes:
  - S&S Activewear uses different size formats (XXL, 3X) vs our SIZE_UPCHARGES keys (2XL, 3XL)
  - Added normalizeSizeForUpcharge() function to handle: XXL->2XL, 3X->3XL, XXXL->3XL, etc.
  - Size upcharges now correctly apply: 2XL=$2.50, 3XL=$3.50, 4XL=$4.50, 5XL=$5.50, 6XL=$6.50
- Technical note: Product list query includes descriptions, but productDetail query has the freshest data

### January 15, 2026
- Added Progressive Web App (PWA) support:
  - manifest.json with app icons (72-512px) for installability
  - Service worker (sw.js) for app shell caching
  - Apple touch icon and mobile web app meta tags
  - Theme color and standalone display mode
- Mobile optimization for admin dashboard:
  - Responsive headers with smaller text/padding on mobile
  - StatusTimeline horizontal scroll with min-width constraint
  - Tables wrapped in overflow-x containers for horizontal scroll
  - Stats cards with single column on mobile, responsive grid
  - TabsList with 2-column mobile / 4-column desktop layout
  - Buttons full-width on mobile, inline on desktop
  - All admin pages updated: Dashboard, Orders, Calendar, Retail, Pricing, Coupons

### January 14, 2026
- Added embroidery as third decoration method:
  - New `calculateEmbroideryCostPerPiece` function with stitch count tiers (up-to-7k, 7k-12k, 12k-20k)
  - Quantity-based pricing tiers (1-11, 12-24, 25-49, etc.)
  - Decoration method selector in OrderBuilder step 4 (Screen Print, Digital DTF, Embroidery)
  - stitchCount field in design uploads for per-design stitch specification
  - Auto-selection only applies between screen/DTF - embroidery never auto-overridden
  - Order summary shows stitch count when embroidery selected, color count otherwise
  - QuoteCalculator badge differentiates all three methods clearly
- Implemented abandoned cart recovery system:
  - Database table `abandoned_carts` for storing incomplete orders (customerName, customerEmail, cartData JSON)
  - Automatic cart saving when user uploads artwork but doesn't complete checkout
  - Recovery email sent 24 hours after abandonment
  - Cart marked as recovered when order/quote successfully submitted
  - Email template with link to resume order at `/wholesale`
- Modified Quote PDF generation:
  - Removed "Handling & Production" and "Shop Overhead" line items from customer quotes
  - Changed payment terms from "50% deposit" to "100% due before production"
- Enhanced OrderBuilder workflow from 6 to 7 steps:
  - New Step 1: Customer contact info (name and email required)
  - Flow: Contact -> Category -> Garment -> Design -> Quantity -> Preview -> Review
  - Customer name/email now displayed on generated quotes
- Added visual order progress timeline to customer order tracking page

### January 13, 2026
- Implemented Resend email integration for order notifications:
  - Admin notifications sent to support@neighborhoodclt.com for both wholesale orders and checkout orders
  - Customer confirmation emails with order number and tracking link
  - Professional HTML email templates with company branding
  - Non-blocking async email sending to avoid request delays
- Added Open Graph meta tags to index.html for improved social sharing preview

### January 9, 2026
- Added coupon/discount code system:
  - Database table `coupons` supporting percentage and fixed amount discounts
  - Fields: code (unique, uppercase), discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, usageCount, isActive, startsAt, expiresAt
  - Admin UI at `/admin/coupons` for managing coupon codes (create, edit, delete, toggle active)
  - Coupon validation API at POST `/api/coupons/validate` (checks validity, calculates discount)
  - Integration in wholesale checkout QuoteCalculator with code input field
  - Discount display in price breakdown with "You save" summary
- Added admin pricing configuration system:
  - Database table `pricingConfig` for storing markup rates, overhead fees, and quantity discounts
  - Admin UI at `/admin/pricing` for managing pricing parameters
  - Categories: markups (garment 1.35x, decoration 2x), fees (12% overhead, $1/piece handling), quantity breaks
- Enhanced production workflow in AdminOrders:
  - Visual status timeline showing order progress with 9 statuses (quote → pending_payment → paid → pending_proof → proof_sent → proof_approved → in_production → shipped → delivered)
  - Color-coded status badges with distinct icons for each stage
  - Quick customer notification feature with email draft in order details
- Created PDF quote generation system (`client/src/components/QuotePDF.tsx`):
  - Download, print, and preview buttons for generating customer quotes
  - Professional quote layout with company branding, terms & conditions
  - Integrated into OrderBuilder step 6 (Review) for customer approval before payment
- Hidden Create Store page from public navigation:
  - Removed from header/footer navigation
  - URL `/custom-stores` still accessible for testing
- Standardized contact email across site to support@neighborhoodclt.com

### January 8, 2026
- Redesigned MockupPreview component with enhanced layout:
  - Multi-view thumbnails (front/back/left/right) in left column for view navigation
  - Color variants row at bottom to switch garment colors
  - Location selection integrated into right-side panel (removed as separate step)
  - Design assignment panel in right sidebar with drag-and-drop functionality
- Added enhanced overlay controls for artwork manipulation:
  - Rotation handle (top center of artwork)
  - Delete button (X on left side)
  - Resize handle (bottom-right corner with visual indicator)
  - Draggable positioning within print zones
- Implemented canvas-based Color Erase tool:
  - Click on any color in design to make matching pixels transparent
  - Per-design erased color tracking with visual swatches
  - COLOR_TOLERANCE = 40 for pixel matching
  - Clear All button to reset erased colors
- Streamlined OrderBuilder steps:
  - Removed location selection step - now integrated into MockupPreview
  - Flow at this point: Category -> Garment -> Design Upload -> Quantity -> Preview -> Review
- Bug fixes and improvements:
  - QuoteCalculator now shows $0 when no garment is selected (instead of calculating with defaults)
  - View thumbnails now show visual differentiation (back mirrored, sides rotated)
  - First uploaded design auto-assigns to front-center location in preview step
  - Fixed left/right chest positioning (left chest = wearer's left = viewer's right)
  - Resize handle now properly updates design dimensions and syncs with pricing
  - Order summary (step 6) now displays mockup preview thumbnails for each location

### January 7, 2026
- Implemented comprehensive pricing system in `shared/pricing.ts` with:
  - Screen print tier pricing (1-6 colors, quantity-based from TDF wholesale rates)
  - DTF gang sheet calculator ($24 per 22"×48" sheet with 10% waste buffer)
  - Configurable overhead/handling fees (12% shop overhead, $1/piece handling)
- Updated OrderBuilder with print method selection (Screen vs Digital)
- Added artwork size presets (left chest, standard front, full front, custom) for DTF pricing
- Refactored QuoteCalculator to use shared pricing utilities with itemized breakdown:
  - Garments (basePrice × 1.35 markup)
  - Decoration (facility cost × 2 markup)
  - Handling & Production ($1/piece)
  - Shop overhead (12%)
  - Rush fee (25% premium when applicable)

### January 3, 2026
- Added order tracking page (`/track-order`) with order lookup by order number
- Added order confirmation page (`/order-confirmation/:orderNumber`) showing order details after checkout
- Added size chart functionality in OrderBuilder with measurements for all garment types (dialog display)
- Added quantity break pricing display showing volume discounts (5% at 25+, 10% at 50+, 15% at 100+, 20% at 250+)
- Added rush order option with 25% premium pricing and 5-7 day turnaround
- Created email notification service templates (`server/emailService.ts`) for order updates
- Added "Track Order" link to navigation
- Fixed rush order pricing integration with QuoteCalculator

### December 23, 2025
- Fixed OrderBuilder component to pass print locations as structured objects with location names and color counts
- Updated wholesale order submission flow with contact form dialog and proper API integration
- Added product seeding endpoint (`POST /api/products/seed`) to populate retail catalog with 12 sample products
- Updated Shop page to fetch products from API with auto-seeding when catalog is empty
- Connected custom stores creation form to backend API with proper mutation handling
- Added loading states and toast notifications for all form submissions

## External Dependencies

### Third-Party Services
- **Replit Auth**: OpenID Connect authentication via Replit's identity provider
- **PostgreSQL**: Primary database (provisioned through Replit)

### Key NPM Packages
- **UI Framework**: @radix-ui/* components, shadcn/ui patterns
- **Forms**: react-hook-form with @hookform/resolvers, zod validation
- **Data Fetching**: @tanstack/react-query
- **Database**: drizzle-orm, pg (PostgreSQL driver)
- **Session**: express-session, connect-pg-simple
- **Auth**: passport, openid-client

### Environment Variables Required
- `DATABASE_URL` - PostgreSQL connection string
- `SESSION_SECRET` - Secret for session encryption
- `ISSUER_URL` - OIDC issuer (defaults to Replit)
- `REPL_ID` - Replit application identifier