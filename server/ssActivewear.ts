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

const CATEGORY_MAPPING: Record<string, { name: string; slug: string; icon: string; keywords: string[] }> = {
  "t-shirts": {
    name: "T-Shirts",
    slug: "t-shirts",
    icon: "Shirt",
    keywords: ["tee", "t-shirt", "short sleeve", "crew neck tee"],
  },
  "long-sleeves": {
    name: "Long Sleeves",
    slug: "long-sleeves",
    icon: "Shirt",
    keywords: ["long sleeve", "ls tee"],
  },
  "tank-tops": {
    name: "Tank Tops",
    slug: "tank-tops",
    icon: "Shirt",
    keywords: ["tank", "sleeveless", "muscle"],
  },
  "hoodies": {
    name: "Hoodies",
    slug: "hoodies",
    icon: "Shirt",
    keywords: ["hoodie", "hooded", "pullover hood", "zip hood"],
  },
  "sweatshirts": {
    name: "Sweatshirts & Crews",
    slug: "sweatshirts",
    icon: "Shirt",
    keywords: ["sweatshirt", "crewneck", "crew sweat", "fleece crew"],
  },
  "pants": {
    name: "Pants & Joggers",
    slug: "pants",
    icon: "Shirt",
    keywords: ["pant", "jogger", "sweatpant"],
  },
  "shorts": {
    name: "Shorts",
    slug: "shorts",
    icon: "Shirt",
    keywords: ["short", "gym short", "athletic short"],
  },
  "jackets": {
    name: "Jackets & Outerwear",
    slug: "jackets",
    icon: "Shirt",
    keywords: ["jacket", "windbreaker", "coach", "bomber", "outerwear"],
  },
  "bags": {
    name: "Bags & Totes",
    slug: "bags",
    icon: "ShoppingBag",
    keywords: ["bag", "tote", "backpack", "duffle", "drawstring"],
  },
  "hats": {
    name: "Hats & Caps",
    slug: "hats",
    icon: "HardHat",
    keywords: ["hat", "cap", "beanie", "visor", "trucker"],
  },
  "youth": {
    name: "Youth Apparel",
    slug: "youth",
    icon: "Baby",
    keywords: ["youth", "kids", "children", "toddler", "infant"],
  },
  "polos": {
    name: "Polos",
    slug: "polos",
    icon: "Shirt",
    keywords: ["polo", "golf shirt"],
  },
};

function categorizeProduct(styleName: string, brandName: string): string {
  const searchText = `${styleName} ${brandName}`.toLowerCase();
  
  for (const [categorySlug, config] of Object.entries(CATEGORY_MAPPING)) {
    for (const keyword of config.keywords) {
      if (searchText.includes(keyword.toLowerCase())) {
        return categorySlug;
      }
    }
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
        const categorySlug = categorizeProduct(style.styleName, style.brandName);
        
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
