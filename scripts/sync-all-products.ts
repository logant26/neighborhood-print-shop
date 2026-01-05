import { db } from '../server/db';
import { supplierProducts, supplierVariants, productCategories } from '../shared/schema';
import { getSSProducts } from '../server/ssActivewear';
import { eq, and } from 'drizzle-orm';

const SS_BASE_URL = 'https://www.ssactivewear.com/';

async function fetchWithRetry<T>(fn: () => Promise<T>, retries = 3, delay = 2000): Promise<T | null> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      if (error.message?.includes('503') && i < retries - 1) {
        console.log(`  Rate limited, waiting ${delay}ms before retry ${i + 2}/${retries}...`);
        await new Promise(r => setTimeout(r, delay));
        delay *= 2;
      } else {
        throw error;
      }
    }
  }
  return null;
}

async function syncAllApprovedProducts() {
  console.log('=== Full Product Sync with Inventory ===\n');
  console.log(`Started at: ${new Date().toISOString()}\n`);
  
  // Get all approved products
  const approvedProducts = await db.select().from(supplierProducts).where(
    eq(supplierProducts.isApprovedForWholesale, true)
  );
  
  console.log(`Found ${approvedProducts.length} approved products to sync\n`);
  
  let totalVariants = 0;
  let totalOutOfStock = 0;
  let productsProcessed = 0;
  
  // Group by category for reporting
  const categories = await db.select().from(productCategories);
  const categoryMap = new Map(categories.map(c => [c.id, c.name]));
  
  for (const product of approvedProducts) {
    const styleId = parseInt(product.supplierStyleId);
    if (isNaN(styleId)) {
      console.log(`Skipping ${product.styleName} - invalid style ID`);
      continue;
    }
    
    try {
      const ssProducts = await fetchWithRetry(() => getSSProducts([styleId]));
      
      if (!ssProducts || ssProducts.length === 0) {
        console.log(`No data from S&S for ${product.styleName}`);
        continue;
      }
      
      // Delete existing variants for this product
      await db.delete(supplierVariants).where(eq(supplierVariants.productId, product.id));
      
      // Insert all size/color combinations with inventory
      let productVariants = 0;
      let productOutOfStock = 0;
      
      for (const sp of ssProducts) {
        const inventory = sp.qty || 0;
        const isAvailable = inventory > 0;
        
        if (!isAvailable) {
          productOutOfStock++;
        }
        
        await db.insert(supplierVariants).values({
          productId: product.id,
          supplierSku: sp.sku,
          colorName: sp.colorName,
          colorCode: sp.colorCode,
          colorHexCode: sp.color1,
          colorSwatchImage: sp.colorSwatchImage ? SS_BASE_URL + sp.colorSwatchImage : null,
          sizeName: sp.sizeName,
          sizeCode: sp.sizeCode,
          price: String(sp.customerPrice || sp.piecePrice || 0),
          casePrice: sp.casePrice ? String(sp.casePrice) : null,
          caseQty: sp.caseQty || null,
          inventory: inventory,
          isAvailable: isAvailable,
          imageUrl: sp.colorFrontImage ? SS_BASE_URL + sp.colorFrontImage : null,
          lastSyncAt: new Date(),
        });
        
        productVariants++;
      }
      
      totalVariants += productVariants;
      totalOutOfStock += productOutOfStock;
      productsProcessed++;
      
      const categoryName = categoryMap.get(product.categoryId || '') || 'Unknown';
      console.log(`${product.styleName} (${product.brandName}) [${categoryName}]: ${productVariants} variants, ${productOutOfStock} out of stock`);
      
      // Rate limiting - 500ms between requests to avoid 503s
      await new Promise(r => setTimeout(r, 500));
      
    } catch (error: any) {
      console.error(`Error syncing ${product.styleName}: ${error.message}`);
    }
  }
  
  console.log(`\n=== Sync Complete ===`);
  console.log(`Products processed: ${productsProcessed}`);
  console.log(`Total variants: ${totalVariants}`);
  console.log(`Out of stock variants: ${totalOutOfStock}`);
  console.log(`In stock variants: ${totalVariants - totalOutOfStock}`);
  console.log(`Completed at: ${new Date().toISOString()}`);
}

syncAllApprovedProducts()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
