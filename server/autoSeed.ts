import { storage } from "./storage";
import { curatedProductsFixture } from "./curatedProductsFixture";
import { db } from "./db";
import { retailProducts } from "@shared/schema";
import { sql } from "drizzle-orm";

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
