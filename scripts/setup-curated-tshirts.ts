import { db } from "../server/db";
import { supplierProducts, productCategories } from "../shared/schema";
import { eq } from "drizzle-orm";

async function main() {
  const styleNumbers = [
    "3001", "3001CVC", "3600", "3413", "5000", "1717", "64000CVC", "6210",
    "290", "6010", "5100", "64000", "8000", "6901", "202", "2000", "6030",
    "TT11", "4980", "2300", "Shgd", "64000CVC", "GDH100"
  ];
  
  const uniqueStyles = [...new Set(styleNumbers.map(s => s.toUpperCase()))];
  
  const preferredBrands = [
    "BELLA + CANVAS", "Gildan", "Next Level", "Comfort Colors", "Hanes", 
    "ComfortWash by Hanes", "Augusta Sportswear", "Bayside", "C2 Sport"
  ];
  
  const [tshirtCategory] = await db.select().from(productCategories).where(eq(productCategories.slug, "t-shirts"));
  if (!tshirtCategory) {
    console.log("T-shirts category not found!");
    process.exit(1);
  }
  console.log("Found T-shirts category:", tshirtCategory.id);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ wholesaleDisplayOrder: null, isApprovedForWholesale: false })
    .where(eq(supplierProducts.categoryId, tshirtCategory.id));
  console.log("Cleared existing T-shirt approvals");
  
  let displayOrder = 1;
  const results: { style: string; found: boolean; brand?: string }[] = [];
  
  for (const styleName of uniqueStyles) {
    const matches = allProducts.filter(p => 
      p.styleName?.toUpperCase() === styleName
    );
    
    if (matches.length === 0) {
      console.log(`NOT FOUND: ${styleName}`);
      results.push({ style: styleName, found: false });
      continue;
    }
    
    let selected = matches[0];
    for (const brand of preferredBrands) {
      const match = matches.find(p => p.brandName?.toLowerCase().includes(brand.toLowerCase()));
      if (match) {
        selected = match;
        break;
      }
    }
    
    await db.update(supplierProducts)
      .set({
        categoryId: tshirtCategory.id,
        manualCategoryId: tshirtCategory.id,
        isApprovedForWholesale: true,
        wholesaleDisplayOrder: displayOrder
      })
      .where(eq(supplierProducts.id, selected.id));
    
    console.log(`${displayOrder}. ${styleName} -> ${selected.brandName} (${selected.id})`);
    results.push({ style: styleName, found: true, brand: selected.brandName || undefined });
    displayOrder++;
  }
  
  console.log("\n=== Summary ===");
  console.log(`Found: ${results.filter(r => r.found).length}`);
  console.log(`Not found: ${results.filter(r => !r.found).length}`);
  console.log("Missing styles:", results.filter(r => !r.found).map(r => r.style).join(", "));
  
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
