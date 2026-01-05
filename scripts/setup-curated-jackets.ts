import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_JACKETS = [
  "A570",
  "4HM700",
  "212478",
  "CE700",
  "EXP54LWZ",
  "88205",
  "5324",
  "CO200",
  "6500",
  "DG793",
  "78190",
];

async function setupCuratedJackets() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'jackets'));
  
  if (!category) {
    console.log("Jackets category not found!");
    process.exit(1);
  }
  
  console.log(`Found Jackets category: ${category.id}`);
  
  const allProducts = await db.select().from(supplierProducts);
  console.log(`Total products in database: ${allProducts.length}`);
  
  await db.update(supplierProducts)
    .set({ 
      isApprovedForWholesale: false,
      wholesaleDisplayOrder: null 
    })
    .where(eq(supplierProducts.categoryId, category.id));
  console.log(`Cleared existing Jackets approvals`);
  
  const notFound: string[] = [];
  let order = 1;
  
  for (const styleNum of CURATED_JACKETS) {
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

setupCuratedJackets()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
