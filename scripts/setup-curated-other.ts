import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_OTHER = [
  "8808",
  "FT001",
  "RP150",
  "RP137",
  "T18",
  "CNM",
  "BE258",
  "3339",
  "JS130-132",
  "SP07",
  "8110",
];

async function setupCuratedOther() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'other'));
  
  if (!category) {
    console.log("Other category not found!");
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
  
  for (const styleNum of CURATED_OTHER) {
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

setupCuratedOther()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
