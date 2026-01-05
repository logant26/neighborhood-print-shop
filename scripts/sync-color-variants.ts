import { db } from '../server/db';
import { supplierProducts, supplierVariants, productCategories } from '../shared/schema';
import { getSSProducts } from '../server/ssActivewear';
import { eq, inArray, sql } from 'drizzle-orm';

const SS_BASE_URL = 'https://www.ssactivewear.com/';

async function syncColorVariants() {
  console.log('Syncing color variants with images from S&S API...\n');
  
  const categories = await db.select().from(productCategories).where(
    inArray(productCategories.slug, ['t-shirts', 'long-sleeves'])
  );
  console.log(`Found categories: ${categories.map(c => c.name).join(', ')}`);
  
  const products = await db.select().from(supplierProducts).where(
    eq(supplierProducts.isApprovedForWholesale, true)
  );
  
  const categoryIds = categories.map(c => c.id);
  const relevantProducts = products.filter(p => p.categoryId && categoryIds.includes(p.categoryId));
  console.log(`Found ${relevantProducts.length} approved products in T-shirts and Long-sleeves\n`);
  
  const batchSize = 10;
  let totalSynced = 0;
  let totalColors = 0;
  
  for (let i = 0; i < relevantProducts.length; i += batchSize) {
    const batch = relevantProducts.slice(i, i + batchSize);
    const styleIds = batch.map(p => parseInt(p.supplierStyleId)).filter(id => !isNaN(id));
    
    if (styleIds.length === 0) continue;
    
    console.log(`Fetching batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(relevantProducts.length/batchSize)} (${styleIds.length} styles)...`);
    
    try {
      const ssProducts = await getSSProducts(styleIds);
      
      const colorMap = new Map<string, Map<string, any>>();
      
      for (const sp of ssProducts) {
        const styleId = String(sp.styleID);
        if (!colorMap.has(styleId)) {
          colorMap.set(styleId, new Map());
        }
        const styleColors = colorMap.get(styleId)!;
        
        if (!styleColors.has(sp.colorCode)) {
          styleColors.set(sp.colorCode, {
            colorName: sp.colorName,
            colorCode: sp.colorCode,
            colorHexCode: sp.color1,
            colorSwatchImage: sp.colorSwatchImage ? SS_BASE_URL + sp.colorSwatchImage : null,
            imageUrl: sp.colorFrontImage ? SS_BASE_URL + sp.colorFrontImage : null,
            price: sp.customerPrice || sp.piecePrice,
            sku: sp.sku,
          });
        }
      }
      
      for (const product of batch) {
        const styleColors = colorMap.get(product.supplierStyleId);
        if (!styleColors) continue;
        
        await db.delete(supplierVariants).where(eq(supplierVariants.productId, product.id));
        
        const colorData = Array.from(styleColors.values());
        
        for (const color of colorData) {
          await db.insert(supplierVariants).values({
            productId: product.id,
            supplierSku: color.sku,
            colorName: color.colorName,
            colorCode: color.colorCode,
            colorHexCode: color.colorHexCode,
            colorSwatchImage: color.colorSwatchImage,
            sizeName: 'All',
            price: String(color.price || product.basePrice || 0),
            imageUrl: color.imageUrl,
            lastSyncAt: new Date(),
          });
        }
        
        totalColors += colorData.length;
        console.log(`  ${product.styleName} (${product.brandName}): ${colorData.length} colors`);
      }
      
      totalSynced += batch.length;
    } catch (error: any) {
      console.error(`Error fetching batch: ${error.message}`);
    }
    
    await new Promise(r => setTimeout(r, 500));
  }
  
  console.log(`\n=== Sync Complete ===`);
  console.log(`Products synced: ${totalSynced}`);
  console.log(`Total color variants: ${totalColors}`);
}

syncColorVariants()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
