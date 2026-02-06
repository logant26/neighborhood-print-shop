import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { X, RotateCcw, RotateCw, Shirt, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MockupPreview } from "@/components/MockupPreview";
import html2canvas from "html2canvas";
import type { SupplierProduct, SupplierVariant } from "@shared/schema";
import { PRINT_LOCATION_SPECS } from "@shared/pricing";

const getFileTypeInfo = (fileName: string): { extension: string; label: string; color: string; isVector: boolean } => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'ai':
      return { extension: 'AI', label: 'Adobe Illustrator', color: 'bg-orange-500', isVector: true };
    case 'eps':
      return { extension: 'EPS', label: 'Vector File', color: 'bg-purple-500', isVector: true };
    case 'pdf':
      return { extension: 'PDF', label: 'PDF Document', color: 'bg-red-500', isVector: true };
    case 'svg':
      return { extension: 'SVG', label: 'Vector File', color: 'bg-green-500', isVector: false };
    case 'png':
      return { extension: 'PNG', label: 'PNG Image', color: 'bg-blue-500', isVector: false };
    case 'jpg':
    case 'jpeg':
      return { extension: 'JPG', label: 'JPEG Image', color: 'bg-blue-400', isVector: false };
    default:
      return { extension: ext.toUpperCase(), label: 'File', color: 'bg-gray-500', isVector: true };
  }
};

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

const getDefaultLocationSetting = (locationId: string): LocationSetting => {
  const locationSpec = PRINT_LOCATION_SPECS[locationId];
  if (locationSpec) {
    return {
      artworkPreset: 'custom',
      artworkWidth: locationSpec.defaultWidth,
      artworkHeight: locationSpec.defaultHeight,
      colorCount: 1,
    };
  }
  return {
    artworkPreset: 'full-front',
    artworkWidth: 11,
    artworkHeight: 13,
    colorCount: 1,
  };
};

export function AdminMockupEditor({ isOpen, onClose, productsFromOrder, orderId, onMockupCreated }: AdminMockupEditorProps) {
  const { toast } = useToast();
  const mockupRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  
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
  
  // Track previous product index - declared early so it can be reset on dialog open
  const prevIndexRef = useRef<number>(-1);
  
  
  // Reset all state when dialog opens or products change
  useEffect(() => {
    if (isOpen) {
      setSelectedProductIndex(0);
      setEnrichedProducts([]);
      setIsEnriching(true);
      setSelectedColor("");
      setSelectedLocations(['front-center']);
      setDesignAssignments({});
      setArtworkStates({});
      setLocationSettings({});
      setSavedMockups([]);
      // Reset the ref so color matching detects as "product changed"
      prevIndexRef.current = -1;
    }
  }, [isOpen, productsFromOrder]);
  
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
              }
            } catch (e) {
              // Catalog lookup failed - continue without enrichment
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
      return selectedProduct.styleNumber;
    }
    // Priority 2: Extract from product name
    if (selectedProduct?.name) {
      const match = selectedProduct.name.match(/(\d{3,}[A-Z]?)/i);
      if (match) {
        return match[1];
      }
    }
    return null;
  }, [selectedProduct?.styleNumber, selectedProduct?.name]);
  
  // CONSOLIDATED: Single API call that handles catalog lookup + S&S/SanMar fetch
  // This eliminates the race conditions from multi-step queries
  const { data: mockupProductData, isLoading: productLoading } = useQuery<{ 
    success: boolean; 
    products: any[]; 
    source: string;
    catalogProduct: any;
  }>({
    queryKey: ['/api/admin/mockup-product', productStyleNumber, selectedProduct?.color],
    queryFn: async () => {
      const colorParam = selectedProduct?.color ? `?color=${encodeURIComponent(selectedProduct.color)}` : '';
      const res = await fetch(`/api/admin/mockup-product/${encodeURIComponent(productStyleNumber!)}${colorParam}`);
      return res.json();
    },
    enabled: !!productStyleNumber,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes to prevent flicker
  });
  
  // Build color variants from consolidated API response
  const finalColorVariants = useMemo(() => {
    const products = mockupProductData?.products || [];
    if (products.length === 0) return [];
    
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
  }, [mockupProductData?.products, mockupProductData?.source]);
  
  // Get direct image from the first product
  const directImage = mockupProductData?.products?.[0]?.colorFrontImage || 
    mockupProductData?.catalogProduct?.imageUrl || null;
  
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
    if (finalColorVariants.length === 0) return;
    
    const productChanged = prevIndexRef.current !== safeIndex;
    prevIndexRef.current = safeIndex;
    
    // Check if current selectedColor is valid in the new variants
    const selectedColorIsValid = selectedColor && 
      finalColorVariants.some((v: ColorVariant) => v.colorName === selectedColor);
    
    // Find matching variant for target color
    let matchingVariant: ColorVariant | undefined;
    if (targetColor && targetColor !== 'to be discussed') {
      matchingVariant = finalColorVariants.find((v: ColorVariant) => {
        const variantColor = v.colorName?.toLowerCase().trim() || '';
        return variantColor === targetColor ||
          variantColor.includes(targetColor) ||
          targetColor.includes(variantColor);
      });
    }
    
    // Determine what color to set
    if (productChanged) {
      // Product switched - always set to matching color or first available
      const newColor = matchingVariant?.colorName || finalColorVariants[0]?.colorName || '';
      setSelectedColor(newColor);
    } else if (!selectedColorIsValid) {
      // Selected color is not valid for current variants - reset to matching or first
      const newColor = matchingVariant?.colorName || finalColorVariants[0]?.colorName || '';
      setSelectedColor(newColor);
    } else if (matchingVariant && matchingVariant.colorName !== selectedColor) {
      // We have a better match for targetColor - use it (handles async variant loading)
      setSelectedColor(matchingVariant.colorName);
    }
    // If product hasn't changed, selection is valid, and matches target - keep it
  }, [finalColorVariants, targetColor, safeIndex, selectedColor]);
  
  // Use finalColorVariants
  const colorVariants = finalColorVariants;
  
  // Get product image - prioritize selected color variant, with smart fallback to targetColor match
  // Show loading state while API is fetching to prevent wrong cached image flash
  const productImage = useMemo(() => {
    // While API is loading, return null to show loading state
    // This prevents the wrong cached image from flashing
    if (productLoading && finalColorVariants.length === 0) {
      return null;
    }
    
    // First priority: selected color's image
    if (selectedColor) {
      const variant = finalColorVariants.find((v: ColorVariant) => v.colorName === selectedColor);
      if (variant?.imageUrl) return variant.imageUrl;
    }
    
    // If we have variants but no selectedColor, compute what the color SHOULD be based on targetColor
    // This avoids the flash of wrong color while still showing something
    if (finalColorVariants.length > 0 && !selectedColor) {
      // Try to find the matching variant for targetColor (same logic as the effect)
      const matchingVariant = finalColorVariants.find((v: ColorVariant) => {
        const variantColor = v.colorName?.toLowerCase().trim() || '';
        const target = targetColor?.toLowerCase().trim() || '';
        return target && (
          variantColor === target ||
          variantColor.includes(target) ||
          target.includes(variantColor)
        );
      });
      
      // Use matching variant image, or first variant as fallback
      const bestVariant = matchingVariant || finalColorVariants[0];
      if (bestVariant?.imageUrl) return bestVariant.imageUrl;
    }
    
    // Fallback chain for when we have no variants AND not loading
    // (e.g., product not found in S&S catalog)
    if (!productLoading) {
      return directImage || selectedProduct?.imageUrl || null;
    }
    
    return null;
  }, [selectedColor, finalColorVariants, directImage, selectedProduct?.imageUrl, targetColor, productLoading]);
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    setIsUploading(true);
    
    const vectorExtensions = ['.ai', '.eps', '.pdf'];
    
    for (const file of Array.from(files)) {
      const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      const isVector = vectorExtensions.includes(ext);
      const isImage = file.type.startsWith('image/') || ext === '.svg';
      
      const designId = `design-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      try {
        const uploadFormData = new FormData();
        uploadFormData.append("file", file);
        uploadFormData.append("orderId", orderId);
        uploadFormData.append("type", "artwork");
        
        const uploadRes = await fetch("/api/admin/upload", {
          method: "POST",
          body: uploadFormData,
          credentials: "include",
        });
        const uploadData = await uploadRes.json();
        
        if (!uploadData.success || !uploadData.url) {
          toast({ title: "Upload Failed", description: "Could not upload artwork file", variant: "destructive" });
          continue;
        }
        
        let previewUrl: string | null = null;
        
        if (isVector) {
          previewUrl = null;
          
          const newDesign: DesignUpload = {
            id: designId,
            fileName: file.name,
            previewUrl: null,
            notes: "",
            location: "front-center",
            artworkPreset: "custom",
            artworkWidth: 10,
            artworkHeight: 10,
            colorCount: 1,
          };
          setDesigns(prev => [...prev, newDesign]);
          if (designs.length === 0) {
            setDesignAssignments(prev => ({ ...prev, 'front-center': newDesign.id }));
            setLocationSettings(prev => ({
              ...prev,
              'front-center': prev['front-center'] || getDefaultLocationSetting('front-center')
            }));
          }
          setSelectedDesignId(newDesign.id);
          
          const convertFormData = new FormData();
          convertFormData.append("file", file);
          
          try {
            const convertRes = await fetch("/api/convert-vector", {
              method: "POST",
              body: convertFormData,
            });
            if (convertRes.ok) {
              const convertData = await convertRes.json();
              if (convertData.success && convertData.previewUrl) {
                setDesigns(prev => prev.map(d => 
                  d.id === designId ? { ...d, previewUrl: convertData.previewUrl } : d
                ));
              } else {
                console.warn('Vector conversion response:', convertData);
                toast({ title: "Preview Unavailable", description: `Could not generate preview for ${file.name}. The file is saved and can still be used.` });
              }
            } else {
              const errText = await convertRes.text().catch(() => 'Unknown error');
              console.warn('Vector conversion failed:', convertRes.status, errText);
              toast({ title: "Preview Unavailable", description: `Could not generate preview for ${file.name}. The file is saved and can still be used.` });
            }
          } catch (err) {
            console.error('Vector conversion error:', err);
            toast({ title: "Preview Unavailable", description: `Could not generate preview for ${file.name}. The file is saved and can still be used.` });
          }
        } else if (isImage) {
          previewUrl = uploadData.url;
          
          const newDesign: DesignUpload = {
            id: designId,
            fileName: file.name,
            previewUrl,
            notes: "",
            location: "front-center",
            artworkPreset: "custom",
            artworkWidth: 10,
            artworkHeight: 10,
            colorCount: 1,
          };
          setDesigns(prev => [...prev, newDesign]);
          if (designs.length === 0) {
            setDesignAssignments(prev => ({ ...prev, 'front-center': newDesign.id }));
            setLocationSettings(prev => ({
              ...prev,
              'front-center': prev['front-center'] || getDefaultLocationSetting('front-center')
            }));
          }
          setSelectedDesignId(newDesign.id);
        } else {
          const newDesign: DesignUpload = {
            id: designId,
            fileName: file.name,
            previewUrl: null,
            notes: "",
            location: "front-center",
            artworkPreset: "custom",
            artworkWidth: 10,
            artworkHeight: 10,
            colorCount: 1,
          };
          setDesigns(prev => [...prev, newDesign]);
          if (designs.length === 0) {
            setDesignAssignments(prev => ({ ...prev, 'front-center': newDesign.id }));
            setLocationSettings(prev => ({
              ...prev,
              'front-center': prev['front-center'] || getDefaultLocationSetting('front-center')
            }));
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
  
  const selectedLocationsRef = useRef(selectedLocations);
  selectedLocationsRef.current = selectedLocations;

  const assignDesignToLocation = (locationId: string, designId: string | null) => {
    setDesignAssignments(prev => {
      if (designId === null) {
        const updated = { ...prev };
        delete updated[locationId];
        return updated;
      }
      return { ...prev, [locationId]: designId };
    });

    if (designId !== null) {
      setSelectedLocations(prev =>
        prev.includes(locationId) ? prev : [...prev, locationId]
      );
      setLocationSettings(prev => ({
        ...prev,
        [locationId]: prev[locationId] || getDefaultLocationSetting(locationId)
      }));
    }
  };
  
  const toggleLocation = (locationId: string) => {
    const wasSelected = selectedLocationsRef.current.includes(locationId);

    if (wasSelected) {
      setSelectedLocations(prev => prev.filter(l => l !== locationId));
      setDesignAssignments(prev => {
        const updated = { ...prev };
        delete updated[locationId];
        return updated;
      });
      setLocationSettings(prev => {
        const updated = { ...prev };
        delete updated[locationId];
        return updated;
      });
    } else {
      setSelectedLocations(prev =>
        prev.includes(locationId) ? prev : [...prev, locationId]
      );
      setLocationSettings(prev => ({
        ...prev,
        [locationId]: prev[locationId] || getDefaultLocationSetting(locationId),
      }));
    }
  };
  
  const updateLocationSetting = (locationId: string, setting: Partial<LocationSetting>) => {
    setLocationSettings(prev => ({
      ...prev,
      [locationId]: { ...(prev[locationId] || getDefaultLocationSetting(locationId)), ...setting }
    }));
  };
  
  const saveMockup = async () => {
    if (!mockupRef.current) return;
    
    setIsSaving(true);
    const mockupElement = mockupRef.current.querySelector('.mockup-capture-area') || mockupRef.current;
    
    try {
      mockupElement.classList.add('capturing');
      
      const canvas = await html2canvas(mockupElement as HTMLElement, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
      
      mockupElement.classList.remove('capturing');
      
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
      mockupElement.classList.remove('capturing');
      console.error("Mockup capture error:", error);
      toast({ title: "Error", description: "Failed to save mockup", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const hasDesignAssigned = Object.keys(designAssignments).length > 0;
  
  // Handle ESC key to close and focus management
  useEffect(() => {
    if (!isOpen) return;
    
    // Focus the close button when modal opens
    setTimeout(() => closeButtonRef.current?.focus(), 0);
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
  
  if (!isOpen) return null;
  
  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mockup-editor-title"
      data-testid="mockup-editor-overlay"
    >
      {/* Backdrop - prevent close on click to avoid accidental dismissal during editing */}
      <div 
        className="absolute inset-0 bg-black/80" 
        data-testid="mockup-editor-backdrop"
      />
      {/* Content */}
      <div className="relative z-10 max-w-[95vw] max-h-[95vh] w-full h-[90vh] bg-background border rounded-lg shadow-lg overflow-hidden">
        {/* Close button */}
        <button
          ref={closeButtonRef}
          onClick={onClose}
          className="absolute right-4 top-4 z-20 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          data-testid="button-close-mockup-editor"
          aria-label="Close mockup editor"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b bg-background">
            <div>
              <h2 id="mockup-editor-title" className="text-xl font-semibold">Mockup Creator</h2>
              <p className="text-sm text-muted-foreground">Help clients visualize your quote with a product mockup.</p>
            </div>
          </div>
          
          {/* Main Content - 3 Column Layout */}
          <div className="flex flex-1 min-h-0">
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
            <div className="flex-1 flex flex-col bg-muted/10 overflow-visible">
              {/* View Controls - Empty placeholder boxes for custom garments */}
              <div className="flex items-center justify-center gap-2 p-3 border-b bg-background/50">
                {/* These are empty slots - not connected to product colors */}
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
              <div className="flex-1 flex items-center justify-center p-6 overflow-visible">
                <div ref={mockupRef} className="max-w-2xl w-full">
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
                        {(() => {
                          const fileInfo = getFileTypeInfo(design.fileName);
                          const isRenderableImage = design.previewUrl && (
                            design.previewUrl.startsWith('data:image/') ||
                            /\.(png|jpg|jpeg|gif|webp|svg)(\?|$)/i.test(design.previewUrl) ||
                            !fileInfo.isVector
                          );
                          return isRenderableImage ? (
                            <img 
                              src={design.previewUrl || ''} 
                              alt={design.fileName}
                              className="h-14 w-14 object-contain"
                            />
                          ) : (
                            <div className="h-14 w-14 flex flex-col items-center justify-center bg-muted rounded">
                              <div className={`${fileInfo.color} text-white text-[8px] font-bold px-1 rounded`}>
                                {fileInfo.extension}
                              </div>
                              <FileText className="h-4 w-4 text-muted-foreground mt-1" />
                            </div>
                          );
                        })()}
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
      </div>
    </div>
  );
}
