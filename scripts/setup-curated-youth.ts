import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_YOUTH = [
  "5000B",
  "18000B",
  "2000B",
  "3413Y",
  "64000B",
  "5200",
  "PRM1500Y",
  "6101",
  "TT11Y",
  "3001CVC",
  "3001Y",
  "3310",
  "2225",
  "6201",
  "TT11YL",
  "3312",
  "9018",
  "235",
  "5400B",
  "8000B",
  "18500B",
  "SS4001Y",
  "320Y",
  "P360",
  "48400Y",
  "4850",
  "2296",
  "SF500B",
];

async function setupCuratedYouth() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'youth'));
  
  if (!category) {
    console.log("Youth Apparel category not found!");
    process.exit(1);
  }
  
  console.log(`Found category: ${category.name} (${category.id})`);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ 
      isApprovedForWholesale: false,
      wholesaleDisplayOrder: null 
    })
    .where(eq(supplierProducts.categoryId, category.id));
  console.log(`Cleared existing approvals`);
  
  const notFound: string[] = [];
  let order = 1;
  
  for (const styleNum of CURATED_YOUTH) {
    const product = allProducts.find(p => 
      p.styleName?.toUpperCase() === styleNum.toUpperCase()
    );
    
    if (product) {
      await db.update(supplierProducts)
        .set({ 
          isApprovedForWholesale: true,
          categoryId: category.id,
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

setupCuratedYouth()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
