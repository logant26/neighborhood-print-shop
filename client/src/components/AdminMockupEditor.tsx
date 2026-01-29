import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Plus, X, Check, Upload, ChevronLeft, ChevronRight, Search } from "lucide-react";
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
  colorHex?: string;
  imageUrl?: string;
  frontImage?: string;
  backImage?: string;
  sideImage?: string;
  directSideImage?: string;
}

interface ProductFromOrder {
  name: string;
  color: string;
  imageUrl: string;
  styleNumber?: string;
  supplierStyleId?: string;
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
  
  const [selectedProductIndex, setSelectedProductIndex] = useState(0);
  const [designs, setDesigns] = useState<DesignUpload[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(['front-center']);
  const [locationSettings, setLocationSettings] = useState<Record<string, LocationSetting>>({});
  const [designAssignments, setDesignAssignments] = useState<Record<string, string>>({});
  const [artworkStates, setArtworkStates] = useState<Record<string, any>>({});
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [mockupContainerWidth, setMockupContainerWidth] = useState(400);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [addedProducts, setAddedProducts] = useState<ProductFromOrder[]>([]);
  
  const allProducts = [...productsFromOrder, ...addedProducts];
  const selectedProduct = allProducts[selectedProductIndex];
  
  const { data: searchResults } = useQuery<{ success: boolean; products: SupplierProduct[] }>({
    queryKey: ['/api/supplier/products', 'search', productSearch],
    queryFn: async () => {
      if (!productSearch || productSearch.length < 2) return { success: true, products: [] };
      const res = await fetch(`/api/supplier/products?search=${encodeURIComponent(productSearch)}&limit=10`);
      return res.json();
    },
    enabled: productSearch.length >= 2,
  });
  
  const addProductFromSearch = (product: SupplierProduct) => {
    const newProduct: ProductFromOrder = {
      name: product.styleName,
      color: "",
      imageUrl: product.imageUrl || "",
      styleNumber: product.styleNumber,
      supplierStyleId: product.supplierStyleId,
    };
    setAddedProducts(prev => [...prev, newProduct]);
    setSelectedProductIndex(allProducts.length);
    setProductSearch("");
  };
  
  const { data: productDetail } = useQuery<{ success: boolean; product: SupplierProduct; variants: SupplierVariant[] }>({
    queryKey: ['/api/supplier/products', selectedProduct?.supplierStyleId || selectedProduct?.styleNumber],
    queryFn: async () => {
      const styleId = selectedProduct?.supplierStyleId || selectedProduct?.styleNumber;
      if (!styleId) throw new Error("No style ID");
      const res = await fetch(`/api/supplier/products/${styleId}`);
      return res.json();
    },
    enabled: !!(selectedProduct?.supplierStyleId || selectedProduct?.styleNumber),
  });
  
  const colorVariants: ColorVariant[] = productDetail?.variants?.reduce((acc: ColorVariant[], v) => {
    const existing = acc.find(c => c.colorName === v.colorName);
    if (!existing && v.colorName) {
      acc.push({
        colorName: v.colorName,
        colorHex: v.colorCode || '#ccc',
        imageUrl: v.imageUrl || selectedProduct?.imageUrl || '',
        frontImage: v.imageUrl || undefined,
      });
    }
    return acc;
  }, []) || [];
  
  const productImage = selectedColor 
    ? colorVariants.find(v => v.colorName === selectedColor)?.imageUrl || selectedProduct?.imageUrl
    : selectedProduct?.imageUrl;
  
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
            notes: '',
            location: 'front-center',
            artworkPreset: 'custom',
            artworkWidth: 10,
            artworkHeight: 12,
            colorCount: 1,
          };
          setDesigns(prev => [...prev, newDesign]);
          
          if (designs.length === 0 && selectedLocations.length > 0) {
            setDesignAssignments(prev => ({
              ...prev,
              [selectedLocations[0]]: newDesign.id,
            }));
          }
        }
      } catch (error) {
        toast({ title: "Upload Failed", description: `Failed to upload ${file.name}`, variant: "destructive" });
      }
    }
    
    setIsUploading(false);
    e.target.value = "";
  };
  
  const toggleLocation = (locationId: string) => {
    setSelectedLocations(prev => 
      prev.includes(locationId) 
        ? prev.filter(id => id !== locationId)
        : [...prev, locationId]
    );
  };
  
  const assignDesignToLocation = (locationId: string, designId: string | null) => {
    setDesignAssignments(prev => {
      const next = { ...prev };
      if (designId) {
        next[locationId] = designId;
      } else {
        delete next[locationId];
      }
      return next;
    });
  };
  
  const updateLocationSetting = (locationId: string, settings: Partial<LocationSetting>) => {
    setLocationSettings(prev => ({
      ...prev,
      [locationId]: { 
        artworkPreset: prev[locationId]?.artworkPreset || 'custom',
        artworkWidth: prev[locationId]?.artworkWidth || 10,
        artworkHeight: prev[locationId]?.artworkHeight || 12,
        colorCount: prev[locationId]?.colorCount || 1,
        ...settings 
      },
    }));
  };
  
  const removeDesign = (designId: string) => {
    setDesigns(prev => prev.filter(d => d.id !== designId));
    setDesignAssignments(prev => {
      const next = { ...prev };
      for (const key in next) {
        if (next[key] === designId) delete next[key];
      }
      return next;
    });
  };
  
  const captureMockup = async () => {
    const mockupElement = document.querySelector('[data-mockup-capture]');
    if (!mockupElement) {
      toast({ title: "Error", description: "Could not find mockup element", variant: "destructive" });
      return;
    }
    
    setIsSaving(true);
    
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
        onMockupCreated({
          name: `${selectedProduct?.name || 'Product'} - ${selectedProduct?.color || 'Mockup'}`,
          imageUrl: data.url,
        });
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
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Mockup for Proof</DialogTitle>
        </DialogHeader>
        
        <div className="grid lg:grid-cols-[1fr,350px] gap-6">
          <div className="space-y-4">
            {allProducts.length === 0 ? (
              <Card className="p-6 text-center">
                <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">No Products Selected</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Search for a product to start creating your mockup
                </p>
                <div className="relative max-w-sm mx-auto">
                  <Input
                    placeholder="Search products by name or style..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="pr-10"
                    data-testid="input-product-search"
                  />
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
                {searchResults?.products && searchResults.products.length > 0 && (
                  <div className="mt-3 border rounded-md divide-y max-h-64 overflow-y-auto text-left">
                    {searchResults.products.map((product) => (
                      <button
                        key={product.id}
                        onClick={() => addProductFromSearch(product)}
                        className="w-full p-3 flex items-center gap-3 hover:bg-muted/50 transition-colors"
                      >
                        {product.imageUrl && (
                          <img src={product.imageUrl} alt="" className="w-12 h-12 object-contain rounded bg-white" />
                        )}
                        <div>
                          <p className="font-medium text-sm">{product.styleName}</p>
                          <p className="text-xs text-muted-foreground">{product.styleNumber} - {product.brandName}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            ) : (
              <>
                {allProducts.length > 1 && (
                  <div className="flex items-center justify-between bg-muted/30 p-3 rounded-lg">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSelectedProductIndex(Math.max(0, selectedProductIndex - 1))}
                      disabled={selectedProductIndex === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="text-center">
                      <p className="text-sm font-medium">{selectedProduct?.name}</p>
                      <p className="text-xs text-muted-foreground">{selectedProduct?.color}</p>
                      <p className="text-xs text-muted-foreground">Product {selectedProductIndex + 1} of {allProducts.length}</p>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSelectedProductIndex(Math.min(allProducts.length - 1, selectedProductIndex + 1))}
                      disabled={selectedProductIndex === allProducts.length - 1}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
            
                <div ref={mockupRef}>
                  <MockupPreview
                    productImage={productImage || ''}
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
                </div>
              </>
            )}
          </div>
          
          <div className="space-y-4">
            <Card className="p-4">
              <Label className="text-sm font-medium mb-3 block">Upload Artwork</Label>
              <div className="flex flex-wrap gap-2 mb-3">
                {designs.map(design => (
                  <div key={design.id} className="relative group border rounded p-2 bg-muted/30">
                    <img 
                      src={design.previewUrl || ''} 
                      alt={design.fileName}
                      className="h-16 w-16 object-contain"
                    />
                    <button
                      onClick={() => removeDesign(design.id)}
                      className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <p className="text-[10px] text-center truncate max-w-[64px] mt-1">{design.fileName}</p>
                  </div>
                ))}
              </div>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*,.ai,.eps,.svg,.pdf"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button variant="outline" size="sm" className="w-full" asChild disabled={isUploading}>
                  <span>
                    <Upload className="h-4 w-4 mr-2" />
                    {isUploading ? "Uploading..." : "Add Artwork Files"}
                  </span>
                </Button>
              </label>
            </Card>
            
            <Card className="p-4">
              <Label className="text-sm font-medium mb-3 block">Print Locations</Label>
              <p className="text-xs text-muted-foreground mb-3">
                {designs.length > 1 ? "Tap to choose which design goes where" : "Tap to add design to locations"}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {printLocations.map(location => {
                  const isActive = selectedLocations.includes(location.id);
                  const assignedDesign = designs.find(d => d.id === designAssignments[location.id]);
                  return (
                    <button
                      key={location.id}
                      onClick={() => {
                        if (designs.length === 0) return;
                        toggleLocation(location.id);
                        if (!isActive && designs.length > 0) {
                          assignDesignToLocation(location.id, designs[0].id);
                        } else if (isActive) {
                          assignDesignToLocation(location.id, null);
                        }
                      }}
                      className={`flex items-center gap-2 p-2 rounded-md border text-left text-sm transition-colors ${
                        isActive ? 'border-primary bg-primary/10' : 'border-muted hover:bg-muted/50'
                      } ${designs.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="w-8 h-8 rounded bg-muted/50 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {assignedDesign?.previewUrl ? (
                          <img src={assignedDesign.previewUrl} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <Plus className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <span className={isActive ? 'font-medium' : ''}>{location.label}</span>
                      {isActive && <Check className="h-4 w-4 text-primary ml-auto" />}
                    </button>
                  );
                })}
              </div>
            </Card>
            
            <Button 
              className="w-full" 
              onClick={captureMockup}
              disabled={isSaving || designs.length === 0}
            >
              {isSaving ? "Saving..." : "Save Mockup to Proof"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
