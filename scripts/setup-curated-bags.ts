import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_BAGS = [
  "1384673",
  "QTBG",
  "8502",
  "Q611",
  "Q800",
  "Q600",
  "9210560DM",
  "8868",
  "8805",
  "Q1300",
  "OAD108",
  "1378413",
  "8872",
  "8871",
];

async function setupCuratedBags() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'bags'));
  
  if (!category) {
    console.log("Bags & Totes category not found!");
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
  
  for (const styleNum of CURATED_BAGS) {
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

setupCuratedBags()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
