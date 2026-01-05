/**
 * Daily Inventory Sync Script
 * 
 * This script should be run daily (via cron or scheduled task) to:
 * - Update pricing from S&S Activewear API
 * - Refresh inventory levels for all sizes/colors
 * - Mark out-of-stock items
 * 
 * Usage: npx tsx scripts/daily-inventory-sync.ts
 * 
 * For Replit deployment, you can schedule this via:
 * - Replit's built-in scheduled tasks
 * - Or call the API endpoint: POST /api/admin/sync-inventory
 */

import { db } from '../server/db';
import { supplierProducts, supplierVariants, suppliers } from '../shared/schema';
import { getSSProducts } from '../server/ssActivewear';
import { eq } from 'drizzle-orm';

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

async function syncInventory() {
  const startTime = new Date();
  console.log('========================================');
  console.log('  DAILY INVENTORY SYNC');
  console.log(`  Started: ${startTime.toISOString()}`);
  console.log('========================================\n');
  
  // Get all approved products
  const approvedProducts = await db.select().from(supplierProducts).where(
    eq(supplierProducts.isApprovedForWholesale, true)
  );
  
  console.log(`Found ${approvedProducts.length} approved products to sync\n`);
  
  let stats = {
    productsProcessed: 0,
    productsSkipped: 0,
    totalVariants: 0,
    variantsUpdated: 0,
    variantsOutOfStock: 0,
    errors: 0,
  };
  
  for (const product of approvedProducts) {
    const styleId = parseInt(product.supplierStyleId);
    if (isNaN(styleId)) {
      console.log(`[SKIP] ${product.styleName} - invalid style ID`);
      stats.productsSkipped++;
      continue;
    }
    
    try {
      const ssProducts = await fetchWithRetry(() => getSSProducts([styleId]));
      
      if (!ssProducts || ssProducts.length === 0) {
        console.log(`[WARN] No data from S&S for ${product.styleName}`);
        stats.productsSkipped++;
        continue;
      }
      
      // Update each variant's inventory and pricing
      let productUpdates = 0;
      let productOutOfStock = 0;
      
      for (const sp of ssProducts) {
        const inventory = sp.qty || 0;
        const isAvailable = inventory > 0;
        const price = String(sp.customerPrice || sp.piecePrice || 0);
        
        if (!isAvailable) {
          productOutOfStock++;
        }
        
        // Try to update existing variant by SKU
        const result = await db.update(supplierVariants)
          .set({
            price: price,
            inventory: inventory,
            isAvailable: isAvailable,
            casePrice: sp.casePrice ? String(sp.casePrice) : null,
            lastSyncAt: new Date(),
          })
          .where(eq(supplierVariants.supplierSku, sp.sku));
        
        productUpdates++;
        stats.totalVariants++;
      }
      
      stats.variantsUpdated += productUpdates;
      stats.variantsOutOfStock += productOutOfStock;
      stats.productsProcessed++;
      
      const status = productOutOfStock > 0 ? `${productOutOfStock} out of stock` : 'all in stock';
      console.log(`[OK] ${product.styleName}: ${productUpdates} variants (${status})`);
      
      // Rate limiting - 500ms between API calls
      await new Promise(r => setTimeout(r, 500));
      
    } catch (error: any) {
      console.error(`[ERR] ${product.styleName}: ${error.message}`);
      stats.errors++;
    }
  }
  
  // Update supplier last sync timestamp
  await db.update(suppliers)
    .set({ lastSyncAt: new Date() })
    .where(eq(suppliers.code, 'ss-activewear'));
  
  const endTime = new Date();
  const duration = Math.round((endTime.getTime() - startTime.getTime()) / 1000);
  
  console.log('\n========================================');
  console.log('  SYNC COMPLETE');
  console.log('========================================');
  console.log(`  Duration: ${duration} seconds`);
  console.log(`  Products processed: ${stats.productsProcessed}`);
  console.log(`  Products skipped: ${stats.productsSkipped}`);
  console.log(`  Variants updated: ${stats.variantsUpdated}`);
  console.log(`  Out of stock: ${stats.variantsOutOfStock}`);
  console.log(`  In stock: ${stats.totalVariants - stats.variantsOutOfStock}`);
  console.log(`  Errors: ${stats.errors}`);
  console.log(`  Finished: ${endTime.toISOString()}`);
  console.log('========================================\n');
  
  return stats;
}

// Run if executed directly
if (require.main === module) {
  syncInventory()
    .then((stats) => {
      console.log('Sync completed successfully');
      process.exit(0);
    })
    .catch(err => {
      console.error('Sync failed:', err);
      process.exit(1);
    });
}

export { syncInventory };
