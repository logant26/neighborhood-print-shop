import { db } from "../server/db";
import { supplierProducts, productCategories } from "../shared/schema";
import { eq } from "drizzle-orm";

async function main() {
  const styleNumbers = [
    "2400", "5400", "6014", "6071", "202LS", "4410", "5104", "5186",
    "3501", "8400", "TT11L", "6211", "29lsr", "3501cvc", "64400", "2410",
    "3513", "3601", "3512", "291", "210", "Tt41", "48400", "Ce10l"
  ];
  
  const uniqueStyles = [...new Set(styleNumbers.map(s => s.toUpperCase()))];
  
  const preferredBrands = [
    "BELLA + CANVAS", "Gildan", "Next Level", "Comfort Colors", "Hanes", 
    "ComfortWash by Hanes", "Augusta Sportswear", "Bayside", "C2 Sport"
  ];
  
  const [longSleeveCategory] = await db.select().from(productCategories).where(eq(productCategories.slug, "long-sleeves"));
  if (!longSleeveCategory) {
    console.log("Long-sleeves category not found!");
    process.exit(1);
  }
  console.log("Found Long-sleeves category:", longSleeveCategory.id);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ wholesaleDisplayOrder: null, isApprovedForWholesale: false })
    .where(eq(supplierProducts.categoryId, longSleeveCategory.id));
  console.log("Cleared existing Long-sleeves approvals");
  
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
        categoryId: longSleeveCategory.id,
        manualCategoryId: longSleeveCategory.id,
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
