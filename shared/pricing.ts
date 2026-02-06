// Pricing configuration for Neighborhood Print Shop
// All facility costs are doubled (2x markup) when calculating customer prices

// ============================================
// SCREEN PRINTING PRICING (from TDF Wholesale)
// ============================================
// Facility costs per piece - these get doubled for customer price
export const SCREEN_PRINT_FACILITY_COSTS: Record<number, Record<string, number>> = {
  // Colors: { quantity tier: cost per piece }
  1: { '1-5': 7.50, '6-23': 2.65, '24-47': 2.10, '48-95': 1.50, '96-143': 1.35, '144-287': 1.25, '288-499': 1.00, '500-999': 0.85, '1000+': 0.80 },
  2: { '1-5': 8.25, '6-23': 3.80, '24-47': 3.05, '48-95': 2.20, '96-143': 1.90, '144-287': 1.65, '288-499': 1.20, '500-999': 1.05, '1000+': 1.00 },
  3: { '1-5': 8.65, '6-23': 5.50, '24-47': 4.50, '48-95': 2.65, '96-143': 2.30, '144-287': 2.10, '288-499': 1.35, '500-999': 1.25, '1000+': 1.20 },
  4: { '1-5': 9.10, '6-23': 6.50, '24-47': 6.40, '48-95': 3.05, '96-143': 2.75, '144-287': 2.35, '288-499': 1.50, '500-999': 1.35, '1000+': 1.35 },
  5: { '1-5': 11.50, '6-23': 8.20, '24-47': 7.40, '48-95': 3.40, '96-143': 3.00, '144-287': 2.70, '288-499': 1.60, '500-999': 1.45, '1000+': 1.45 },
  6: { '1-5': 12.50, '6-23': 9.00, '24-47': 8.00, '48-95': 3.80, '96-143': 3.40, '144-287': 3.00, '288-499': 1.80, '500-999': 1.60, '1000+': 1.60 },
};

// ============================================
// DTF (DIGITAL) PRICING - Height-Based Gang Sheet Model
// ============================================
// Gang sheets are always 22" wide, cost scales with height
export const DTF_GANG_SHEET_COSTS: { height: number; cost: number }[] = [
  { height: 12, cost: 6 },
  { height: 24, cost: 12 },
  { height: 36, cost: 18 },
  { height: 48, cost: 24 },
  { height: 60, cost: 30 },
  { height: 80, cost: 40 },
  { height: 100, cost: 50 },
  { height: 120, cost: 56 },
  { height: 140, cost: 64 },
  { height: 160, cost: 70 },
  { height: 180, cost: 78 },
  { height: 200, cost: 86 },
];

export const DTF_CONFIG = {
  gangSheetWidth: 22,           // inches (fixed)
  cuttingLaborPerArtwork: 0.15, // $0.15 per artwork for cutting
  spacingBetweenPrints: 0.5,    // inches between prints
};

// Standard print area specifications for each location (adult sizes)
// Based on industry-standard garment print areas
export const PRINT_LOCATION_SPECS: Record<string, { 
  maxWidth: number; 
  maxHeight: number; 
  defaultWidth: number; 
  defaultHeight: number; 
  label: string;
}> = {
  'front-center': { maxWidth: 14, maxHeight: 19, defaultWidth: 14, defaultHeight: 19, label: 'Full Front' },
  'back-center': { maxWidth: 14, maxHeight: 19, defaultWidth: 14, defaultHeight: 19, label: 'Full Back' },
  'left-chest': { maxWidth: 5, maxHeight: 5, defaultWidth: 5, defaultHeight: 5, label: 'Left Chest' },
  'right-chest': { maxWidth: 5, maxHeight: 5, defaultWidth: 5, defaultHeight: 5, label: 'Right Chest' },
  'left-sleeve': { maxWidth: 5, maxHeight: 12, defaultWidth: 5, defaultHeight: 5, label: 'Left Sleeve' },
  'right-sleeve': { maxWidth: 5, maxHeight: 12, defaultWidth: 5, defaultHeight: 5, label: 'Right Sleeve' },
};

// Common artwork size presets (width x height in inches)
export const ARTWORK_SIZE_PRESETS = [
  { id: 'full-front', label: 'Full Front', width: 14, height: 19 },
  { id: 'full-back', label: 'Full Back', width: 14, height: 19 },
  { id: 'left-sleeve', label: 'Left Sleeve', width: 5, height: 12 },
  { id: 'right-sleeve', label: 'Right Sleeve', width: 5, height: 12 },
  { id: 'left-chest', label: 'Left Chest', width: 5, height: 5 },
  { id: 'right-chest', label: 'Right Chest', width: 5, height: 5 },
  { id: 'other', label: 'Other', width: 10, height: 10 },
];

// ============================================
// EMBROIDERY PRICING (from TDF Wholesale)
// ============================================
export const EMBROIDERY_FACILITY_COSTS: Record<string, Record<string, number>> = {
  'up-to-7k': { '1-4': 10.50, '5-18': 4.00, '19-72': 3.50, '73-99': 3.25, '100+': 3.00 },
  '7k-12k': { '1-4': 15.50, '5-18': 5.25, '19-72': 4.50, '73-99': 4.50, '100+': 4.25 },
  '12k-20k': { '1-4': 17.50, '5-18': 10.50, '19-72': 8.50, '73-99': 8.00, '100+': 6.00 },
};

// ============================================
// ADDITIONAL COSTS & OVERHEAD
// ============================================
export const OVERHEAD_CONFIG = {
  handlingFeePerPiece: 0,      // No handling fee
  overheadPercentage: 0.12,   // 12% shop overhead on subtotal
  rushOrderPremium: 0.25,     // 25% premium for rush orders
};

export function getDecorationMarkup(quantity: number): number {
  if (quantity < 96) return 2.0;
  return 1.65;
}

// ============================================
// SIZE UPCHARGES (for larger sizes)
// ============================================
// Per-piece upcharges for extended sizes (from S&S Activewear pricing)
export const SIZE_UPCHARGES: Record<string, number> = {
  'S': 0,
  'M': 0,
  'L': 0,
  'XL': 0,
  '2XL': 2.50,
  '3XL': 3.50,
  '4XL': 4.50,
  '5XL': 5.50,
  '6XL': 6.50,
};

// Normalize size names to standard format for upcharge lookup
// Handles different naming conventions from S&S Activewear
function normalizeSizeForUpcharge(size: string): string {
  const s = size.toUpperCase().trim();
  
  // Handle XXL -> 2XL
  if (s === 'XXL' || s === '2X' || s === 'XX-LARGE' || s === '2X-LARGE') return '2XL';
  // Handle XXXL -> 3XL  
  if (s === 'XXXL' || s === '3X' || s === 'XXX-LARGE' || s === '3X-LARGE') return '3XL';
  // Handle XXXXL -> 4XL
  if (s === 'XXXXL' || s === '4X' || s === 'XXXX-LARGE' || s === '4X-LARGE') return '4XL';
  // Handle XXXXXL -> 5XL
  if (s === 'XXXXXL' || s === '5X' || s === 'XXXXX-LARGE' || s === '5X-LARGE') return '5XL';
  // Handle 6X -> 6XL
  if (s === '6X' || s === '6X-LARGE') return '6XL';
  
  return s;
}

// Calculate total size upcharge based on quantity breakdown
export function calculateSizeUpcharges(quantities: Record<string, number>): number {
  let total = 0;
  for (const [size, qty] of Object.entries(quantities)) {
    const normalizedSize = normalizeSizeForUpcharge(size);
    const upcharge = SIZE_UPCHARGES[normalizedSize] || 0;
    total += upcharge * qty;
  }
  return total;
}

// ============================================
// SHIPPING OPTIONS
// ============================================
export type ShippingMethod = 'standard' | 'expedited' | 'pickup';

export const SHIPPING_OPTIONS: { id: ShippingMethod; label: string; description: string; baseCost: number; perItemCost: number }[] = [
  { id: 'standard', label: 'Standard Shipping', description: '7-10 business days', baseCost: 12.99, perItemCost: 0.50 },
  { id: 'expedited', label: 'Expedited Shipping', description: '3-5 business days', baseCost: 24.99, perItemCost: 1.00 },
  { id: 'pickup', label: 'Local Pickup', description: 'Free - Pick up at our location', baseCost: 0, perItemCost: 0 },
];

export function calculateShippingCost(method: ShippingMethod, quantity: number): number {
  const option = SHIPPING_OPTIONS.find(o => o.id === method);
  if (!option) return 0;
  return option.baseCost + (option.perItemCost * quantity);
}

export const ART_FEES = {
  artFeePerHour: 30.00,
  embroideryDigitizing: 35.00,
  embroideryDigitizingLarge: 50.00,
  editingFee: 15.00,
};

// ============================================
// PRICING CALCULATION FUNCTIONS
// ============================================

/**
 * Get the quantity tier key for screen printing
 */
function getQuantityTier(quantity: number): string {
  if (quantity <= 5) return '1-5';
  if (quantity <= 23) return '6-23';
  if (quantity <= 47) return '24-47';
  if (quantity <= 95) return '48-95';
  if (quantity <= 143) return '96-143';
  if (quantity <= 287) return '144-287';
  if (quantity <= 499) return '288-499';
  if (quantity <= 999) return '500-999';
  return '1000+';
}

/**
 * Calculate screen printing cost per piece (customer price = facility cost × 2)
 */
export function calculateScreenPrintCostPerPiece(colorCount: number, quantity: number): number {
  const colors = Math.min(Math.max(colorCount, 1), 6); // Clamp to 1-6
  const tier = getQuantityTier(quantity);
  const facilityCost = SCREEN_PRINT_FACILITY_COSTS[colors][tier];
  return facilityCost * getDecorationMarkup(quantity);
}

/**
 * Calculate DTF gang sheet cost for a given quantity of artworks
 * Returns: { facilityCost, customerCost } where customerCost = facilityCost × 2
 */
export function calculateDTFCost(artworkWidth: number, artworkHeight: number, quantity: number): {
  facilityCost: number;
  customerCost: number;
  costPerPiece: number;
} {
  const { gangSheetWidth, cuttingLaborPerArtwork, spacingBetweenPrints } = DTF_CONFIG;
  
  // Add spacing to artwork dimensions
  const printWidth = artworkWidth + spacingBetweenPrints;
  const printHeight = artworkHeight + spacingBetweenPrints;
  
  // Calculate how many prints fit across the 22" width
  const printsAcross = Math.max(1, Math.floor(gangSheetWidth / printWidth));
  
  // Calculate how many rows we need
  const rowsNeeded = Math.ceil(quantity / printsAcross);
  
  // Calculate total height needed
  const totalHeightNeeded = rowsNeeded * printHeight;
  
  // Find the smallest gang sheet that fits, or calculate multiple sheets
  let totalSheetCost = 0;
  let remainingHeight = totalHeightNeeded;
  
  while (remainingHeight > 0) {
    // Find the best sheet size for remaining height
    let bestSheet = DTF_GANG_SHEET_COSTS[DTF_GANG_SHEET_COSTS.length - 1]; // Default to largest
    for (const sheet of DTF_GANG_SHEET_COSTS) {
      if (sheet.height >= remainingHeight) {
        bestSheet = sheet;
        break;
      }
    }
    totalSheetCost += bestSheet.cost;
    remainingHeight -= bestSheet.height;
  }
  
  // Add cutting labor
  const cuttingLabor = quantity * cuttingLaborPerArtwork;
  
  // Total facility cost
  const facilityCost = totalSheetCost + cuttingLabor;
  
  // Customer cost with 2x markup
  const customerCost = facilityCost * getDecorationMarkup(quantity);
  
  // Cost per piece
  const costPerPiece = customerCost / quantity;
  
  return { facilityCost, customerCost, costPerPiece };
}

/**
 * Get the quantity tier key for embroidery pricing
 */
function getEmbroideryQuantityTier(quantity: number): string {
  if (quantity <= 4) return '1-4';
  if (quantity <= 18) return '5-18';
  if (quantity <= 72) return '19-72';
  if (quantity <= 99) return '73-99';
  return '100+';
}

/**
 * Get the stitch count tier key for embroidery pricing
 */
function getEmbroideryStitchTier(stitchCount: number): string {
  if (stitchCount <= 7000) return 'up-to-7k';
  if (stitchCount <= 12000) return '7k-12k';
  return '12k-20k';
}

/**
 * Calculate embroidery cost per piece (customer price = facility cost × 2)
 * Uses stitch count tiers: up to 7k, 7k-12k, 12k-20k
 */
export function calculateEmbroideryCostPerPiece(stitchCount: number, quantity: number): number {
  const stitchTier = getEmbroideryStitchTier(stitchCount);
  const quantityTier = getEmbroideryQuantityTier(quantity);
  const facilityCost = EMBROIDERY_FACILITY_COSTS[stitchTier][quantityTier];
  return facilityCost * getDecorationMarkup(quantity);
}

/**
 * Automatically choose the cheapest print method by comparing actual costs
 * Returns the method that gives the customer the best price
 */
export function chooseBestPrintMethod(params: {
  garmentCostPerPiece: number;
  quantity: number;
  colorCount: number;
  artworkWidth: number;
  artworkHeight: number;
  printLocations: number;
  rushOrder: boolean;
}): { method: PrintMethod; pricing: DecorationPricing; reason: string } {
  const { quantity, colorCount } = params;
  
  // Rule 0: Full Color (99) → always DTF (cannot be screen printed)
  if (colorCount === 99) {
    const pricing = calculateDecorationPricing({
      ...params,
      printMethod: 'dtf',
    });
    return { method: 'dtf', pricing, reason: 'Full color designs use digital printing' };
  }
  
  // Rule 1: Under 20 pieces → always DTF (small runs not cost-effective for screen setup)
  if (quantity < 20) {
    const pricing = calculateDecorationPricing({
      ...params,
      printMethod: 'dtf',
    });
    return { method: 'dtf', pricing, reason: 'Digital printing is ideal for orders under 20 pieces' };
  }
  
  // Rule 2: Over 3 colors with quantity under 65 → DTF (screen setup not justified)
  if (colorCount > 3 && quantity < 65) {
    const pricing = calculateDecorationPricing({
      ...params,
      printMethod: 'dtf',
    });
    return { method: 'dtf', pricing, reason: 'Digital printing is ideal for multi-color designs under 65 pieces' };
  }
  
  // Rule 3: Over 3 colors with quantity 65+ → Screen Print (bulk justifies setup)
  if (colorCount > 3 && quantity >= 65) {
    const pricing = calculateDecorationPricing({
      ...params,
      printMethod: 'screen',
    });
    return { method: 'screen', pricing, reason: 'Screen printing is cost-effective for large bulk orders' };
  }
  
  // Rule 4: 1-3 colors with quantity 20+ → Screen Print (standard screen print territory)
  const pricing = calculateDecorationPricing({
    ...params,
    printMethod: 'screen',
  });
  return { method: 'screen', pricing, reason: 'Screen printing is ideal for orders with 1-3 colors' };
}

/**
 * Determine recommended print method based on quantity and colors
 * @deprecated Use chooseBestPrintMethod instead for accurate cost comparison
 */
export function getRecommendedPrintMethod(quantity: number, colorCount: number): 'screen' | 'dtf' {
  // Full Color (99) → always DTF
  if (colorCount === 99) return 'dtf';
  // Under 20 pieces → DTF
  if (quantity < 20) return 'dtf';
  // Over 3 colors with quantity under 65 → DTF
  if (colorCount > 3 && quantity < 65) return 'dtf';
  // Everything else → Screen Print
  return 'screen';
}

export type PrintMethod = 'screen' | 'dtf' | 'embroidery';

export interface DecorationPricing {
  printMethod: PrintMethod;
  decorationCostPerPiece: number;
  decorationTotal: number;
  handlingTotal: number;
  subtotalBeforeOverhead: number;
  overheadAmount: number;
  subtotal: number;
  rushFee: number;
  total: number;
  pricePerPiece: number;
  // Breakdown for display
  breakdown: {
    garmentTotal: number;
    sizeUpchargeTotal: number;
    decorationTotal: number;
    handlingTotal: number;
    overheadAmount: number;
    rushFee: number;
  };
}

/**
 * Calculate complete decoration pricing
 */
export function calculateDecorationPricing(params: {
  garmentCostPerPiece: number;
  quantity: number;
  printMethod: PrintMethod;
  colorCount?: number;           // For screen printing
  artworkWidth?: number;         // For DTF
  artworkHeight?: number;        // For DTF
  stitchCount?: number;          // For embroidery
  printLocations: number;
  rushOrder: boolean;
  sizeQuantities?: Record<string, number>;  // For size upcharges
}): DecorationPricing {
  const {
    garmentCostPerPiece,
    quantity,
    printMethod,
    colorCount = 1,
    artworkWidth = 10,
    artworkHeight = 12,
    stitchCount = 7000,
    printLocations,
    rushOrder,
    sizeQuantities = {},
  } = params;

  // Calculate decoration cost per location
  let decorationTotal: number;
  let decorationCostPerPiece: number;
  
  if (printMethod === 'screen') {
    // Screen print: cost per piece × locations × quantity
    const costPerPiecePerLocation = calculateScreenPrintCostPerPiece(colorCount, quantity);
    decorationCostPerPiece = costPerPiecePerLocation * printLocations;
    decorationTotal = decorationCostPerPiece * quantity;
  } else if (printMethod === 'embroidery') {
    // Embroidery: cost per piece based on stitch count × locations × quantity
    const costPerPiecePerLocation = calculateEmbroideryCostPerPiece(stitchCount, quantity);
    decorationCostPerPiece = costPerPiecePerLocation * printLocations;
    decorationTotal = decorationCostPerPiece * quantity;
  } else {
    // DTF: calculate gang sheet cost for total quantity per location
    let totalDTFCost = 0;
    for (let loc = 0; loc < printLocations; loc++) {
      const dtfResult = calculateDTFCost(artworkWidth, artworkHeight, quantity);
      totalDTFCost += dtfResult.customerCost;
    }
    decorationTotal = totalDTFCost;
    decorationCostPerPiece = decorationTotal / quantity;
  }

  // Garment total (base price)
  const garmentTotal = garmentCostPerPiece * quantity;

  // Size upcharges for extended sizes (2XL+)
  const sizeUpchargeTotal = calculateSizeUpcharges(sizeQuantities);

  // Handling fee
  const handlingTotal = OVERHEAD_CONFIG.handlingFeePerPiece * quantity;

  // Subtotal before overhead (includes size upcharges)
  const subtotalBeforeOverhead = garmentTotal + sizeUpchargeTotal + decorationTotal + handlingTotal;

  // Overhead
  const overheadAmount = subtotalBeforeOverhead * OVERHEAD_CONFIG.overheadPercentage;
  const subtotal = subtotalBeforeOverhead + overheadAmount;

  // Rush fee
  const rushFee = rushOrder ? subtotal * OVERHEAD_CONFIG.rushOrderPremium : 0;
  const total = subtotal + rushFee;

  const pricePerPiece = quantity > 0 ? total / quantity : 0;

  return {
    printMethod,
    decorationCostPerPiece,
    decorationTotal,
    handlingTotal,
    subtotalBeforeOverhead,
    overheadAmount,
    subtotal,
    rushFee,
    total,
    pricePerPiece,
    breakdown: {
      garmentTotal,
      sizeUpchargeTotal,
      decorationTotal,
      handlingTotal,
      overheadAmount,
      rushFee,
    },
  };
}
