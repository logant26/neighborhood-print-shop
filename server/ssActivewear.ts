import { storage } from "./storage";
import type { InsertSupplierProduct, InsertSupplierVariant, InsertProductCategory } from "@shared/schema";

const SS_API_BASE = "https://api.ssactivewear.com/v2";

interface SSCategory {
  categoryID: number;
  categoryName: string;
  parentCategoryID: number | null;
}

interface SSStyle {
  styleID: number;
  partNumber: string;
  brandName: string;
  styleName: string;
  title: string;
  description: string;
  basePrice: string;
  brandImage: string;
  styleImage: string;
  baseCategory?: string;
  categories?: string;
}

interface SSProduct {
  sku: string;
  gtin: string;
  styleID: number;
  brandName: string;
  styleName: string;
  colorName: string;
  colorCode: string;
  colorGroup: string;
  colorFamilyID: string;
  colorFamily: string;
  colorSwatchImage: string;
  colorSwatchTextColor: string;
  colorFrontImage: string;
  colorSideImage: string;
  colorBackImage: string;
  colorDirectSideImage: string;
  colorOnModelFrontImage: string;
  colorOnModelSideImage: string;
  colorOnModelBackImage: string;
  color1: string;
  color2: string;
  sizeName: string;
  sizeCode: string;
  sizeOrder: number;
  caseQty: number;
  unitWeight: number;
  mapPrice: number;
  piecePrice: number;
  dozenPrice: number;
  casePrice: number;
  salePrice: number;
  customerPrice: number;
  qty: number;
  warehouseQty: any[];
}

function getAuthHeader(): string {
  const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
  const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
  
  if (!accountNumber || !apiKey) {
    throw new Error("S&S Activewear credentials not configured");
  }
  
  const credentials = Buffer.from(`${accountNumber}:${apiKey}`).toString("base64");
  return `Basic ${credentials}`;
}

async function fetchFromSS<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${SS_API_BASE}${endpoint}`, {
    headers: {
      "Authorization": getAuthHeader(),
      "Content-Type": "application/json",
    },
  });
  
  if (!response.ok) {
    throw new Error(`S&S API error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

export async function getSSCategories(): Promise<SSCategory[]> {
  return fetchFromSS<SSCategory[]>("/categories");
}

export async function getSSStyles(): Promise<SSStyle[]> {
  return fetchFromSS<SSStyle[]>("/styles");
}

export async function getSSProducts(styleIds?: number[]): Promise<SSProduct[]> {
  let endpoint = "/products";
  if (styleIds && styleIds.length > 0) {
    endpoint += `?style=${styleIds.join(",")}`;
  }
  return fetchFromSS<SSProduct[]>(endpoint);
}

export async function getSSProductsByCategory(categoryId: number): Promise<SSProduct[]> {
  return fetchFromSS<SSProduct[]>(`/products?category=${categoryId}`);
}

// Map S&S baseCategory values to our category slugs
// These values come from the S&S API baseCategory field
const SS_BASE_CATEGORY_MAP: Record<string, string> = {
  // T-Shirts (S&S uses "T-Shirts - Premium", "T-Shirts - Core", etc.)
  "T-Shirts": "t-shirts",
  "T-Shirts - Premium": "t-shirts",
  "T-Shirts - Core": "t-shirts",
  "Short Sleeve T-Shirts": "t-shirts",
  "Pocket T-Shirts": "t-shirts",
  "Ringer T-Shirts": "t-shirts",
  // Long Sleeves
  "T-Shirts - Long Sleeve": "long-sleeves",
  "Long Sleeve T-Shirts": "long-sleeves",
  "Long Sleeves": "long-sleeves",
  "3/4 Sleeve": "long-sleeves",
  // Tank Tops
  "Tank Tops": "tank-tops",
  "Tanks": "tank-tops",
  "Muscle Tees": "tank-tops",
  "Sleeveless": "tank-tops",
  // Fleece / Hoodies / Sweatshirts (S&S uses "Fleece - Premium - Hood", "Fleece - Core - Hood", etc.)
  "Fleece - Premium - Hood": "hoodies",
  "Fleece - Core - Hood": "hoodies",
  "Hooded Sweatshirts": "hoodies",
  "Hoodies": "hoodies",
  "Fleece - Premium - Crew": "sweatshirts",
  "Fleece - Core - Crew": "sweatshirts",
  "Sweatshirts": "sweatshirts",
  "Crews": "sweatshirts",
  "Crewneck Sweatshirts": "sweatshirts",
  "Fleece": "sweatshirts",
  // Knits & Layering - usually polos or casual shirts
  "Knits & Layering": "polos",
  "Wovens": "polos", // Dress shirts, button-downs
  "Polos": "polos",
  "Golf Shirts": "polos",
  "Polo Shirts": "polos",
  // Bottoms (S&S uses "Bottoms" as a category)
  "Bottoms": "pants",
  "Pants": "pants",
  "Sweatpants": "pants",
  "Joggers": "pants",
  "Shorts": "shorts",
  "Gym Shorts": "shorts",
  "Athletic Shorts": "shorts",
  // Outerwear
  "Jackets": "jackets",
  "Outerwear": "jackets",
  "Windbreakers": "jackets",
  "Vests": "jackets",
  "Coats": "jackets",
  // Accessories
  "Headwear": "hats",
  "Caps": "hats",
  "Hats": "hats",
  "Beanies": "hats",
  "Bags": "bags",
  "Totes": "bags",
  "Backpacks": "bags",
  "Duffels": "bags",
  "Accessories": "bags", // Accessories often includes bags and misc items
  // Youth
  "Youth": "youth",
  "Infant": "youth",
  "Toddler": "youth",
  "Kids": "youth",
  "Youth T-Shirts": "youth",
  "Youth Hoodies": "youth",
};

const CATEGORY_MAPPING: Record<string, { name: string; slug: string; icon: string; keywords: string[] }> = {
  "t-shirts": {
    name: "T-Shirts",
    slug: "t-shirts",
    icon: "Shirt",
    keywords: ["tee", "t-shirt"],
  },
  "long-sleeves": {
    name: "Long Sleeves",
    slug: "long-sleeves",
    icon: "Shirt",
    keywords: ["long sleeve", "longsleeve", "ls tee", "l/s"],
  },
  "tank-tops": {
    name: "Tank Tops",
    slug: "tank-tops",
    icon: "Shirt",
    keywords: ["tank top", "tank ", "sleeveless", "muscle tee", "muscle tank"],
  },
  "hoodies": {
    name: "Hoodies",
    slug: "hoodies",
    icon: "Shirt",
    keywords: ["hoodie", "hooded sweatshirt", "pullover hood", "zip hood", "hooded pullover"],
  },
  "sweatshirts": {
    name: "Sweatshirts & Crews",
    slug: "sweatshirts",
    icon: "Shirt",
    keywords: ["sweatshirt", "crewneck sweat", "crew sweat", "fleece crew", "crew neck fleece"],
  },
  "pants": {
    name: "Pants & Joggers",
    slug: "pants",
    icon: "Shirt",
    keywords: ["pants", "joggers", "sweatpants", "jogger pant"],
  },
  "shorts": {
    name: "Shorts",
    slug: "shorts",
    icon: "Shirt",
    keywords: ["shorts", "gym shorts", "athletic shorts", "running shorts", "mesh shorts"],
  },
  "jackets": {
    name: "Jackets & Outerwear",
    slug: "jackets",
    icon: "Shirt",
    keywords: ["jacket", "windbreaker", "coach jacket", "bomber", "outerwear", "vest", "coat", "parka", "anorak"],
  },
  "bags": {
    name: "Bags & Totes",
    slug: "bags",
    icon: "ShoppingBag",
    keywords: ["bag", "tote", "backpack", "duffle", "drawstring bag", "cinch", "sack"],
  },
  "hats": {
    name: "Hats & Caps",
    slug: "hats",
    icon: "HardHat",
    keywords: ["hat", "cap", "beanie", "visor", "trucker", "snapback", "headwear", "headband"],
  },
  "youth": {
    name: "Youth Apparel",
    slug: "youth",
    icon: "Baby",
    keywords: ["youth", "kids", "children", "toddler", "infant", "baby"],
  },
  "polos": {
    name: "Polos",
    slug: "polos",
    icon: "Shirt",
    keywords: ["polo", "golf shirt", "pique"],
  },
};

function categorizeProduct(styleName: string, brandName: string, description?: string): string {
  // Include description in search since styleName is often just a product code
  const searchText = ` ${styleName} ${brandName} ${description || ""} `.toLowerCase();
  
  // PRIORITY: Known t-shirt style numbers that MUST stay in T-Shirts
  // These are popular blank t-shirt styles that should never be miscategorized
  const knownTshirtStyles = [
    // Bella+Canvas
    "3001", "3001c", "3001cvc", "3005", "3005cvc", "3006", "3413", "3413c", "3415", "3021", "3091", 
    // Comfort Colors
    "1717", "c1717", "6030", "6014",
    // Gildan
    "5000", "g500", "64000", "g640", "8000", "g800", "2000", "g200", "5000l", "5000b",
    // Next Level
    "3600", "6210", "6010", "3601", "6240", "6051", "3900", "1510",
    // Hanes
    "5250", "5280", "5180", "4980", "5170", "5370",
    // JERZEES
    "29m", "29mr", "29b", "363m", "560m", "560mr",
    // Port & Company
    "pc54", "pc55", "pc61", "pc61p", "pc099",
    // District
    "dt6000", "dt104", "dt5000",
    // Alternative
    "1070", "1070cv",
    // Augusta
    "790", "791",
  ];
  
  const styleNameLower = styleName.toLowerCase().trim();
  if (knownTshirtStyles.some(ts => styleNameLower === ts || styleNameLower.startsWith(ts))) {
    return "t-shirts";
  }
  
  // Check categories in priority order - more specific first
  // Youth detection first (can be youth t-shirts, youth hoodies, etc.)
  if (/\byouth\b|\bkids\b|\bchildren\b|\btoddler\b|\binfant\b|\bbaby\b/i.test(searchText)) {
    return "youth";
  }
  
  // Hats and bags - distinct categories
  if (/\bhat\b|\bcap\b|\bbeanie\b|\bvisor\b|\btrucker\b|\bsnapback\b|\bheadwear\b|\bheadband\b/i.test(searchText)) {
    return "hats";
  }
  
  if (/\bbag\b|\btote\b|\bbackpack\b|\bduffle\b|\bdrawstring\b|\bcinch\b|\bsack\b/i.test(searchText)) {
    return "bags";
  }
  
  // Outerwear - jackets, vests, coats
  if (/\bjacket\b|\bwindbreaker\b|\bbomber\b|\bouterwear\b|\bvest\b|\bcoat\b|\bparka\b|\banorak\b/i.test(searchText)) {
    return "jackets";
  }
  
  // Hoodies (before sweatshirts - hoodies are more specific)
  // "with hood" catches products like "jersey with hood"
  if (/\bhoodie\b|\bhooded\b|\bwith hood\b|\bhood\b/i.test(searchText)) {
    return "hoodies";
  }
  
  // Sweatshirts / crews (no hood)
  if (/\bsweatshirt\b|\bcrewneck\b|\bfleece crew\b|\bcrew sweat\b/i.test(searchText)) {
    return "sweatshirts";
  }
  
  // Polos - detect by "collar" + "placket" or "button placket" patterns
  if (/\bpolo\b|\bgolf shirt\b|\bpique\b/i.test(searchText)) {
    return "polos";
  }
  if (/\bplacket\b/i.test(searchText) && /\bcollar\b/i.test(searchText)) {
    return "polos";
  }
  if (/\bbutton placket\b|\bthree-button\b|\bthree button\b/i.test(searchText)) {
    return "polos";
  }
  
  // Tank tops (before t-shirts) - include racerback styles
  if (/\btank\b|\bsleeveless\b|\bmuscle\b|\bracerback\b|\bracer back\b/i.test(searchText)) {
    return "tank-tops";
  }
  
  // Long sleeves (before t-shirts - more specific)
  if (/\blong sleeve\b|\blongsleeve\b|\bl\/s\b|\bls tee\b|\blong-sleeve\b|\blong sleeves\b/i.test(searchText)) {
    return "long-sleeves";
  }
  
  // Pants and joggers
  if (/\bpants\b|\bpant\b|\bjoggers\b|\bjogger\b|\bsweatpants\b/i.test(searchText)) {
    return "pants";
  }
  
  // Shorts - must NOT match "short sleeve"
  if (/\bshorts\b/i.test(searchText)) {
    return "shorts";
  }
  
  // T-shirts - broadest category, check last
  // Expanded patterns to catch more t-shirts that don't explicitly say "tee"
  if (/\btee\b|\bt-shirt\b|\btshirt\b|\bshort sleeve crew\b|\bss crew\b|\bunisex crew\b|\bringspun\b|\bsoftstyle\b|\btriblend crew\b/i.test(searchText)) {
    return "t-shirts";
  }
  
  return "other";
}

export async function initializeCategories(): Promise<void> {
  const existingCategories = await storage.getProductCategories();
  if (existingCategories.length > 0) {
    console.log("Categories already initialized");
    return;
  }
  
  let order = 0;
  for (const [slug, config] of Object.entries(CATEGORY_MAPPING)) {
    await storage.createProductCategory({
      name: config.name,
      slug: config.slug,
      displayOrder: order++,
      icon: config.icon,
      isActive: true,
    });
  }
  
  await storage.createProductCategory({
    name: "Other",
    slug: "other",
    displayOrder: order,
    icon: "Package",
    isActive: true,
  });
  
  console.log("Categories initialized");
}

const POPULAR_BRANDS = [
  "Gildan",
  "Bella+Canvas", 
  "Next Level",
  "Hanes",
  "Comfort Colors",
  "Champion",
  "Port & Company",
  "Sport-Tek",
  "JERZEES",
  "Alternative",
  "District",
  "Augusta Sportswear",
];

export async function syncSSCatalog(options?: { 
  categoryFilter?: string[];
  limit?: number;
  popularOnly?: boolean;
  skipVariants?: boolean;
}): Promise<{ productsAdded: number; variantsAdded: number; errors: string[] }> {
  const errors: string[] = [];
  let productsAdded = 0;
  let variantsAdded = 0;
  
  try {
    let supplier = await storage.getSupplierByCode("ss-activewear");
    if (!supplier) {
      supplier = await storage.createSupplier({
        name: "S&S Activewear",
        code: "ss-activewear",
        apiEndpoint: SS_API_BASE,
        isActive: true,
      });
    }
    
    await initializeCategories();
    const categories = await storage.getProductCategories();
    const categoryMap = new Map(categories.map(c => [c.slug, c.id]));
    
    console.log("Fetching styles from S&S Activewear...");
    const styles = await getSSStyles();
    console.log(`Found ${styles.length} styles`);
    
    let stylesToProcess = styles;
    
    if (options?.popularOnly) {
      stylesToProcess = styles.filter(style => 
        POPULAR_BRANDS.some(brand => 
          style.brandName.toLowerCase().includes(brand.toLowerCase())
        )
      );
      console.log(`Filtered to ${stylesToProcess.length} popular brand products`);
    }
    
    if (options?.limit) {
      stylesToProcess = stylesToProcess.slice(0, options.limit);
    }
    
    console.log(`Processing ${stylesToProcess.length} styles...`);
    
    for (const style of stylesToProcess) {
      try {
        // PRIORITY: Use S&S baseCategory if available and mapped
        // Otherwise fall back to heuristic categorization
        let categorySlug: string;
        if (style.baseCategory && SS_BASE_CATEGORY_MAP[style.baseCategory]) {
          categorySlug = SS_BASE_CATEGORY_MAP[style.baseCategory];
        } else {
          // Fallback to heuristic categorization
          categorySlug = categorizeProduct(style.title || style.styleName, style.brandName, style.description);
        }
        
        if (options?.categoryFilter && !options.categoryFilter.includes(categorySlug)) {
          continue;
        }
        
        const categoryId = categoryMap.get(categorySlug) || categoryMap.get("other")!;
        
        const existingProduct = await storage.getSupplierProductByStyleId(
          supplier.id,
          style.styleID.toString()
        );
        
        if (existingProduct) {
          continue;
        }
        
        const product = await storage.createSupplierProduct({
          supplierId: supplier.id,
          supplierStyleId: style.styleID.toString(),
          categoryId,
          // Store S&S category info for future reference
          ssCategoryName: style.baseCategory || null,
          brandName: style.brandName,
          styleName: style.styleName,
          styleNumber: style.partNumber,
          description: style.description,
          basePrice: style.basePrice,
          imageUrl: style.styleImage,
          thumbnailUrl: style.brandImage,
          isApprovedForWholesale: false,
          isApprovedForRetail: false,
        });
        
        productsAdded++;
        
        if (!options?.skipVariants) {
          const products = await getSSProducts([style.styleID]);
          
          for (const variant of products) {
            try {
              await storage.createSupplierVariant({
                productId: product.id,
                supplierSku: variant.sku,
                colorName: variant.colorName,
                colorCode: variant.colorCode,
                sizeName: variant.sizeName,
                sizeCode: variant.sizeCode,
                price: variant.piecePrice?.toString() || variant.customerPrice?.toString() || "0",
                casePrice: variant.casePrice?.toString(),
                caseQty: variant.caseQty,
                inventory: variant.qty || 0,
                isAvailable: (variant.qty || 0) > 0,
                imageUrl: variant.colorFrontImage,
              });
              variantsAdded++;
            } catch (variantError: any) {
              errors.push(`Variant ${variant.sku}: ${variantError.message}`);
            }
          }
        }
        
        if (productsAdded % 50 === 0) {
          console.log(`Progress: ${productsAdded} products added...`);
        }
        
      } catch (styleError: any) {
        errors.push(`Style ${style.partNumber}: ${styleError.message}`);
      }
    }
    
    await storage.updateSupplierLastSync(supplier.id);
    
  } catch (error: any) {
    errors.push(`Sync error: ${error.message}`);
  }
  
  return { productsAdded, variantsAdded, errors };
}

export async function testSSConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const categories = await getSSCategories();
    return {
      success: true,
      message: `Connected successfully. Found ${categories.length} categories.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message,
    };
  }
}

export async function recategorizeProducts(): Promise<{ updated: number; skippedManual: number; errors: string[] }> {
  const errors: string[] = [];
  let updated = 0;
  let skippedManual = 0;
  
  try {
    const categories = await storage.getProductCategories();
    const categoryMap = new Map(categories.map(c => [c.slug, c.id]));
    
    const products = await storage.getSupplierProducts();
    
    for (const product of products) {
      try {
        // PRIORITY 1: If product has a manual category override, never change it
        if (product.manualCategoryId) {
          skippedManual++;
          continue;
        }
        
        // PRIORITY 2: Use S&S baseCategory if available and mapped
        let newCategorySlug: string | null = null;
        if (product.ssCategoryName && SS_BASE_CATEGORY_MAP[product.ssCategoryName]) {
          newCategorySlug = SS_BASE_CATEGORY_MAP[product.ssCategoryName];
        }
        
        // PRIORITY 3: Fallback to heuristic categorization
        if (!newCategorySlug) {
          newCategorySlug = categorizeProduct(
            product.styleName || "", 
            product.brandName || "", 
            product.description || ""
          );
        }
        
        const newCategoryId = categoryMap.get(newCategorySlug) || categoryMap.get("other")!;
        
        if (product.categoryId !== newCategoryId && newCategoryId) {
          await storage.updateSupplierProduct(product.id, { categoryId: newCategoryId });
          updated++;
        }
      } catch (error: any) {
        errors.push(`Product ${product.id}: ${error.message}`);
      }
    }
  } catch (error: any) {
    errors.push(`Recategorize error: ${error.message}`);
  }
  
  return { updated, skippedManual, errors };
}

// Function to fetch S&S category info and update existing products
export async function updateProductsWithSSCategories(): Promise<{ updated: number; errors: string[] }> {
  const errors: string[] = [];
  let updated = 0;
  
  try {
    console.log("Fetching styles from S&S Activewear to get category info...");
    const styles = await getSSStyles();
    console.log(`Got ${styles.length} styles from S&S`);
    
    // Create a map of styleID to baseCategory
    const styleCategoryMap = new Map<string, string>();
    for (const style of styles) {
      if (style.baseCategory) {
        styleCategoryMap.set(style.styleID.toString(), style.baseCategory);
      }
    }
    console.log(`${styleCategoryMap.size} styles have baseCategory`);
    
    const categories = await storage.getProductCategories();
    const categoryMap = new Map(categories.map(c => [c.slug, c.id]));
    
    const products = await storage.getSupplierProducts();
    console.log(`Processing ${products.length} products...`);
    
    for (const product of products) {
      try {
        // Skip if product already has manual override
        if (product.manualCategoryId) {
          continue;
        }
        
        const ssBaseCategory = styleCategoryMap.get(product.supplierStyleId);
        if (!ssBaseCategory) {
          continue; // No S&S category info available
        }
        
        // Get our category slug from S&S category
        const categorySlug = SS_BASE_CATEGORY_MAP[ssBaseCategory];
        if (!categorySlug) {
          continue; // S&S category not mapped
        }
        
        const newCategoryId = categoryMap.get(categorySlug);
        if (!newCategoryId) {
          continue;
        }
        
        // Update the product with S&S category info and new category
        if (product.ssCategoryName !== ssBaseCategory || product.categoryId !== newCategoryId) {
          await storage.updateSupplierProduct(product.id, { 
            ssCategoryName: ssBaseCategory,
            categoryId: newCategoryId 
          });
          updated++;
        }
      } catch (error: any) {
        errors.push(`Product ${product.id}: ${error.message}`);
      }
    }
    
    console.log(`Updated ${updated} products with S&S category info`);
    
  } catch (error: any) {
    errors.push(`Update error: ${error.message}`);
  }
  
  return { updated, errors };
}

// Function to update product descriptions from S&S API
export async function updateProductDescriptions(): Promise<{ updated: number; errors: string[] }> {
  const errors: string[] = [];
  let updated = 0;
  
  try {
    console.log("Fetching styles from S&S Activewear to update descriptions...");
    const styles = await getSSStyles();
    console.log(`Got ${styles.length} styles from S&S`);
    
    // Create a map of styleID to description
    const styleDescMap = new Map<string, string>();
    for (const style of styles) {
      if (style.description) {
        // Clean up HTML tags and format as plain text bullet points
        let cleanDesc = style.description
          .replace(/<ul[^>]*>/gi, '')
          .replace(/<\/ul>/gi, '')
          .replace(/<li[^>]*>/gi, '')
          .replace(/<\/li>/gi, '\n')
          .replace(/<div[^>]*>/gi, '')
          .replace(/<\/div>/gi, '\n')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<span[^>]*>/gi, '')
          .replace(/<\/span>/gi, '')
          .replace(/<strong>/gi, '')
          .replace(/<\/strong>/gi, '')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/\n\s*\n/g, '\n')
          .trim();
        
        styleDescMap.set(style.styleID.toString(), cleanDesc);
      }
    }
    console.log(`${styleDescMap.size} styles have descriptions`);
    
    const products = await storage.getSupplierProducts();
    console.log(`Processing ${products.length} products...`);
    
    for (const product of products) {
      try {
        const ssDescription = styleDescMap.get(product.supplierStyleId);
        if (!ssDescription) {
          continue;
        }
        
        // Update the product with S&S description
        if (product.description !== ssDescription) {
          await storage.updateSupplierProduct(product.id, { 
            description: ssDescription
          });
          updated++;
        }
      } catch (error: any) {
        errors.push(`Product ${product.id}: ${error.message}`);
      }
    }
    
    console.log(`Updated ${updated} products with S&S descriptions`);
    
  } catch (error: any) {
    errors.push(`Update error: ${error.message}`);
  }
  
  return { updated, errors };
}

// Function to sync colors and sizes for existing products from S&S API
export async function syncProductColors(): Promise<{ updated: number; variantsAdded: number; errors: string[] }> {
  const errors: string[] = [];
  let updated = 0;
  let variantsAdded = 0;
  
  try {
    console.log("[ColorSync] Starting color sync for all products...");
    
    const products = await storage.getSupplierProducts();
    console.log(`[ColorSync] Processing ${products.length} products...`);
    
    // Process in batches to avoid overwhelming the API
    const batchSize = 20;
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      const styleIds = batch.map(p => parseInt(p.supplierStyleId)).filter(id => !isNaN(id));
      
      if (styleIds.length === 0) continue;
      
      try {
        // Fetch variants for this batch
        const variants = await getSSProducts(styleIds);
        
        // Group variants by styleID
        const variantsByStyle = new Map<string, typeof variants>();
        for (const variant of variants) {
          const styleId = variant.styleID.toString();
          if (!variantsByStyle.has(styleId)) {
            variantsByStyle.set(styleId, []);
          }
          variantsByStyle.get(styleId)!.push(variant);
        }
        
        // Update each product in the batch
        for (const product of batch) {
          const productVariants = variantsByStyle.get(product.supplierStyleId) || [];
          
          if (productVariants.length === 0) continue;
          
          // Collect unique colors and sizes
          const colorMap = new Map<string, { name: string; code: string; image: string }>();
          const sizeSet = new Set<string>();
          
          for (const v of productVariants) {
            if (v.colorName && !colorMap.has(v.colorName)) {
              colorMap.set(v.colorName, {
                name: v.colorName,
                code: v.colorCode || '',
                image: v.colorFrontImage || ''
              });
            }
            if (v.sizeName) {
              sizeSet.add(v.sizeName);
            }
            
            // Create variant record if it doesn't exist
            const existingVariant = await storage.getSupplierVariantBySku(v.sku);
            if (!existingVariant) {
              try {
                await storage.createSupplierVariant({
                  productId: product.id,
                  supplierSku: v.sku,
                  colorName: v.colorName,
                  colorCode: v.colorCode,
                  sizeName: v.sizeName,
                  sizeCode: v.sizeCode,
                  price: v.piecePrice?.toString() || v.customerPrice?.toString() || "0",
                  casePrice: v.casePrice?.toString(),
                  caseQty: v.caseQty,
                  inventory: v.qty || 0,
                  isAvailable: (v.qty || 0) > 0,
                  imageUrl: v.colorFrontImage,
                });
                variantsAdded++;
              } catch (variantError: any) {
                // Skip duplicate key errors
                if (!variantError.message?.includes('duplicate key')) {
                  errors.push(`Variant ${v.sku}: ${variantError.message}`);
                }
              }
            }
          }
          
          // Update product with available colors and sizes
          const availableColors = Array.from(colorMap.values());
          const availableSizes = Array.from(sizeSet);
          
          if (availableColors.length > 0 || availableSizes.length > 0) {
            await storage.updateSupplierProduct(product.id, {
              availableColors: availableColors,
              availableSizes: availableSizes,
            });
            updated++;
          }
        }
        
        console.log(`[ColorSync] Processed ${Math.min(i + batchSize, products.length)}/${products.length} products...`);
        
      } catch (batchError: any) {
        errors.push(`Batch ${i}: ${batchError.message}`);
      }
    }
    
    console.log(`[ColorSync] Completed: ${updated} products updated, ${variantsAdded} variants added`);
    
  } catch (error: any) {
    errors.push(`Sync error: ${error.message}`);
  }
  
  return { updated, variantsAdded, errors };
}
