# Design Guidelines: Custom Apparel E-Commerce Platform

## Design Approach
**Reference-Based Approach** drawing from industry leaders:
- **Custom Ink/Printful**: Custom order builder patterns and quote calculators
- **Shopify/Bonobos**: Clean retail storefront aesthetics
- **Stripe Checkout**: Trusted payment flow patterns

**Key Design Principles:**
1. Dual-path clarity: Immediately distinguish wholesale custom vs. retail shopping
2. Trust and professionalism: Clean, modern aesthetic that conveys quality
3. Product showcase: Photography-first approach with ample whitespace
4. Transparent pricing: Clear cost breakdowns and quote generation

## Typography
- **Primary Font**: Inter or DM Sans (clean, professional sans-serif)
- **Headings**: 600-700 weight, sizes: text-4xl to text-6xl for heroes, text-2xl to text-3xl for sections
- **Body Text**: 400 weight, text-base to text-lg
- **UI Elements**: 500 weight, text-sm to text-base
- **Pricing/Numbers**: 600 weight for emphasis

## Layout System
**Tailwind Spacing Units**: Consistent use of 4, 6, 8, 12, 16, 20, 24, 32 for predictable rhythm
- **Section Padding**: py-16 md:py-24 for major sections
- **Component Spacing**: gap-6 to gap-8 for grids, space-y-4 for vertical stacks
- **Container**: max-w-7xl for main content, max-w-6xl for text-heavy sections

## Core Components

### Homepage
**Hero Section**: 
- Full-width split design (60/40) with large hero image showing apparel production/final products
- Left: Bold headline "Custom Apparel Made Easy" + two distinct CTAs (Start Wholesale Order / Shop Retail Store)
- Right: Hero image of printed apparel or production process
- Height: min-h-screen with proper content flow

**Dual Path Navigation**:
- Two prominent cards below hero explaining each ordering method
- Wholesale card: Icons showing bulk orders, custom designs, quantity pricing
- Retail card: Curated collection preview, fixed pricing indicator

**Features Section**: 3-column grid showcasing services (Screen Printing, Embroidery, Design Services)
**Portfolio Gallery**: Masonry grid of past work (4 columns desktop, 2 tablet, 1 mobile)
**Trust Indicators**: Client logos, testimonial cards in 2-column layout

### Wholesale Custom Order Builder
**Multi-Step Form Interface**:
- Progress indicator (Step 1 of 5 style) at top
- Step 1: Garment selection with filter sidebar (type, color, size)
- Step 2: Design upload with drag-drop zone + design-your-own option
- Step 3: Customization details (print locations checkboxes, color count selector)
- Step 4: Quantity input with dynamic price breaks table
- Step 5: Live quote display with itemized breakdown

**Quote Calculator Card**:
- Sticky sidebar showing running total
- Line items: Garment cost × quantity, Print setup, Color charges, Labor
- Profit margin indicator (internal admin view only)
- Bold total with "Request Quote" CTA

### Retail Storefront
**Product Grid**: 4 columns desktop, 3 tablet, 2 mobile with consistent card design
**Product Cards**:
- High-quality product image (square aspect ratio)
- Product name (text-lg font-semibold)
- Price (text-xl font-bold)
- Quick "Add to Cart" button overlay on hover
- Size/color indicators

**Product Detail Page**:
- 2-column layout: Image gallery left (with thumbnails), details right
- Large product images with zoom capability
- Size/color selectors as button groups
- Stock indicator
- Add to Cart CTA (large, prominent)

### Shopping Cart & Checkout
**Cart Sidebar/Page**: Line item cards with thumbnail, quantity adjuster, remove option
**Checkout Flow**: Single-page with clear sections (Contact, Shipping, Payment)
**Order Summary**: Sticky card showing subtotal, shipping, tax, total

### Admin Dashboard
**Order Management Table**: Sortable columns (Order #, Customer, Type, Status, Total, Date)
**Product Catalog Manager**: Grid view with quick-edit capabilities
**Pricing Configuration**: Form inputs for margin settings, labor rates, setup fees

## Component Library

**Buttons**:
- Primary: Solid with rounded-lg, px-6 py-3 for major CTAs
- Secondary: Outlined variant for secondary actions
- Text buttons for tertiary actions

**Cards**:
- Consistent border-radius (rounded-xl)
- Subtle shadow (shadow-sm to shadow-md on hover)
- Padding: p-6 for content cards

**Form Inputs**:
- Consistent height (h-12)
- Border with focus ring
- Label above input pattern
- Error states with text-red-600 helper text

**Navigation**:
- Top navbar: Logo left, main nav center, cart/account right
- Sticky on scroll
- Mobile: Hamburger menu with slide-out drawer

**Modals**: Centered overlays with backdrop blur for cart preview, design upload confirmation

## Images
**Required Images**:
1. **Hero Image**: High-quality photo of custom printed apparel on models or production floor (full-width, right side of split)
2. **Product Images**: Professional product photography for each retail item (square, white background)
3. **Portfolio Grid**: 8-12 showcase images of completed custom work
4. **Process Images**: Optional step-by-step visuals for how custom orders work
5. **Trust Badges**: Client logos, certification badges in footer

**Image Treatment**: Clean, professional photography with consistent lighting. White or subtle gradient backgrounds for product shots, lifestyle images for hero/marketing sections.

## Animations
**Minimal, purposeful animations**:
- Smooth transitions on hover states (transition-all duration-200)
- Cart icon shake on item add
- Progress bar fill for multi-step forms
- No scroll-triggered animations or parallax effects