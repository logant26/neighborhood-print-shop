import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql, isNull, isNotNull } from 'drizzle-orm';

const CURATED_PRODUCTS: Record<string, string[]> = {
  'youth': [
    "5000B", "18000B", "2000B", "3413Y", "64000B", "5200", "PRM1500Y", "6101",
    "TT11Y", "3001CVC", "3001Y", "3310", "2225", "6201", "TT11YL", "3312",
    "9018", "235", "5400B", "8000B", "18500B", "SS4001Y", "320Y", "P360",
    "48400Y", "4850", "2296", "SF500B"
  ],
  'activewear': [
    "8000", "TT11", "5100", "5200", "TT31", "4120", "CE111", "4105", "5104",
    "200", "4104", "TT31H", "TT31W", "29MR", "695HBM", "88181P", "TT11Y",
    "6200", "CE10", "A401", "29LSR", "88181", "220", "1376844", "TT51", "A588", "210", "Augusta Sportswear:1567"
  ],
  't-shirts': [
    "3001", "3001CVC", "3600", "3413", "5000", "1717", "64000CVC", "6210",
    "290", "6010", "5100", "64000", "8000", "LAT:6901", "202", "BELLA + CANVAS:2000", "6030",
    "TT11", "4980", "Gildan:2300", "SHGD", "GDH100"
  ],
  'hoodies': [
    "4719", "1567", "19500", "18500", "SS4500", "PRM4500", "P170", "18600",
    "996MR", "320", "S700", "3739", "IND4000", "SS4500Z", "OG700", "3719", "Boxercraft:T18"
  ],
  'sweatshirts': [
    "P160", "1566", "PRM3500", "340", "18000", "GDH400", "SF000", "562MR",
    "3945", "F260", "3901", "4711", "BELLA + CANVAS:3739", "209573"
  ],
  'long-sleeves': [
    "2400", "5400", "6014", "6071", "202LS", "4410", "5104", "5186",
    "3501", "8400", "TT11L", "6211", "29LSR", "3501CVC", "64400", "Gildan:2410",
    "3513", "3601", "3512", "291", "210", "TT41", "48400", "CE10L", "Colortone:2000", "Colortone:2300"
  ],
  'tank-tops': [
    "6008", "3480", "5200", "3480CVC", "2200", "6733", "TT11M", "1533",
    "9360", "6682", "8800", "3633", "5033", "3483", "BELLA + CANVAS:6003", "8804", "8803", "2529"
  ],
  'polos': [
    "A230", "Gildan:8800", "88181", "TT51", "88181P", "TT51W", "A431", "DG20W",
    "100", "500", "41800", "A430", "1370399", "054X", "78181", "64800"
  ],
  'jackets': [
    "A570", "4HM700", "212478", "CE700", "EXP54LWZ", "88205", "5324",
    "CO200", "6500", "DG793", "78190"
  ],
  'hats': [
    "112", "6606", "YP Classics:6006", "6245CM", "4700", "112FP", "256", "115", "5054",
    "2050", "SP12", "1501KC", "168", "HTA", "112FPR", "CB400", "Richardson:258",
    "X210B", "146R", "3523"
  ],
  'bags': [
    "1384673", "QTBG", "8502", "Q611", "Q800", "Q600", "9210560DM", "8868",
    "Liberty Bags:8805", "Q1300", "OAD108", "1378413", "8872", "8871"
  ],
  'pants': [
    "SF100", "4737", "3727", "1379774", "5107", "8187", "18200", "1469",
    "PRM20SRT", "IND20PNT", "973MR", "RF491", "TT11SH", "IND20SRT", "7219", "LS16006"
  ],
  'other': [
    "8808", "FT001", "RP150", "RP137", "T18", "CNM", "BE258", "3339",
    "JS130-132", "SP07", "8110"
  ]
};

async function resetAllCategories() {
  console.log("=== Resetting All Categories to Curated Products Only ===\n");

  const categories = await db.select().from(productCategories);
  console.log(`Found ${categories.length} categories\n`);

  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}\n`);

  console.log("Step 1: Clearing ALL category assignments and approvals...");
  await db.update(supplierProducts)
    .set({ 
      categoryId: null,
      manualCategoryId: null,
      isApprovedForWholesale: false,
      wholesaleDisplayOrder: null 
    });
  console.log("All products cleared.\n");

  const summary: { category: string; found: number; notFound: string[] }[] = [];

  for (const [slug, styles] of Object.entries(CURATED_PRODUCTS)) {
    const category = categories.find(c => c.slug === slug);
    if (!category) {
      console.log(`WARNING: Category '${slug}' not found!`);
      continue;
    }

    console.log(`\n--- ${category.name} (${slug}) ---`);
    const notFound: string[] = [];
    let order = 1;

    for (const styleSpec of styles) {
      let targetBrand: string | null = null;
      let styleNum = styleSpec;
      
      // Check for "Brand:StyleName" format
      if (styleSpec.includes(':')) {
        const [brand, style] = styleSpec.split(':');
        targetBrand = brand;
        styleNum = style;
      }
      
      // Find all matching products by styleName
      const matches = allProducts.filter(p => 
        p.styleName?.toUpperCase() === styleNum.toUpperCase()
      );
      
      // If a specific brand is requested, filter to that brand
      let product = matches[0];
      if (targetBrand && matches.length > 0) {
        const brandMatch = matches.find(p => p.brandName?.toUpperCase() === targetBrand?.toUpperCase());
        if (brandMatch) {
          product = brandMatch;
        }
      } else if (matches.length > 1) {
        // If multiple matches with no specific brand, prefer LAT over Augusta Sportswear for 6901
        const latProduct = matches.find(p => p.brandName === 'LAT');
        if (latProduct) {
          product = latProduct;
        }
      }
      
      if (product) {
        await db.update(supplierProducts)
          .set({ 
            isApprovedForWholesale: true,
            categoryId: category.id,
            manualCategoryId: category.id,
            wholesaleDisplayOrder: order
          })
          .where(eq(supplierProducts.id, product.id));
        console.log(`  ${order}. ${styleNum} -> ${product.brandName}`);
        order++;
      } else {
        console.log(`  NOT FOUND: ${styleNum}`);
        notFound.push(styleNum);
      }
    }

    summary.push({
      category: category.name,
      found: order - 1,
      notFound
    });
  }

  console.log("\n\n========== SUMMARY ==========\n");
  let totalFound = 0;
  let totalMissing = 0;

  for (const s of summary) {
    console.log(`${s.category}: ${s.found} products`);
    if (s.notFound.length > 0) {
      console.log(`  Missing: ${s.notFound.join(', ')}`);
    }
    totalFound += s.found;
    totalMissing += s.notFound.length;
  }

  console.log(`\nTotal approved products: ${totalFound}`);
  console.log(`Total missing styles: ${totalMissing}`);
}

resetAllCategories()
  .then(() => {
    console.log("\nDone!");
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
