import { storage } from "./storage";
import { curatedProductsFixture } from "./curatedProductsFixture";
import { db } from "./db";
import { retailProducts, blogPosts } from "@shared/schema";
import { sql } from "drizzle-orm";

const blogPostsFixture = [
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
    isPublished: true,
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
    isPublished: true,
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
    isPublished: true,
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
    isPublished: true,
  },
];

const retailProductsFixture = [
  {
    name: "Plaza Midwood University Sweatshirt",
    description: "Classic heather grey crewneck sweatshirt featuring Plaza Midwood University crest design. Charlotte, North Carolina.",
    category: "Sweatshirts",
    price: "45.00",
    imageUrl: "/products/plaza-midwood-sweatshirt.png",
    sizes: ["S", "M", "L", "XL", "2XL"],
    inStock: true,
  },
  {
    name: "South End University Sweatshirt",
    description: "Premium navy crewneck sweatshirt featuring South End University crest design. CLT NC.",
    category: "Sweatshirts",
    price: "45.00",
    imageUrl: "/products/south-end-sweatshirt.png",
    sizes: ["S", "M", "L", "XL", "2XL"],
    inStock: true,
  },
  {
    name: "Myers Park College Sweatshirt",
    description: "Classic grey crewneck sweatshirt featuring Myers Park College design in forest green.",
    category: "Sweatshirts",
    price: "45.00",
    imageUrl: "/products/myers-park-sweatshirt.png",
    sizes: ["S", "M", "L", "XL", "2XL"],
    inStock: true,
  },
];

export async function autoSeedRetailProducts(): Promise<void> {
  try {
    const existing = await db.select({ count: sql<number>`count(*)` }).from(retailProducts);
    const count = Number(existing[0]?.count || 0);
    
    if (count >= retailProductsFixture.length) {
      console.log(`[RetailSeed] Found ${count} retail products. Skipping seed.`);
      return;
    }
    
    console.log(`[RetailSeed] Found ${count} retail products. Seeding ${retailProductsFixture.length} products...`);
    
    for (const product of retailProductsFixture) {
      await db.insert(retailProducts).values(product).onConflictDoNothing();
    }
    
    console.log(`[RetailSeed] Successfully seeded retail products.`);
  } catch (error: any) {
    console.error('[RetailSeed] Error seeding retail products:', error.message);
  }
}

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

let seedingComplete = false;
let seedingInProgress: Promise<void> | null = null;

export async function autoSeedCuratedProducts(): Promise<void> {
  if (seedingComplete) {
    return;
  }
  
  if (seedingInProgress) {
    console.log('[AutoSeed] Already seeding, waiting...');
    return seedingInProgress;
  }
  
  seedingInProgress = performSeed();
  
  try {
    await seedingInProgress;
    seedingComplete = true;
  } finally {
    seedingInProgress = null;
  }
}

async function performSeed(): Promise<void> {
  try {
    const curatedCount = await getCuratedProductCount();
    console.log(`[AutoSeed] Found ${curatedCount} curated products with categories.`);
    
    if (curatedCount >= 200) {
      console.log('[AutoSeed] Catalog already complete. Skipping seed.');
      return;
    }
    
    console.log('[AutoSeed] Catalog incomplete. Starting fresh seed...');
    
    const deleted = await storage.deleteAllSupplierProducts();
    console.log(`[AutoSeed] Cleared ${deleted} old products using bulk delete.`);
    
    await ensureCategories();
    
    const result = await insertFixtureProducts();
    
    if (result.success) {
      console.log(`[AutoSeed] SUCCESS! Added ${result.productsAdded} curated products.`);
    } else {
      console.error(`[AutoSeed] FAILED! Added ${result.productsAdded}, errors: ${result.errors.length}`);
      result.errors.slice(0, 5).forEach((err, i) => {
        console.error(`[AutoSeed] Error ${i + 1}: ${err}`);
      });
    }
  } catch (error: any) {
    console.error('[AutoSeed] Error:', error.message);
    throw error;
  }
}

async function getCuratedProductCount(): Promise<number> {
  const products = await storage.getSupplierProducts({
    approvedForWholesale: true,
    requireCategory: true,
    limit: 300,
  });
  return products.length;
}

async function ensureCategories(): Promise<void> {
  const existing = await storage.getProductCategories();
  const existingSlugs = new Set(existing.map(c => c.slug));
  
  for (const cat of categoryDefinitions) {
    if (!existingSlugs.has(cat.slug)) {
      await storage.createProductCategory({
        name: cat.name,
        slug: cat.slug,
        displayOrder: cat.displayOrder,
        icon: cat.icon,
        isActive: true,
      });
      console.log(`[AutoSeed] Created category: ${cat.name}`);
    }
  }
}

async function insertFixtureProducts(): Promise<{ success: boolean; productsAdded: number; errors: string[] }> {
  const errors: string[] = [];
  let productsAdded = 0;
  
  const categories = await storage.getProductCategories();
  const categoryMap = new Map(categories.map(c => [c.slug, c]));
  const categoryProductCounts: { [slug: string]: number } = {};
  
  for (const cat of categoryDefinitions) {
    categoryProductCounts[cat.slug] = 0;
  }
  
  for (const item of curatedProductsFixture) {
    const category = categoryMap.get(item.categorySlug);
    if (!category) {
      errors.push(`Category not found: ${item.categorySlug}`);
      continue;
    }
    
    const displayOrder = ++categoryProductCounts[item.categorySlug];
    const normalizedImageUrl = item.imageUrl.startsWith("http") 
      ? item.imageUrl 
      : `https://www.ssactivewear.com/${item.imageUrl}`;
    
    try {
      await storage.createSupplierProduct({
        styleName: item.styleName,
        brandName: item.brandName,
        basePrice: item.basePrice,
        imageUrl: normalizedImageUrl,
        styleNumber: item.supplierStyleId,
        supplierStyleId: item.supplierStyleId,
        supplierId: "ss-activewear",
        categoryId: category.id,
        manualCategoryId: category.id,
        isApprovedForWholesale: true,
        wholesaleDisplayOrder: displayOrder,
      });
      productsAdded++;
    } catch (err: any) {
      const errMsg = `Failed to add ${item.styleName}: ${err.message}`;
      console.error(`[AutoSeed] ${errMsg}`);
      errors.push(errMsg);
    }
  }
  
  return { success: errors.length === 0 && productsAdded > 0, productsAdded, errors };
}

export async function seedFromFixture(): Promise<{ success: boolean; productsAdded: number; skipped: number; errors: string[] }> {
  const deleted = await storage.deleteAllSupplierProducts();
  console.log(`[FixtureSeed] Cleared ${deleted} old products.`);
  
  await ensureCategories();
  const result = await insertFixtureProducts();
  
  return { ...result, skipped: 0 };
}

// Sync brand names, descriptions, categories, prices, and style IDs from fixture to existing products
// This runs even when catalog is complete, to apply corrections
export async function syncProductBrandNames(): Promise<void> {
  try {
    console.log('[BrandSync] Syncing product data from fixture...');
    
    const categories = await storage.getProductCategories();
    const categoryMap = new Map(categories.map(c => [c.slug, c]));
    
    // Get all products to search across categories
    const allProducts = await storage.getSupplierProducts({
      approvedForWholesale: true,
      requireCategory: true,
      limit: 500,
    });
    
    let updated = 0;
    for (const item of curatedProductsFixture) {
      const targetCategory = categoryMap.get(item.categorySlug);
      if (!targetCategory) continue;
      
      // Match by supplierStyleId first (most reliable), then exact styleName
      const existing = allProducts.find(p => 
        (item.supplierStyleId && p.supplierStyleId === item.supplierStyleId) ||
        (p.styleName === item.styleName && !allProducts.some(other => other !== p && other.styleName === item.styleName))
      );
      if (!existing) continue;
      
      const needsBrandUpdate = existing.brandName !== item.brandName;
      const needsCategoryUpdate = existing.categoryId !== targetCategory.id;
      const needsPriceUpdate = item.basePrice && existing.basePrice !== item.basePrice;
      const needsStyleIdUpdate = item.supplierStyleId && existing.supplierStyleId !== item.supplierStyleId;
      
      if (needsBrandUpdate || needsCategoryUpdate || needsPriceUpdate || needsStyleIdUpdate) {
        const updates: any = {};
        if (needsBrandUpdate) updates.brandName = item.brandName;
        if (needsCategoryUpdate) {
          updates.categoryId = targetCategory.id;
          updates.manualCategoryId = targetCategory.id;
        }
        if (needsPriceUpdate) {
          updates.basePrice = item.basePrice;
          updates.manualBasePrice = item.basePrice;
        }
        if (!needsPriceUpdate && item.basePrice && !existing.basePrice && existing.manualBasePrice) {
          updates.basePrice = existing.manualBasePrice;
        }
        if (needsStyleIdUpdate) {
          updates.supplierStyleId = item.supplierStyleId;
        }
        
        await storage.updateSupplierProduct(existing.id.toString(), updates);
        
        if (needsBrandUpdate) {
          console.log(`[BrandSync] Updated ${item.styleName} brand: ${existing.brandName} -> ${item.brandName}`);
        }
        if (needsCategoryUpdate) {
          console.log(`[BrandSync] Updated ${item.styleName} category -> ${item.categorySlug}`);
        }
        if (needsPriceUpdate) {
          console.log(`[BrandSync] Updated ${item.styleName} price: ${existing.basePrice} -> ${item.basePrice}`);
        }
        if (needsStyleIdUpdate) {
          console.log(`[BrandSync] Updated ${item.styleName} styleId: ${existing.supplierStyleId} -> ${item.supplierStyleId}`);
        }
        updated++;
      }
    }
    
    console.log(`[BrandSync] Complete. Updated ${updated} products.`);
  } catch (error: any) {
    console.error('[BrandSync] Error:', error.message);
  }
}

// Sync product descriptions from S&S API for products that are missing descriptions
export async function syncProductDescriptions(): Promise<void> {
  try {
    console.log('[DescSync] Checking for products missing descriptions...');
    
    // Get all approved products
    const allProducts = await storage.getSupplierProducts({
      approvedForWholesale: true,
      requireCategory: true,
      limit: 500,
    });
    
    // Check how many are missing descriptions
    const missingDescriptions = allProducts.filter(p => !p.description || p.description.trim() === '');
    
    if (missingDescriptions.length === 0) {
      console.log('[DescSync] All products have descriptions. Skipping sync.');
      return;
    }
    
    console.log(`[DescSync] Found ${missingDescriptions.length} products missing descriptions. Fetching from S&S API...`);
    
    // Import and call the S&S description updater
    const { updateProductDescriptions } = await import("./ssActivewear");
    const result = await updateProductDescriptions();
    
    console.log(`[DescSync] Complete. Updated ${result.updated} products with descriptions.`);
    if (result.errors.length > 0) {
      console.warn(`[DescSync] Encountered ${result.errors.length} errors during sync.`);
    }
  } catch (error: any) {
    console.error('[DescSync] Error syncing descriptions:', error.message);
  }
}

export async function autoSeedBlogPosts(): Promise<void> {
  try {
    const existing = await db.select({ count: sql<number>`count(*)` }).from(blogPosts);
    const count = Number(existing[0]?.count || 0);
    
    if (count >= blogPostsFixture.length) {
      console.log(`[BlogSeed] Found ${count} blog posts. Skipping seed.`);
      return;
    }
    
    console.log(`[BlogSeed] Found ${count} blog posts. Seeding ${blogPostsFixture.length} posts...`);
    
    for (const post of blogPostsFixture) {
      try {
        await storage.createBlogPost(post);
      } catch (err: any) {
        if (err.message?.includes('duplicate') || err.code === '23505') {
          continue;
        }
        console.error(`[BlogSeed] Failed to create post "${post.slug}":`, err.message);
      }
    }
    
    console.log(`[BlogSeed] Successfully seeded blog posts.`);
  } catch (error: any) {
    console.error('[BlogSeed] Error seeding blog posts:', error.message);
  }
}
