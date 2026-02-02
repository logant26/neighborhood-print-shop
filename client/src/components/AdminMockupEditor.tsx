import { useState, useRef, useEffect } from "react";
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
  const [directImageUrl, setDirectImageUrl] = useState<string | null>(null);
  const [directColorVariants, setDirectColorVariants] = useState<ColorVariant[]>([]);
  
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
    setDirectImageUrl(null);
    setDirectColorVariants([]);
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
      const enriched = await Promise.all(
        productsFromOrder.map(async (product) => {
          // Extract style number from product name (e.g., "Next Level 3600" -> "3600")
          const extractedStyleNumber = product.name ? extractStyleNumber(product.name) : null;
          const searchNumber = product.styleNumber || extractedStyleNumber;
          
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
    setDirectImageUrl(null);
    setDirectColorVariants([]);
  }, [safeIndex]);
  
  // DIRECT IMAGE FETCH - simple approach that mirrors customer OrderBuilder
  // Uses safeIndex as key dependency to ensure it runs when product changes
  const [fetchKey, setFetchKey] = useState(0);
  
  // Force refetch when safeIndex changes
  useEffect(() => {
    setFetchKey(prev => prev + 1);
  }, [safeIndex]);
  
  useEffect(() => {
    if (!selectedProduct) return;
    
    let cancelled = false;
    
    const fetchImage = async () => {
      // Extract style number from product name (e.g., "Comfort Colors 1717" -> "1717")
      const nameMatch = selectedProduct.name?.match(/(\d{3,}[A-Z]?)/i);
      const extractedStyle = nameMatch ? nameMatch[1] : null;
      const styleToLookup = extractedStyle || selectedProduct.styleNumber || selectedProduct.supplierStyleId;
      
      if (!styleToLookup) {
        console.log('[DirectFetch] No style to lookup from:', selectedProduct.name);
        return;
      }
      
      console.log('[DirectFetch] Starting fetch for style:', styleToLookup, 'from product:', selectedProduct.name);
      
      try {
        // Step 1: Get the correct supplierStyleId from catalog
        const catalogRes = await fetch(`/api/catalog/products/by-style/${encodeURIComponent(styleToLookup)}`);
        const catalogData = await catalogRes.json();
        
        if (cancelled) return;
        
        let supplierStyleId = styleToLookup;
        if (catalogData.success && catalogData.products?.[0]?.supplierStyleId) {
          supplierStyleId = catalogData.products[0].supplierStyleId;
          console.log('[DirectFetch] Catalog lookup: display style', styleToLookup, '-> API ID', supplierStyleId);
        } else {
          console.log('[DirectFetch] No catalog match, using raw style:', styleToLookup);
        }
        
        // Step 2: Fetch from S&S API with correct ID
        const ssRes = await fetch(`/api/ss-activewear/products/${supplierStyleId}`);
        const ssData = await ssRes.json();
        
        if (cancelled) return;
        
        console.log('[DirectFetch] S&S API response:', ssData.success, ssData.products?.length || 0, 'products');
        
        if (ssData.success && ssData.products?.length > 0) {
          // Build color variants from S&S data
          const variantMap = new Map<string, ColorVariant>();
          ssData.products.forEach((p: any) => {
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
          
          const variants = Array.from(variantMap.values());
          console.log('[DirectFetch] Built', variants.length, 'color variants');
          
          if (cancelled) return;
          
          setDirectColorVariants(variants);
          
          // Find matching color or use first
          const productColor = selectedProduct.color?.toLowerCase() || '';
          const matchingVariant = variants.find(v => 
            v.colorName?.toLowerCase() === productColor ||
            v.colorName?.toLowerCase().includes(productColor) ||
            productColor.includes(v.colorName?.toLowerCase() || '')
          );
          
          const imageUrl = matchingVariant?.imageUrl || variants[0]?.imageUrl || ssData.products[0].colorFrontImage;
          console.log('[DirectFetch] Final image URL:', imageUrl, 'for color:', matchingVariant?.colorName || variants[0]?.colorName);
          
          setDirectImageUrl(imageUrl);
          
          if (matchingVariant) {
            setSelectedColor(matchingVariant.colorName);
          } else if (variants[0]) {
            setSelectedColor(variants[0].colorName);
          }
        } else {
          console.log('[DirectFetch] No products returned from S&S API');
        }
      } catch (e) {
        console.error('[DirectFetch] Error:', e);
      }
    };
    
    fetchImage();
    
    return () => { cancelled = true; };
  }, [fetchKey, selectedProduct]);
  
  const styleIdForQuery = selectedProduct?.supplierStyleId || selectedProduct?.styleNumber || "";
  
  const { data: productDetail } = useQuery<{ success: boolean; products: any[] }>({
    queryKey: ['/api/ss-activewear/products', styleIdForQuery],
    queryFn: async () => {
      if (!styleIdForQuery) return { success: false, products: [] };
      console.log(`[MockupEditor] Fetching S&S API for styleId: ${styleIdForQuery}`);
      const res = await fetch(`/api/ss-activewear/products/${styleIdForQuery}`);
      const data = await res.json();
      console.log(`[MockupEditor] S&S API result:`, data.success, data.products?.length || 0, 'products');
      return data;
    },
    enabled: !!styleIdForQuery && !isEnriching,
  });
  
  const colorVariants: ColorVariant[] = productDetail?.products?.reduce((acc: ColorVariant[], v: any) => {
    const existing = acc.find(c => c.colorName === v.colorName);
    if (!existing && v.colorName) {
      // API returns colorFrontImage/colorBackImage/colorSideImage, not frontImage/backImage/sideImage
      acc.push({
        colorName: v.colorName,
        colorHex: v.colorHex || v.color1 || '#ccc',
        imageUrl: v.colorFrontImage || selectedProduct?.imageUrl || '',
        frontImage: v.colorFrontImage || undefined,
        backImage: v.colorBackImage || undefined,
        sideImage: v.colorSideImage || undefined,
        directSideImage: v.colorDirectSideImage || undefined,
      });
    }
    return acc;
  }, []) || [];
  
  // Auto-select color matching the product's color when variants load
  useEffect(() => {
    if (!selectedColor && selectedProduct?.color && colorVariants.length > 0) {
      const productColor = selectedProduct.color.toLowerCase();
      const matchingVariant = colorVariants.find(v => 
        v.colorName?.toLowerCase() === productColor ||
        v.colorName?.toLowerCase().includes(productColor) ||
        productColor.includes(v.colorName?.toLowerCase())
      );
      if (matchingVariant?.colorName) {
        setSelectedColor(matchingVariant.colorName);
      } else if (colorVariants[0]?.colorName) {
        // Default to first color if no match found
        setSelectedColor(colorVariants[0].colorName);
      }
    }
  }, [selectedProduct?.color, colorVariants, selectedColor]);
  
  // Get product image - prioritize direct fetch result, then fall back to other sources
  // Use directColorVariants if available, otherwise fall back to colorVariants from query
  const activeColorVariants = directColorVariants.length > 0 ? directColorVariants : colorVariants;
  const fetchedProductImage = productDetail?.products?.[0]?.colorFrontImage;
  
  // Priority: directImageUrl > color variant match > selectedProduct.imageUrl > query result
  const productImage = directImageUrl 
    || (selectedColor && activeColorVariants.find(v => v.colorName === selectedColor)?.imageUrl)
    || selectedProduct?.imageUrl 
    || fetchedProductImage;
  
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
                        {product.styleNumber || 'Product'} - {product.color || 'Default'}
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
                      colorVariants={activeColorVariants}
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
