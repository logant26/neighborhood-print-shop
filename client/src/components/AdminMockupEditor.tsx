import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { X, RotateCcw, RotateCw, Shirt } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MockupPreview } from "@/components/MockupPreview";
import html2canvas from "html2canvas";
import type { SupplierProduct, SupplierVariant } from "@shared/schema";

interface DesignUpload {
  id: string;
  fileName: string;
  previewUrl: string | null;
  notes: string;
  location: string;
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
  colorCount: number;
}

interface LocationSetting {
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
  colorCount: number;
}

interface ColorVariant {
  colorName: string;
  colorCode?: string;
  colorHex?: string;
  imageUrl?: string;
  frontImage?: string;
  backImage?: string;
  backImageUrl?: string;
  sideImage?: string;
  sideImageUrl?: string;
  directSideImage?: string;
}

interface ProductFromOrder {
  name: string;
  color: string;
  imageUrl: string;
  styleNumber?: string;
  supplierStyleId?: string;
  quantity?: number;
}

interface SavedMockup {
  name: string;
  imageUrl: string;
}

interface AdminMockupEditorProps {
  isOpen: boolean;
  onClose: () => void;
  productsFromOrder: ProductFromOrder[];
  orderId: string;
  onMockupCreated: (mockup: { name: string; imageUrl: string }) => void;
}

const printLocations = [
  { id: 'front-center', label: 'Front Center', maxWidth: 12, maxHeight: 14 },
  { id: 'back-center', label: 'Back Center', maxWidth: 12, maxHeight: 14 },
  { id: 'left-chest', label: 'Left Chest', maxWidth: 4, maxHeight: 4 },
  { id: 'right-chest', label: 'Right Chest', maxWidth: 4, maxHeight: 4 },
  { id: 'left-sleeve', label: 'Left Sleeve', maxWidth: 3, maxHeight: 4 },
  { id: 'right-sleeve', label: 'Right Sleeve', maxWidth: 3, maxHeight: 4 },
];

export function AdminMockupEditor({ isOpen, onClose, productsFromOrder, orderId, onMockupCreated }: AdminMockupEditorProps) {
  const { toast } = useToast();
  const mockupRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [selectedProductIndex, setSelectedProductIndex] = useState(0);
  const [designs, setDesigns] = useState<DesignUpload[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(['front-center']);
  const [locationSettings, setLocationSettings] = useState<Record<string, LocationSetting>>({});
  const [designAssignments, setDesignAssignments] = useState<Record<string, string>>({});
  const [artworkStates, setArtworkStates] = useState<Record<string, any>>({});
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [mockupContainerWidth, setMockupContainerWidth] = useState(500);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [enrichedProducts, setEnrichedProducts] = useState<ProductFromOrder[]>([]);
  const [isEnriching, setIsEnriching] = useState(true);
  const [savedMockups, setSavedMockups] = useState<SavedMockup[]>([]);
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  
  // Debug: Log products received
  useEffect(() => {
    if (isOpen) {
      console.log('[MockupEditor] Opened with products:', productsFromOrder.length);
      productsFromOrder.forEach((p, i) => {
        console.log(`[MockupEditor] Product ${i}:`, { name: p.name, color: p.color, styleNumber: p.styleNumber });
      });
    }
  }, [isOpen, productsFromOrder]);
  
  // Reset all state when products change
  useEffect(() => {
    setSelectedProductIndex(0);
    setEnrichedProducts([]);
    setIsEnriching(true);
    setSelectedColor("");
    setSelectedLocations(['front-center']);
    setDesignAssignments({});
    setArtworkStates({});
    setLocationSettings({});
    setSavedMockups([]);
  }, [productsFromOrder]);
  
  // Helper to extract style number from product name (e.g., "Comfort Colors 1717" -> "1717")
  const extractStyleNumber = (name: string): string | null => {
    const match = name.match(/(\d{3,}[A-Z]?)/i);
    return match ? match[1] : null;
  };
  
  // Enrich products with fetched images if missing
  useEffect(() => {
    let cancelled = false;
    
    const fetchMissingImages = async () => {
      if (import.meta.env.DEV) console.log('[MockupEditor] Enriching products:', productsFromOrder.length);
      const enriched = await Promise.all(
        productsFromOrder.map(async (product) => {
          // Use styleNumber prop first (already extracted in CreateQuote), then extract from name
          const extractedStyleNumber = product.name ? extractStyleNumber(product.name) : null;
          const searchNumber = product.styleNumber || extractedStyleNumber || product.supplierStyleId;
          
          // ALWAYS look up in catalog - the supplierStyleId from order might be wrong
          // (e.g., "1717" is often set as supplierStyleId but it's actually the styleName,
          // the real supplierStyleId is "1822")
          let styleId: string | undefined;
          const lookupNumber = searchNumber || product.supplierStyleId;
          
          if (lookupNumber) {
            try {
              // Look up product by style number to get correct supplierStyleId
              const catalogRes = await fetch(`/api/catalog/products/by-style/${encodeURIComponent(lookupNumber)}`);
              const catalogData = await catalogRes.json();
              if (catalogData.success && catalogData.products?.[0]?.supplierStyleId) {
                styleId = catalogData.products[0].supplierStyleId;
                console.log(`[MockupEditor] Found supplierStyleId ${styleId} for style number ${lookupNumber}`);
              } else {
                console.log(`[MockupEditor] No product found for style number ${lookupNumber}`);
              }
            } catch (e) {
              console.error('[MockupEditor] Catalog lookup failed:', e);
            }
          }
          
          // Update product with extracted styleId
          const enrichedProduct = { 
            ...product, 
            styleNumber: styleId || product.styleNumber,
            supplierStyleId: styleId || product.supplierStyleId 
          };
          
          if (enrichedProduct.imageUrl) return enrichedProduct;
          if (!styleId) return enrichedProduct;
          
          try {
            const res = await fetch(`/api/ss-activewear/products/${styleId}`);
            const data = await res.json();
            // API returns colorFrontImage, not frontImage
            if (data.success && data.products?.[0]?.colorFrontImage) {
              return { ...enrichedProduct, imageUrl: data.products[0].colorFrontImage };
            }
          } catch {}
          return enrichedProduct;
        })
      );
      if (!cancelled) {
        setEnrichedProducts(enriched);
        setIsEnriching(false);
      }
    };
    
    if (productsFromOrder.length > 0) {
      fetchMissingImages();
    } else {
      setIsEnriching(false);
    }
    
    return () => { cancelled = true; };
  }, [productsFromOrder]);
  
  // Use all products - don't filter out those without style IDs
  const baseProducts = enrichedProducts.length > 0 ? enrichedProducts : productsFromOrder;
  const allProducts = baseProducts.length > 0 ? baseProducts : productsFromOrder;
  
  // Ensure selectedProductIndex is within bounds
  const safeIndex = allProducts.length > 0 ? Math.min(selectedProductIndex, allProducts.length - 1) : 0;
  const selectedProduct = allProducts[safeIndex];
  
  // Reset all product-specific state when product changes
  useEffect(() => {
    setSelectedColor("");
    setSelectedLocations(['front-center']);
    setDesignAssignments({});
    setLocationSettings({});
    setArtworkStates({});
  }, [safeIndex]);
  
  // Use styleNumber prop first (passed from CreateQuote with description extraction),
  // then try extracting from name as fallback
  const productStyleNumber = useMemo(() => {
    // Priority 1: Use styleNumber prop (already extracted correctly in CreateQuote)
    if (selectedProduct?.styleNumber) {
      console.log('[AdminMockup] Using styleNumber prop:', selectedProduct.styleNumber);
      return selectedProduct.styleNumber;
    }
    // Priority 2: Extract from product name
    if (selectedProduct?.name) {
      const match = selectedProduct.name.match(/(\d{3,}[A-Z]?)/i);
      if (match) {
        console.log('[AdminMockup] Extracted style from name:', match[1]);
        return match[1];
      }
    }
    return null;
  }, [selectedProduct?.styleNumber, selectedProduct?.name]);
  
  // Step 1: Look up catalog to get correct supplierStyleId (like customer builder)
  const { data: catalogLookup } = useQuery<{ success: boolean; products: any[] }>({
    queryKey: ['/api/catalog/products/by-style', productStyleNumber],
    queryFn: async () => {
      console.log('[AdminMockup] Catalog lookup for style:', productStyleNumber);
      const res = await fetch(`/api/catalog/products/by-style/${encodeURIComponent(productStyleNumber!)}`);
      return res.json();
    },
    enabled: !!productStyleNumber,
  });
  
  // Get the correct supplierStyleId from catalog - ONLY use catalog result, don't fallback to productStyleNumber yet
  const catalogSupplierStyleId = catalogLookup?.products?.[0]?.supplierStyleId;
  const catalogLookupComplete = catalogLookup !== undefined;
  
  // Step 2: Fetch from S&S API with correct ID (EXACTLY like customer OrderBuilder lines 431-438)
  // Only enable after catalog lookup completes to ensure we have the correct ID
  const { data: ssProductImages, isLoading: ssLoading } = useQuery<{ success: boolean; products: any[] }>({
    queryKey: ['/api/ss-activewear/products', catalogSupplierStyleId || productStyleNumber],
    queryFn: async () => {
      const styleId = catalogSupplierStyleId || productStyleNumber;
      console.log('[AdminMockup] S&S API fetch for ID:', styleId, '(catalog found:', !!catalogSupplierStyleId, ')');
      const res = await fetch(`/api/ss-activewear/products/${styleId}`);
      return res.json();
    },
    enabled: !!productStyleNumber && catalogLookupComplete,
  });
  
  // Check if this is a custom product (URL-imported like SanMar)
  const catalogProduct = catalogLookup?.products?.[0];
  const isCustomProduct = catalogProduct?.isCustomProduct || false;
  
  // Step 3: Try SanMar API as fallback (when S&S returns nothing)
  const ssHasNoProducts = ssProductImages?.success && (!ssProductImages?.products || ssProductImages.products.length === 0);
  const { data: sanmarProductImages } = useQuery<{ success: boolean; products: any[] }>({
    queryKey: ['/api/sanmar/products', productStyleNumber, selectedProduct?.color],
    queryFn: async () => {
      console.log('[AdminMockup] SanMar fallback fetch for style:', productStyleNumber);
      const colorParam = selectedProduct?.color ? `?color=${encodeURIComponent(selectedProduct.color)}` : '';
      const res = await fetch(`/api/sanmar/products/${productStyleNumber}${colorParam}`);
      return res.json();
    },
    enabled: !!productStyleNumber && ssHasNoProducts,
  });
  
  // Build color variants from S&S data (for S&S products)
  const ssColorVariants = useMemo(() => {
    const products = ssProductImages?.products || [];
    console.log('[AdminMockup] S&S products count:', products.length);
    const variantMap = new Map<string, ColorVariant>();
    
    products.forEach((p: any) => {
      if (p.colorName && !variantMap.has(p.colorName)) {
        variantMap.set(p.colorName, {
          colorName: p.colorName,
          colorCode: p.colorCode || '',
          colorHex: p.colorHex || '#ccc',
          imageUrl: p.colorFrontImage || '',
          backImage: p.colorBackImage || '',
          backImageUrl: p.colorBackImage || '',
          sideImage: p.colorSideImage || p.colorDirectSideImage || '',
          sideImageUrl: p.colorSideImage || p.colorDirectSideImage || '',
        });
      }
    });
    
    return Array.from(variantMap.values());
  }, [ssProductImages?.products]);
  
  // Build color variants from SanMar data (fallback for SanMar products)
  const sanmarColorVariants = useMemo(() => {
    const products = sanmarProductImages?.products || [];
    if (products.length === 0) return [];
    
    console.log('[AdminMockup] Using SanMar products:', products.length);
    console.log('[AdminMockup] SanMar colors available:', products.map((p: any) => p.colorName).join(', '));
    
    return products.map((p: any) => ({
      colorName: p.colorName || '',
      colorCode: '',
      colorHex: p.colorHex || '#ccc',
      imageUrl: p.colorFrontImage || '',
      backImage: p.colorBackImage || '',
      backImageUrl: p.colorBackImage || '',
      sideImage: p.colorSideImage || '',
      sideImageUrl: p.colorSideImage || '',
    })).filter((v: ColorVariant) => v.colorName);
  }, [sanmarProductImages?.products]);
  
  // Build color variants from catalog availableColors (for custom/URL-imported products)
  const catalogColorVariants = useMemo(() => {
    const availableColors = catalogProduct?.availableColors as any[] || [];
    if (!Array.isArray(availableColors) || availableColors.length === 0) return [];
    
    console.log('[AdminMockup] Using catalog availableColors:', availableColors.length);
    
    // Helper to ensure full URL for S&S images
    const toFullUrl = (path: string | undefined) => {
      if (!path) return '';
      if (path.startsWith('http')) return path;
      return `https://www.ssactivewear.com/${path}`;
    };
    
    return availableColors.map((c: any) => ({
      colorName: c.name || c.colorName || '',
      colorCode: '',
      colorHex: c.hexCode || c.colorHex || '#ccc',
      imageUrl: toFullUrl(c.imageUrl || c.image || catalogProduct?.imageUrl),
      backImage: '',
      backImageUrl: '',
      sideImage: '',
      sideImageUrl: '',
    })).filter((v: ColorVariant) => v.colorName);
  }, [catalogProduct?.availableColors, catalogProduct?.imageUrl]);
  
  // Use S&S variants if available, then SanMar, then catalog
  const finalColorVariants = ssColorVariants.length > 0 
    ? ssColorVariants 
    : (sanmarColorVariants.length > 0 ? sanmarColorVariants : catalogColorVariants);
  
  console.log('[AdminMockup] Final variants source:', 
    ssColorVariants.length > 0 ? 'S&S' : (sanmarColorVariants.length > 0 ? 'SanMar' : 'Catalog'),
    'count:', finalColorVariants.length,
    'colors:', finalColorVariants.slice(0, 5).map(v => v.colorName).join(', '));
  
  // Get direct image - prioritize S&S, then SanMar, then catalog
  const ssDirectImage = ssProductImages?.products?.[0]?.colorFrontImage || null;
  const sanmarDirectImage = sanmarProductImages?.products?.[0]?.colorFrontImage || null;
  const catalogDirectImage = catalogProduct?.imageUrl || null;
  
  // Compute the target color to match (memoized to avoid re-computation)
  const targetColor = useMemo(() => {
    let color = selectedProduct?.color?.toLowerCase().trim() || '';
    
    // If color is empty or "to be discussed", extract from product name
    if (!color || color === 'to be discussed') {
      const nameColorMatch = selectedProduct?.name?.match(/\s-\s+([^-]+?)$/i);
      if (nameColorMatch) {
        color = nameColorMatch[1].trim().toLowerCase();
      }
    }
    
    return color;
  }, [selectedProduct?.color, selectedProduct?.name]);
  
  // Set selected color when we get data - auto-match to product's color from order
  useEffect(() => {
    if (finalColorVariants.length > 0 && targetColor && targetColor !== 'to be discussed') {
      // Find matching variant
      const matchingVariant = finalColorVariants.find((v: ColorVariant) => {
        const variantColor = v.colorName?.toLowerCase().trim() || '';
        return variantColor === targetColor ||
          variantColor.includes(targetColor) ||
          targetColor.includes(variantColor);
      });
      
      if (matchingVariant) {
        // Only update if different from current selection
        if (selectedColor !== matchingVariant.colorName) {
          console.log('[MockupEditor] Auto-selecting color:', matchingVariant.colorName, 'for target:', targetColor);
          setSelectedColor(matchingVariant.colorName);
        }
        return;
      }
    }
    
    // Default to first color only if no color selected yet
    if (finalColorVariants.length > 0 && !selectedColor) {
      console.log('[MockupEditor] Defaulting to first color:', finalColorVariants[0]?.colorName);
      setSelectedColor(finalColorVariants[0]?.colorName || '');
    }
  }, [finalColorVariants, targetColor, safeIndex]);
  
  // Use finalColorVariants (S&S or catalog fallback)
  const colorVariants = finalColorVariants;
  
  // Get product image - prioritize S&S, then SanMar, then catalog, then product imageUrl
  const productImage = (selectedColor && finalColorVariants.find((v: ColorVariant) => v.colorName === selectedColor)?.imageUrl)
    || ssDirectImage
    || sanmarDirectImage
    || catalogDirectImage
    || selectedProduct?.imageUrl 
    || null;
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    setIsUploading(true);
    
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("orderId", orderId);
      formData.append("type", "artwork");
      
      try {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        const data = await res.json();
        
        if (data.success && data.url) {
          const newDesign: DesignUpload = {
            id: `design-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            fileName: file.name,
            previewUrl: data.url,
            notes: "",
            location: "front-center",
            artworkPreset: "custom",
            artworkWidth: 10,
            artworkHeight: 10,
            colorCount: 1,
          };
          setDesigns(prev => [...prev, newDesign]);
          // Auto-assign to front-center if it's the first design
          if (designs.length === 0) {
            setDesignAssignments(prev => ({ ...prev, 'front-center': newDesign.id }));
          }
          setSelectedDesignId(newDesign.id);
        }
      } catch (error) {
        console.error("Upload error:", error);
        toast({ title: "Upload Failed", description: "Could not upload artwork file", variant: "destructive" });
      }
    }
    
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };
  
  const removeDesign = (designId: string) => {
    setDesigns(prev => prev.filter(d => d.id !== designId));
    setDesignAssignments(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(loc => {
        if (updated[loc] === designId) delete updated[loc];
      });
      return updated;
    });
    if (selectedDesignId === designId) setSelectedDesignId(null);
  };
  
  const assignDesignToLocation = (locationId: string, designId: string | null) => {
    if (!designId) return;
    setDesignAssignments(prev => ({
      ...prev,
      [locationId]: designId
    }));
    if (!selectedLocations.includes(locationId)) {
      setSelectedLocations(prev => [...prev, locationId]);
    }
  };
  
  const toggleLocation = (locationId: string) => {
    if (selectedLocations.includes(locationId)) {
      setSelectedLocations(prev => prev.filter(l => l !== locationId));
      setDesignAssignments(prev => {
        const updated = { ...prev };
        delete updated[locationId];
        return updated;
      });
    } else {
      setSelectedLocations(prev => [...prev, locationId]);
    }
  };
  
  const updateLocationSetting = (locationId: string, setting: Partial<LocationSetting>) => {
    setLocationSettings(prev => ({
      ...prev,
      [locationId]: { ...(prev[locationId] || { artworkPreset: 'custom', artworkWidth: 10, artworkHeight: 10, colorCount: 1 }), ...setting }
    }));
  };
  
  const saveMockup = async () => {
    if (!mockupRef.current) return;
    
    setIsSaving(true);
    const mockupElement = mockupRef.current.querySelector('.mockup-capture-area') || mockupRef.current;
    
    try {
      const canvas = await html2canvas(mockupElement as HTMLElement, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
      
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b: Blob | null) => b ? resolve(b) : reject(new Error("Failed to create blob")), 'image/png', 0.95);
      });
      
      const formData = new FormData();
      formData.append("file", blob, `mockup-${Date.now()}.png`);
      formData.append("orderId", orderId);
      formData.append("type", "proof");
      
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      
      if (data.success && data.url) {
        const mockup = {
          name: `${selectedProduct?.name || 'Product'} - ${selectedProduct?.color || 'Mockup'}`,
          imageUrl: data.url,
        };
        setSavedMockups(prev => [...prev, mockup]);
        onMockupCreated(mockup);
        toast({ title: "Mockup Saved", description: "Your mockup has been added to the proof." });
      } else {
        throw new Error("Upload failed");
      }
    } catch (error) {
      console.error("Mockup capture error:", error);
      toast({ title: "Error", description: "Failed to save mockup", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const hasDesignAssigned = Object.keys(designAssignments).length > 0;
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-[90vh] p-0 gap-0 overflow-hidden">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b bg-background">
            <div>
              <h2 className="text-xl font-semibold">Mockup Creator</h2>
              <p className="text-sm text-muted-foreground">Help clients visualize your quote with a product mockup.</p>
            </div>
          </div>
          
          {/* Main Content - 3 Column Layout */}
          <div className="flex flex-1 overflow-hidden">
            {/* Left Sidebar - Product Selection */}
            <div className="w-64 border-r bg-muted/20 p-4 overflow-y-auto">
              <h3 className="font-medium mb-1">Choose a line item product</h3>
              {/* Temporary debug - will remove after confirming fix */}
              <p className="text-xs text-green-600 mb-1">Style: {productStyleNumber || 'none'} | Color: {selectedColor || 'none'}</p>
              <p className="text-xs text-muted-foreground mb-4">
                Start by picking a line item product to create a mockup for.
              </p>
              
              {allProducts.length === 0 ? (
                <div className="text-center py-8">
                  <Shirt className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No products available</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {allProducts.map((product, index) => (
                    <button
                      key={index}
                      onClick={() => setSelectedProductIndex(index)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        index === safeIndex 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-muted-foreground/30 bg-background'
                      }`}
                      data-testid={`button-select-product-${index}`}
                    >
                      <p className="font-medium text-sm truncate">
                        {product.styleNumber || 'Product'} - {
                          // Extract color from name if color field is empty/placeholder
                          (product.color && product.color.toLowerCase() !== 'to be discussed')
                            ? product.color
                            : (product.name?.match(/\s-\s+([^-]+?)$/)?.[1] || 'Default')
                        }
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{product.name}</p>
                      {product.quantity && (
                        <span className="inline-block mt-1 px-2 py-0.5 bg-muted text-xs rounded">
                          {product.quantity} items
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              
              {/* Saved Mockups */}
              {savedMockups.length > 0 && (
                <div className="mt-6">
                  <p className="text-xs text-muted-foreground mb-2">Saved Mockups</p>
                  <div className="flex flex-wrap gap-2">
                    {savedMockups.map((mockup, index) => (
                      <div key={index} className="relative group">
                        <img 
                          src={mockup.imageUrl} 
                          alt={mockup.name}
                          className="w-14 h-14 object-contain rounded border bg-white"
                        />
                        <button
                          onClick={() => setSavedMockups(prev => prev.filter((_, i) => i !== index))}
                          className="absolute -top-1 -right-1 bg-destructive text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            {/* Center - Product Preview */}
            <div className="flex-1 flex flex-col bg-muted/10 overflow-hidden">
              {/* View Controls */}
              <div className="flex items-center justify-center gap-2 p-3 border-b bg-background/50">
                {colorVariants.length > 0 && colorVariants.slice(0, 4).map((variant) => (
                  <button
                    key={variant.colorName}
                    onClick={() => setSelectedColor(variant.colorName)}
                    className={`w-10 h-10 rounded border-2 overflow-hidden transition-all ${
                      selectedColor === variant.colorName ? 'border-primary ring-2 ring-primary/30' : 'border-border'
                    }`}
                    title={variant.colorName}
                  >
                    {variant.imageUrl ? (
                      <img src={variant.imageUrl} alt={variant.colorName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full" style={{ backgroundColor: variant.colorHex }} />
                    )}
                  </button>
                ))}
                
              </div>
              
              {/* Rotate Controls - Only show when design is placed */}
              {hasDesignAssigned && (
                <div className="flex items-center justify-center gap-2 p-2 bg-background/80 border-b">
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="Undo">
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="Redo">
                    <RotateCw className="h-4 w-4" />
                  </Button>
                </div>
              )}
              
              {/* Product Mockup */}
              <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
                <div ref={mockupRef} className="max-w-lg w-full">
                  {productImage ? (
                    <MockupPreview
                      productImage={productImage}
                      productName={selectedProduct?.name || ''}
                      selectedLocations={selectedLocations}
                      locationSettings={locationSettings}
                      designs={designs}
                      printLocations={printLocations}
                      onUpdateLocationSettings={updateLocationSetting}
                      designAssignments={designAssignments}
                      onAssignDesign={assignDesignToLocation}
                      colorVariants={colorVariants}
                      onColorChange={setSelectedColor}
                      selectedColor={selectedColor}
                      onToggleLocation={toggleLocation}
                      artworkStates={artworkStates}
                      onArtworkStatesChange={setArtworkStates}
                      onContainerWidthChange={setMockupContainerWidth}
                    />
                  ) : (
                    <div className="aspect-square bg-muted/50 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <Shirt className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">Loading product image...</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {/* Right Sidebar - Imprint Designs */}
            <div className="w-72 border-l bg-muted/20 p-4 overflow-y-auto">
              <h3 className="font-medium mb-1">Add imprint designs</h3>
              <p className="text-xs text-muted-foreground mb-4">
                Add designs to a product mockup from an imprint.
              </p>
              
              <div className="flex gap-2 mb-6">
                {savedMockups.length > 0 && (
                  <Button 
                    onClick={() => {
                      setDesigns([]);
                      setDesignAssignments({});
                      setArtworkStates({});
                    }}
                    className="flex-1"
                    data-testid="button-new-mockup"
                  >
                    New Mockup
                  </Button>
                )}
                <Button 
                  variant="outline" 
                  onClick={onClose}
                  className={savedMockups.length > 0 ? "flex-1" : "w-full"}
                  data-testid="button-back-to-quote"
                >
                  Back to Quote
                </Button>
              </div>
              
              {/* Imprint Section */}
              <div className="border rounded-lg bg-background p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium text-sm">Imprint 1</span>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-primary hover:underline"
                    data-testid="button-add-design-inline"
                  >
                    +Design
                  </button>
                </div>
                
                {designs.length === 0 ? (
                  <Button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full"
                    data-testid="button-add-design"
                  >
                    {isUploading ? "Uploading..." : "Add Design"}
                  </Button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {designs.map(design => (
                      <div 
                        key={design.id} 
                        className={`relative group cursor-pointer rounded border-2 p-1 transition-all ${
                          selectedDesignId === design.id ? 'border-primary bg-primary/5' : 'border-border hover:border-muted-foreground/50'
                        }`}
                        onClick={() => {
                          setSelectedDesignId(design.id);
                          // Assign to front-center if not assigned anywhere
                          if (!Object.values(designAssignments).includes(design.id)) {
                            assignDesignToLocation('front-center', design.id);
                          }
                        }}
                      >
                        <img 
                          src={design.previewUrl || ''} 
                          alt={design.fileName}
                          className="h-14 w-14 object-contain"
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeDesign(design.id);
                          }}
                          className="absolute -top-1.5 -right-1.5 bg-muted-foreground text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Save Mockup Button */}
              {hasDesignAssigned && (
                <Button 
                  onClick={saveMockup}
                  disabled={isSaving}
                  className="w-full mt-4"
                  data-testid="button-save-mockup"
                >
                  {isSaving ? "Saving..." : "Save Mockup"}
                </Button>
              )}
              
              {/* Print Locations */}
              <div className="mt-6">
                <p className="text-xs text-muted-foreground mb-2">Print Locations</p>
                <div className="space-y-1">
                  {printLocations.map(loc => (
                    <button
                      key={loc.id}
                      onClick={() => {
                        toggleLocation(loc.id);
                        if (selectedDesignId && !designAssignments[loc.id]) {
                          assignDesignToLocation(loc.id, selectedDesignId);
                        }
                      }}
                      className={`w-full text-left px-3 py-2 text-sm rounded transition-colors ${
                        selectedLocations.includes(loc.id) 
                          ? 'bg-primary/10 text-primary' 
                          : 'hover:bg-muted'
                      }`}
                    >
                      {loc.label}
                      {designAssignments[loc.id] && (
                        <span className="ml-2 text-xs opacity-60">• Has design</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.ai,.eps,.svg,.pdf"
          multiple
          onChange={handleFileUpload}
          className="hidden"
        />
      </DialogContent>
    </Dialog>
  );
}
