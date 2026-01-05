import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_HOODIES = [
  "4719",
  "1567",
  "19500",
  "18500",
  "SS4500",
  "PRM4500",
  "P170",
  "18600",
  "996MR",
  "320",
  "S700",
  "3739",
  "IND4000",
  "SS4500Z",
  "OG700",
  "3719",
];

async function setupCuratedHoodies() {
  const [hoodiesCategory] = await db.select().from(productCategories).where(eq(productCategories.slug, 'hoodies'));
  
  if (!hoodiesCategory) {
    console.log("Hoodies category not found!");
    process.exit(1);
  }
  
  console.log(`Found Hoodies category: ${hoodiesCategory.id}`);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ 
      isApprovedForWholesale: false,
      wholesaleDisplayOrder: null 
    })
    .where(eq(supplierProducts.categoryId, hoodiesCategory.id));
  console.log(`Cleared existing Hoodies approvals`);
  
  const notFound: string[] = [];
  let order = 1;
  
  for (const styleNum of CURATED_HOODIES) {
    const product = allProducts.find(p => 
      p.styleName?.toUpperCase() === styleNum.toUpperCase()
    );
    
    if (product) {
      await db.update(supplierProducts)
        .set({ 
          isApprovedForWholesale: true,
          categoryId: hoodiesCategory.id,
          wholesaleDisplayOrder: order
        })
        .where(eq(supplierProducts.id, product.id));
      console.log(`${order}. ${styleNum} -> ${product.brandName} (${product.id})`);
      order++;
    } else {
      console.log(`NOT FOUND: ${styleNum}`);
      notFound.push(styleNum);
    }
  }
  
  console.log(`\n=== Summary ===`);
  console.log(`Found: ${order - 1}`);
  console.log(`Not found: ${notFound.length}`);
  if (notFound.length > 0) {
    console.log(`Missing styles: ${notFound.join(', ')}`);
  }
}

setupCuratedHoodies()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
