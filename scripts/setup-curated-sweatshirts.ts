import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_SWEATSHIRTS = [
  "P160",
  "1566",
  "PRM3500",
  "340",
  "18000",
  "GDH400",
  "SF000",
  "562MR",
  "3945",
  "F260",
  "3901",
  "4711",
  "3739",
  "209573",
];

async function setupCuratedSweatshirts() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'sweatshirts'));
  
  if (!category) {
    console.log("Sweatshirts category not found!");
    process.exit(1);
  }
  
  console.log(`Found Sweatshirts & Crews category: ${category.id}`);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ 
      isApprovedForWholesale: false,
      wholesaleDisplayOrder: null 
    })
    .where(eq(supplierProducts.categoryId, category.id));
  console.log(`Cleared existing Sweatshirts approvals`);
  
  const notFound: string[] = [];
  let order = 1;
  
  for (const styleNum of CURATED_SWEATSHIRTS) {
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

setupCuratedSweatshirts()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
