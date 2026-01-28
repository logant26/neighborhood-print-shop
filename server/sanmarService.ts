import axios from 'axios';
import { storage } from './storage';

const SANMAR_WSDL = 'https://ws.sanmar.com:8080/SanMarWebService/SanMarInventoryServicePort';

interface InventoryResult {
  style: string;
  color: string;
  size: string;
  quantity: number;
  warehouses: number[];
}

export async function getSanMarInventory(
  style: string,
  color: string,
  size: string
): Promise<InventoryResult | null> {
  const username = process.env.SANMAR_USERNAME;
  const password = process.env.SANMAR_PASSWORD;
  const customerNumber = process.env.SANMAR_CUSTOMER_NUMBER;

  if (!username || !password) {
    console.log('[SanMar] Missing credentials, skipping inventory check');
    return null;
  }

  try {
    const soapRequest = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:san="http://webservice.integration.sanmar.com/">
  <soapenv:Body>
    <san:getInventoryQtyForStyleColorSize>
      <arg0>${customerNumber || ''}</arg0>
      <arg1>${username}</arg1>
      <arg2>${password}</arg2>
      <arg3>${style}</arg3>
      <arg4>${color}</arg4>
      <arg5>${size}</arg5>
    </san:getInventoryQtyForStyleColorSize>
  </soapenv:Body>
</soapenv:Envelope>`;

    const response = await axios.post(SANMAR_WSDL, soapRequest, {
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'SOAPAction': '',
      },
      timeout: 30000,
    });

    const parsed = parseInventoryResponse(response.data);
    
    if (parsed.error) {
      console.warn(`[SanMar] Inventory API error for ${style}/${color}/${size}: ${parsed.error}`);
      return null;
    }
    
    const totalQuantity = parsed.quantities.reduce((sum, q) => sum + q, 0);

    return {
      style,
      color,
      size,
      quantity: totalQuantity,
      warehouses: parsed.quantities,
    };
  } catch (error: any) {
    console.error('[SanMar] Inventory API error:', error.message);
    return null;
  }
}

function parseInventoryResponse(xml: string): { quantities: number[]; error?: string } {
  // Check for SOAP faults
  const faultMatch = xml.match(/<faultstring>([^<]+)<\/faultstring>/);
  if (faultMatch) {
    return { quantities: [], error: faultMatch[1] };
  }
  
  // Check for error response
  const errorMatch = xml.match(/<errorOccurred>true<\/errorOccurred>/);
  if (errorMatch) {
    const messageMatch = xml.match(/<message>([^<]*)<\/message>/);
    return { quantities: [], error: messageMatch?.[1] || 'Unknown error' };
  }
  
  const quantities: number[] = [];
  const listMatch = xml.match(/<listResponse>([\s\S]*?)<\/listResponse>/);
  
  if (listMatch) {
    const items = listMatch[1].match(/<item>(\d+)<\/item>/g);
    if (items) {
      items.forEach(item => {
        const qty = parseInt(item.replace(/<\/?item>/g, ''), 10);
        if (!isNaN(qty)) quantities.push(qty);
      });
    }
  }
  
  return { quantities };
}

export async function syncSanMarInventoryForProduct(productId: number): Promise<{
  success: boolean;
  updatedColors: number;
  totalInventory: number;
}> {
  try {
    const product = await storage.getSupplierProduct(String(productId));
    if (!product || !product.isCustomProduct || !product.sourceUrl?.includes('sanmar')) {
      return { success: false, updatedColors: 0, totalInventory: 0 };
    }

    const styleNumber = product.styleNumber;
    const colors = product.availableColors as any[] || [];
    const sizes = product.availableSizes as string[] || ['S', 'M', 'L', 'XL'];

    let updatedColors = 0;
    let totalInventory = 0;

    for (const color of colors) {
      const colorName = typeof color === 'string' ? color : color.name;
      if (!colorName) continue;
      
      for (const size of sizes) {
        const result = await getSanMarInventory(styleNumber, colorName, size);
        if (result) {
          const sku = `${styleNumber}-${colorName}-${size}`.replace(/\s+/g, '_');
          
          await storage.upsertSupplierVariant({
            productId: String(productId),
            supplierSku: sku,
            colorName,
            sizeName: size,
            price: product.basePrice || '0',
            inventory: result.quantity,
            isAvailable: result.quantity > 0,
            lastSyncAt: new Date(),
          });
          
          totalInventory += result.quantity;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      updatedColors++;
    }

    await storage.updateSupplierProduct(String(productId), {
      lastSyncAt: new Date(),
    });

    console.log(`[SanMar] Synced inventory for ${styleNumber}: ${totalInventory} units across ${updatedColors} colors`);
    
    return { success: true, updatedColors, totalInventory };
  } catch (error: any) {
    console.error('[SanMar] Inventory sync error:', error.message);
    return { success: false, updatedColors: 0, totalInventory: 0 };
  }
}

export async function syncAllSanMarInventory(): Promise<{
  syncedProducts: number;
  totalInventory: number;
}> {
  console.log('[SanMar] Starting hourly inventory sync...');
  
  try {
    const allProducts = await storage.getSupplierProducts({});
    const sanmarProducts = allProducts.filter(p => 
      p.isCustomProduct && p.sourceUrl?.includes('sanmar')
    );
    
    let syncedProducts = 0;
    let totalInventory = 0;

    for (const product of sanmarProducts) {
      const result = await syncSanMarInventoryForProduct(Number(product.id));
      if (result.success) {
        syncedProducts++;
        totalInventory += result.totalInventory;
      }
      await new Promise(r => setTimeout(r, 500));
    }

    console.log(`[SanMar] Inventory sync complete: ${syncedProducts} products, ${totalInventory} total units`);
    
    return { syncedProducts, totalInventory };
  } catch (error: any) {
    console.error('[SanMar] Bulk inventory sync error:', error.message);
    return { syncedProducts: 0, totalInventory: 0 };
  }
}

let inventorySyncInterval: NodeJS.Timeout | null = null;

export function startHourlySanMarSync() {
  if (inventorySyncInterval) {
    clearInterval(inventorySyncInterval);
  }

  const ONE_HOUR = 60 * 60 * 1000;
  
  console.log('[SanMar] Starting hourly inventory sync scheduler');
  syncAllSanMarInventory();
  
  inventorySyncInterval = setInterval(() => {
    syncAllSanMarInventory();
  }, ONE_HOUR);
}

export function stopHourlySanMarSync() {
  if (inventorySyncInterval) {
    clearInterval(inventorySyncInterval);
    inventorySyncInterval = null;
    console.log('[SanMar] Stopped hourly inventory sync');
  }
}
