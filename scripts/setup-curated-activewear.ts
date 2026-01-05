import { db } from '../server/db';
import { supplierProducts, productCategories } from '../shared/schema';
import { eq, sql } from 'drizzle-orm';

const CURATED_ACTIVEWEAR = [
  "8000",
  "TT11",
  "5100",
  "5200",
  "TT31",
  "4120",
  "CE111",
  "4105",
  "5104",
  "200",
  "4104",
  "TT31H",
  "TT31W",
  "29MR",
  "695HBM",
  "88181P",
  "TT11Y",
  "6200",
  "CE10",
  "A401",
  "29LSR",
  "88181",
  "220",
  "1376844",
  "TT51",
  "A588",
  "210",
];

async function setupCuratedActivewear() {
  const [category] = await db.select().from(productCategories).where(eq(productCategories.slug, 'activewear'));
  
  if (!category) {
    console.log("Activewear category not found!");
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
  
  for (const styleNum of CURATED_ACTIVEWEAR) {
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

setupCuratedActivewear()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
