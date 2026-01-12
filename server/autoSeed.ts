import { storage } from "./storage";
import { syncSSCatalog } from "./ssActivewear";
import { curatedProductsFixture, type CuratedProductData } from "./curatedProductsFixture";

// Guard to prevent concurrent seeding operations
let seedingInProgress: Promise<void> | null = null;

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

const curatedLists: { [slug: string]: string[] } = {
  "t-shirts": ["3001", "3001CVC", "3600", "3413", "5000", "1717", "64000CVC", "6210", "290", "6010", "5100", "64000", "8000", "6901", "202", "2000", "6030", "TT11", "4980", "2300", "GDH100"],
  "activewear": ["8000", "TT11", "5100", "5200", "TT31", "4120", "CE111", "4105", "5104", "200", "4104", "TT31H", "TT31W", "29MR", "695HBM", "88181P", "TT11Y", "6200", "CE10", "A401", "29LSR", "88181", "220", "1376844", "TT51", "A588", "210"],
  "long-sleeves": ["2400", "5400", "6014", "6071", "202LS", "4410", "5104", "5186", "3501", "8400", "TT11L", "6211", "29lsr", "3501cvc", "64400", "2410", "3513", "3601", "3512", "291", "210", "Tt41", "48400", "Ce10l"],
  "tank-tops": ["6008", "3480", "5200", "3480CVC", "2200", "6733", "TT11M", "1533", "9360", "6682", "8800", "3633", "5033", "3483", "6003", "8804", "8803", "2529"],
  "hoodies": ["4719", "1567", "19500", "18500", "SS4500", "PRM4500", "P170", "18600", "996MR", "320", "S700", "3739", "IND4000", "SS4500Z", "OG700", "3719"],
  "sweatshirts": ["P160", "1566", "PRM3500", "340", "18000", "GDH400", "SF000", "562MR", "3945", "F260", "3901", "4711", "3739", "209573"],
  "pants": ["SF100", "4737", "3727", "1379774", "5107", "8187", "18200", "1469", "PRM20SRT", "IND20PNT", "973MR", "RF491", "TT11SH", "IND20SRT", "7219"],
  "hats": ["112", "6606", "6006", "6245CM", "4700", "112FP", "256", "115", "5054", "2050", "SP12", "1501KC", "168", "HTA", "112FPR", "CB400", "258", "X210B", "146R", "3523"],
  "other": ["8808", "FT001", "RP150", "RP137", "T18", "CNM", "BE258", "3339", "JS130-132", "SP07", "8110"],
};

const preferredBrands = ["BELLA + CANVAS", "Gildan", "Next Level", "Comfort Colors", "Hanes", "ComfortWash by Hanes", "Augusta Sportswear", "Bayside", "C2 Sport"];

export async function autoSeedCuratedProducts(): Promise<void> {
  // If seeding is already in progress, wait for it to complete
  if (seedingInProgress) {
    console.log('[AutoSeed] Seeding already in progress, waiting...');
    return seedingInProgress;
  }
  
  // Start seeding and store the promise
  seedingInProgress = doAutoSeed();
  
  try {
    await seedingInProgress;
  } finally {
    seedingInProgress = null;
  }
}

async function doAutoSeed(): Promise<void> {
  const REQUIRED_PRODUCT_COUNT = 200; // Minimum products needed for valid catalog
  
  try {
    // Check current curated products count
    const curatedProducts = await storage.getSupplierProducts({ approvedForWholesale: true });
    const categorizedProducts = curatedProducts.filter(p => p.categoryId != null);
    
    console.log(`[AutoSeed] Found ${categorizedProducts.length} curated products with categories.`);
    
    // If we have enough properly categorized products, skip seeding
    if (categorizedProducts.length >= REQUIRED_PRODUCT_COUNT) {
      console.log(`[AutoSeed] Catalog complete (${categorizedProducts.length} products). Skipping seed.`);
      return;
    }
    
    console.log(`[AutoSeed] Catalog incomplete (${categorizedProducts.length} < ${REQUIRED_PRODUCT_COUNT}). Reseeding...`);
    
    // Clear ALL existing supplier products to start fresh
    const allProducts = await storage.getSupplierProducts({});
    if (allProducts.length > 0) {
      console.log(`[AutoSeed] Clearing ${allProducts.length} old products...`);
      for (const p of allProducts) {
        try {
          await storage.deleteSupplierProduct(p.id);
        } catch (e) {
          // Ignore delete errors
        }
      }
    }
    
    // Seed from fixture (includes category creation)
    console.log('[AutoSeed] Seeding from fixture data...');
    const result = await seedFromFixture();
    
    if (result.success) {
      console.log(`[AutoSeed] SUCCESS! Added ${result.productsAdded} curated products.`);
    } else {
      console.error(`[AutoSeed] FAILED! Added ${result.productsAdded}, errors: ${result.errors.length}`);
      if (result.errors.length > 0) {
        console.error('[AutoSeed] First 5 errors:', result.errors.slice(0, 5));
      }
    }
  } catch (error: any) {
    console.error('[AutoSeed] Error during automatic seeding:', error.message);
  }
}

export async function seedFromFixture(): Promise<{ success: boolean; productsAdded: number; skipped: number; errors: string[] }> {
  const errors: string[] = [];
  let productsAdded = 0;
  let skipped = 0;
  
  try {
    console.log('[FixtureSeed] Seeding from hardcoded fixture data...');
    
    const existingCategories = await storage.getProductCategories();
    const existingSlugs = new Set(existingCategories.map(c => c.slug));
    
    for (const catDef of categoryDefinitions) {
      if (!existingSlugs.has(catDef.slug)) {
        await storage.createProductCategory({
          name: catDef.name,
          slug: catDef.slug,
          displayOrder: catDef.displayOrder,
          icon: catDef.icon,
          isActive: true,
        });
        console.log(`[FixtureSeed] Created category: ${catDef.name}`);
      }
    }
    
    const categories = await storage.getProductCategories();
    const categoryMap = new Map(categories.map(c => [c.slug, c]));
    const categoryProductCounts: { [slug: string]: number } = {};
    
    for (const slug of categoryDefinitions.map(c => c.slug)) {
      categoryProductCounts[slug] = 0;
    }
    
    const existingProducts = await storage.getSupplierProducts();
    const existingStyleNames = new Set(existingProducts.map(p => p.styleName?.toUpperCase().trim()));
    const existingSupplierIds = new Set(existingProducts.map(p => p.supplierStyleId?.toString()));
    
    for (const item of curatedProductsFixture) {
      const styleNameKey = item.styleName.toUpperCase().trim();
      if (existingStyleNames.has(styleNameKey) || existingSupplierIds.has(item.supplierStyleId)) {
        skipped++;
        continue;
      }
      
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
          categoryId: category.id,
          manualCategoryId: category.id,
          isApprovedForWholesale: true,
          wholesaleDisplayOrder: displayOrder,
          source: "ss-activewear",
          title: `${item.brandName} ${item.styleName}`,
        });
        productsAdded++;
      } catch (err: any) {
        errors.push(`Failed to add ${item.styleName}: ${err.message}`);
      }
    }
    
    const allProcessed = productsAdded + skipped === curatedProductsFixture.length;
    const success = errors.length === 0 && (productsAdded > 0 || allProcessed);
    console.log(`[FixtureSeed] Complete! Added ${productsAdded}, skipped ${skipped} existing products.`);
    if (errors.length > 0) {
      console.log(`[FixtureSeed] Encountered ${errors.length} errors.`);
    }
    return { success, productsAdded, skipped, errors };
  } catch (error: any) {
    console.error('[FixtureSeed] Error:', error.message);
    return { success: false, productsAdded, skipped, errors: [...errors, error.message] };
  }
}
