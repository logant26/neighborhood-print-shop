import { useState, useMemo, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { ArrowLeft, Plus, Trash2, Send, Search, Package, Palette, DollarSign, Settings2, FolderPlus, ChevronDown, ChevronRight, ImageIcon, Upload, X, Wand2 } from "lucide-react";
import { AdminMockupEditor } from "@/components/AdminMockupEditor";
import { 
  SCREEN_PRINT_FACILITY_COSTS, 
  EMBROIDERY_FACILITY_COSTS,
  DTF_CONFIG,
  DTF_GANG_SHEET_COSTS,
  OVERHEAD_CONFIG,
  calculateScreenPrintCostPerPiece,
  calculateEmbroideryCostPerPiece,
  calculateDTFCost,
} from "@shared/pricing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

// Size categories for organization
const INFANT_SIZES = ['6M', '12M', '18M', '24M'];
const TODDLER_SIZES = ['2T', '3T', '4T', '5T'];
const YOUTH_SIZES = ['Youth-XS', 'Youth-S', 'Youth-M', 'Youth-L', 'Youth-XL'];
const ADULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const OTHER_SIZES = ['OSFA', 'Other'];

const ALL_SIZES = [...INFANT_SIZES, ...TODDLER_SIZES, ...YOUTH_SIZES, ...ADULT_SIZES, ...OTHER_SIZES];

interface SupplierProduct {
  id: string;
  styleName: string;
  brandName: string;
  basePrice: string;
  imageUrl?: string;
  categoryId?: string;
  supplierStyleId?: string;
}

interface SSProductData {
  colorName: string;
  colorCode?: string;
  colorFrontImage?: string;
  colorBackImage?: string;
  colorSideImage?: string;
}

interface ColorData {
  colorName: string;
  colorFrontImage?: string;
  colorBackImage?: string;
  colorSideImage?: string;
}

interface ProductVariant {
  id: string;
  colorName: string;
  sizeName: string;
  price?: string;
}

interface SizeQuantities {
  [size: string]: number;
}

interface LineItem {
  id: string;
  categoryId: string;
  productId: string | null;
  supplierStyleId: string | null;
  productName: string;
  color: string;
  imageUrl: string | null;
  availableColors: string[];
  colorData: ColorData[];
  description: string;
  sizeQuantities: SizeQuantities;
  unitPrice: number;
  imprints: Imprint[];
}

type DecorationMethod = 'screen' | 'dtf' | 'embroidery';

interface Imprint {
  id: string;
  location: string;
  method: DecorationMethod;
  colors: number;           // For screen print
  stitchCount: number;      // For embroidery (in thousands, e.g., 7 = 7000 stitches)
  artworkWidth: number;     // For DTF (inches)
  artworkHeight: number;    // For DTF (inches)
  artworkX: number;         // X position (percentage)
  artworkY: number;         // Y position (percentage)
  artworkRotation: number;  // Rotation in degrees
  description: string;
  artworkUrl: string | null;  // Uploaded artwork preview URL
  artworkFileName: string | null;  // Original file name
}

interface Fee {
  id: string;
  name: string;
  description: string;
  quantity: number;
  amount: number;
  isTaxed: boolean;
}

const IMPRINT_LOCATIONS = ['Front', 'Back', 'Left Chest', 'Right Chest', 'Left Sleeve', 'Right Sleeve'];

// Default visible sizes (adult sizes by default)
const DEFAULT_VISIBLE_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']);

interface Category {
  id: string;
  name: string;
  isExpanded: boolean;
}

interface DraggableArtworkProps {
  artworkUrl: string;
  widthPx: number;
  heightPx: number;
  posX: number;
  posY: number;
  containerWidth: number;
  containerHeight: number;
  pixelsPerInch: number;
  onUpdate: (newWidth: number, newHeight: number, newX: number, newY: number) => void;
}

function DraggableArtwork({ 
  artworkUrl, widthPx, heightPx, posX, posY, 
  containerWidth, containerHeight, pixelsPerInch, onUpdate 
}: DraggableArtworkProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: posX, y: posY });
  const [startSize, setStartSize] = useState({ w: widthPx, h: heightPx });
  const artRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent, action: 'drag' | 'resize', corner?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (action === 'drag') {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setStartPos({ x: posX, y: posY });
    } else if (action === 'resize' && corner) {
      setIsResizing(corner);
      setDragStart({ x: e.clientX, y: e.clientY });
      setStartSize({ w: widthPx, h: heightPx });
      setStartPos({ x: posX, y: posY });
    }
  };

  useEffect(() => {
    if (!isDragging && !isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;

      if (isDragging) {
        const newX = startPos.x + (dx / containerWidth) * 100;
        const newY = startPos.y + (dy / containerHeight) * 100;
        onUpdate(widthPx, heightPx, 
          Math.max(10, Math.min(90, newX)), 
          Math.max(10, Math.min(90, newY))
        );
      } else if (isResizing) {
        let newW = startSize.w;
        let newH = startSize.h;
        const aspectRatio = startSize.w / startSize.h;
        
        if (isResizing.includes('e')) newW = Math.max(20, startSize.w + dx);
        if (isResizing.includes('w')) newW = Math.max(20, startSize.w - dx);
        if (isResizing.includes('s')) newH = Math.max(20, startSize.h + dy);
        if (isResizing.includes('n')) newH = Math.max(20, startSize.h - dy);
        
        // Maintain aspect ratio on corner resize
        if (isResizing.length === 2) {
          newH = newW / aspectRatio;
        }
        
        onUpdate(newW, newH, posX, posY);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, dragStart, startPos, startSize, widthPx, heightPx, posX, posY, containerWidth, containerHeight, onUpdate]);

  const leftPx = (posX / 100) * containerWidth - widthPx / 2;
  const topPx = (posY / 100) * containerHeight - heightPx / 2;

  return (
    <div
      ref={artRef}
      className={`absolute cursor-move select-none ${isDragging ? 'opacity-80' : ''}`}
      style={{
        left: leftPx,
        top: topPx,
        width: widthPx,
        height: heightPx,
      }}
      onMouseDown={(e) => handleMouseDown(e, 'drag')}
      data-testid="draggable-artwork"
    >
      <img 
        src={artworkUrl} 
        alt="Design" 
        className="w-full h-full object-contain pointer-events-none"
        style={{ opacity: 0.9 }}
        draggable={false}
      />
      {/* Resize handles */}
      <div 
        className="absolute -top-1 -left-1 w-3 h-3 bg-primary rounded-full cursor-nw-resize"
        onMouseDown={(e) => handleMouseDown(e, 'resize', 'nw')}
      />
      <div 
        className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full cursor-ne-resize"
        onMouseDown={(e) => handleMouseDown(e, 'resize', 'ne')}
      />
      <div 
        className="absolute -bottom-1 -left-1 w-3 h-3 bg-primary rounded-full cursor-sw-resize"
        onMouseDown={(e) => handleMouseDown(e, 'resize', 'sw')}
      />
      <div 
        className="absolute -bottom-1 -right-1 w-3 h-3 bg-primary rounded-full cursor-se-resize"
        onMouseDown={(e) => handleMouseDown(e, 'resize', 'se')}
      />
      {/* Border indicator */}
      <div className="absolute inset-0 border-2 border-dashed border-primary/50 rounded pointer-events-none" />
    </div>
  );
}

export default function CreateQuote() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Check if we're editing an existing quote
  const [, params] = useRoute("/admin/quote/:id");
  const editingQuoteId = params?.id;
  const isEditMode = !!editingQuoteId;
  
  // Generate a temporary ID for new quotes (used for mockup uploads)
  const tempQuoteId = useMemo(() => `temp-${crypto.randomUUID()}`, []);

  // Quote header fields
  const [nickname, setNickname] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerOrganization, setCustomerOrganization] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [productionNotes, setProductionNotes] = useState("");
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  
  // Customer pricing state
  const [debouncedEmail, setDebouncedEmail] = useState("");
  
  // Categories for grouping line items (for bulk pricing)
  // Use useMemo to ensure consistent ID across renders
  const defaultCategoryId = useMemo(() => crypto.randomUUID(), []);
  const [categories, setCategories] = useState<Category[]>(() => [
    { id: defaultCategoryId, name: "Category 1", isExpanded: true }
  ]);
  
  // Visible sizes (for manage columns feature)
  const [visibleSizes, setVisibleSizes] = useState<Set<string>>(DEFAULT_VISIBLE_SIZES);
  const [sizeSettingsOpen, setSizeSettingsOpen] = useState(false);
  
  // Line items - initialize with a function to ensure we use the correct defaultCategoryId
  const [lineItems, setLineItems] = useState<LineItem[]>(() => [{
    id: crypto.randomUUID(),
    categoryId: defaultCategoryId,
    productId: null,
    supplierStyleId: null,
    productName: "",
    color: "",
    imageUrl: null,
    availableColors: [],
    colorData: [],
    description: "",
    sizeQuantities: {},
    unitPrice: 0,
    imprints: []
  }]);
  
  // Fees
  const [fees, setFees] = useState<Fee[]>([]);
  
  // Product search state
  const [searchOpen, setSearchOpen] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Mockup view state per imprint - tracks which view (front/back/left/right) is shown
  const [mockupViews, setMockupViews] = useState<Record<string, 'front' | 'back' | 'left' | 'right'>>({});
  
  // Mockup builder state
  const [mockupBuilderOpen, setMockupBuilderOpen] = useState(false);
  const [savedMockups, setSavedMockups] = useState<{ name: string; imageUrl: string }[]>([]);

  // Fetch all products for autocomplete
  const { data: productsData } = useQuery<{ products: SupplierProduct[] }>({
    queryKey: ["/api/catalog/products"],
    staleTime: 0,
  });

  const products = productsData?.products || [];

  // Load existing quote data when in edit mode
  const { data: existingQuoteData } = useQuery<{ 
    success: boolean; 
    id: string;
    orderNumber: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    organizationName: string;
    status: string;
    totalPrice: string;
    items: any[];
    fees: any[];
    mockups?: { name: string; imageUrl: string }[];
    nickname: string;
    customerNotes: string;
    productionNotes: string;
  }>({
    queryKey: ['/api/admin/quotes', editingQuoteId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/quotes/${editingQuoteId}`, { credentials: 'include' });
      return res.json();
    },
    enabled: isEditMode && !isDataLoaded,
  });
  
  // Populate form with existing quote data
  useEffect(() => {
    // API returns data at root level: { success, items, fees, nickname, customerNotes, ... }
    if (existingQuoteData?.success && !isDataLoaded) {
      const data = existingQuoteData;
      
      // Populate customer info
      setNickname(data.nickname || data.orderNumber || "");
      setCustomerName(data.contactName || "");
      setCustomerEmail(data.contactEmail || "");
      setCustomerPhone(data.contactPhone || "");
      setCustomerOrganization(data.organizationName || "");
      setCustomerNotes(data.customerNotes || "");
      setProductionNotes(data.productionNotes || "");
      
      // Populate line items from quote
      if (data.items && data.items.length > 0) {
        const existingItems: LineItem[] = data.items.map((item: any, index: number) => ({
          id: crypto.randomUUID(),
          categoryId: defaultCategoryId,
          productId: item.productId || null,
          supplierStyleId: item.supplierStyleId || item.styleNumber || null,
          productName: item.productName || "",
          color: item.color || "",
          imageUrl: item.imageUrl || item.productImage || null,
          availableColors: item.availableColors || [],
          colorData: item.colorData || [],
          description: item.description || "",
          sizeQuantities: Object.fromEntries(
            Object.entries(item.sizeQuantities || {}).map(([k, v]) => [k, Number(v) || 0])
          ),
          unitPrice: parseFloat(item.unitPrice) || 0,
          imprints: (item.imprints || []).map((imp: any) => ({
            id: crypto.randomUUID(),
            location: imp.location || 'Front',
            method: imp.method || 'screen',
            colors: Number(imp.colors) || 1,
            stitchCount: Number(imp.stitchCount) || 7,
            artworkWidth: Number(imp.artworkWidth) || 4,
            artworkHeight: Number(imp.artworkHeight) || 4,
            artworkX: Number(imp.artworkX) || 50,
            artworkY: Number(imp.artworkY) || 35,
            artworkRotation: Number(imp.artworkRotation) || 0,
            description: imp.description || "",
            artworkUrl: imp.artworkUrl || null,
            artworkFileName: imp.artworkFileName || null,
          })),
        }));
        setLineItems(existingItems);
        
        // Update visible sizes based on what sizes have quantities
        const usedSizes = new Set<string>();
        existingItems.forEach(item => {
          Object.keys(item.sizeQuantities).forEach(size => {
            if (item.sizeQuantities[size] > 0) usedSizes.add(size);
          });
        });
        if (usedSizes.size > 0) {
          setVisibleSizes(new Set([...Array.from(DEFAULT_VISIBLE_SIZES), ...Array.from(usedSizes)]));
        }
      }
      
      // Populate fees
      if (data.fees && data.fees.length > 0) {
        const existingFees: Fee[] = data.fees.map((fee: any) => ({
          id: crypto.randomUUID(),
          name: fee.name || "",
          description: fee.description || "",
          quantity: fee.quantity || 1,
          amount: parseFloat(fee.amount) || 0,
          isTaxed: fee.isTaxed || false,
        }));
        setFees(existingFees);
      }
      
      // Populate mockups
      if (data.mockups && data.mockups.length > 0) {
        setSavedMockups(data.mockups);
      }
      
      setIsDataLoaded(true);
    }
  }, [existingQuoteData, isDataLoaded, defaultCategoryId]);

  // Debounce email for customer pricing lookup
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedEmail(customerEmail);
    }, 500);
    return () => clearTimeout(timer);
  }, [customerEmail]);

  // Customer pricing query
  interface CustomerPricingData {
    success: boolean;
    pricing: {
      id: string;
      userId: string;
      discountPercentage: number;
      garmentMarkupOverride: number | null;
      decorationMarkupOverride: number | null;
      notes: string | null;
      isActive: boolean;
    } | null;
  }
  
  const { data: customerPricingData } = useQuery<CustomerPricingData>({
    queryKey: ["/api/admin/customer-pricing-by-email", debouncedEmail],
    queryFn: async () => {
      if (!debouncedEmail.trim() || !debouncedEmail.includes("@")) {
        return { success: true, pricing: null };
      }
      try {
        const res = await apiRequest("GET", `/api/admin/customer-pricing-by-email?email=${encodeURIComponent(debouncedEmail)}`);
        return res.json();
      } catch {
        return { success: true, pricing: null };
      }
    },
    enabled: !!debouncedEmail && debouncedEmail.includes("@"),
  });

  const customerPricing = customerPricingData?.pricing;

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products.slice(0, 20);
    const query = searchQuery.toLowerCase();
    return products.filter(p => 
      p.styleName?.toLowerCase().includes(query) ||
      p.brandName?.toLowerCase().includes(query)
    ).slice(0, 20);
  }, [products, searchQuery]);

  // Add category
  const addCategory = () => {
    const newCategoryId = crypto.randomUUID();
    setCategories([...categories, { 
      id: newCategoryId, 
      name: `Category ${categories.length + 1}`,
      isExpanded: true 
    }]);
    // Add first line item to new category
    setLineItems([...lineItems, { 
      id: crypto.randomUUID(),
      categoryId: newCategoryId,
      productId: null,
      supplierStyleId: null,
      productName: "",
      color: "",
      imageUrl: null,
      availableColors: [],
      colorData: [],
      description: "",
      sizeQuantities: {},
      unitPrice: 0,
      imprints: []
    }]);
  };

  // Remove category
  const removeCategory = (categoryId: string) => {
    if (categories.length === 1) return;
    setCategories(categories.filter(c => c.id !== categoryId));
    setLineItems(lineItems.filter(item => item.categoryId !== categoryId));
  };

  // Update category name
  const updateCategoryName = (categoryId: string, name: string) => {
    setCategories(categories.map(c => c.id === categoryId ? { ...c, name } : c));
  };

  // Toggle category expanded state
  const toggleCategoryExpanded = (categoryId: string) => {
    setCategories(categories.map(c => c.id === categoryId ? { ...c, isExpanded: !c.isExpanded } : c));
  };

  // Add line item to specific category
  const addLineItem = (categoryId?: string) => {
    const targetCategoryId = categoryId || categories[0]?.id;
    if (!targetCategoryId) return;
    
    setLineItems([...lineItems, { 
      id: crypto.randomUUID(),
      categoryId: targetCategoryId,
      productId: null,
      supplierStyleId: null,
      productName: "",
      color: "",
      imageUrl: null,
      availableColors: [],
      colorData: [],
      description: "",
      sizeQuantities: {},
      unitPrice: 0,
      imprints: []
    }]);
  };
  
  // Toggle size visibility
  const toggleSizeVisibility = (size: string) => {
    const newVisibleSizes = new Set(visibleSizes);
    if (newVisibleSizes.has(size)) {
      newVisibleSizes.delete(size);
    } else {
      newVisibleSizes.add(size);
    }
    setVisibleSizes(newVisibleSizes);
  };
  
  // Get line items for a category
  const getItemsForCategory = (categoryId: string) => {
    return lineItems.filter(item => item.categoryId === categoryId);
  };
  
  // Get total quantity for a category (for bulk pricing)
  const getCategoryTotalQuantity = (categoryId: string) => {
    return getItemsForCategory(categoryId).reduce((sum, item) => sum + getTotalQuantity(item), 0);
  };

  // Remove line item
  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter(item => item.id !== id));
    }
  };

  // Select product for line item and fetch available colors
  const selectProduct = async (lineItemId: string, product: SupplierProduct) => {
    const price = parseFloat(product.basePrice || "0") * 1.35;
    
    // First update the line item with basic info
    setLineItems(prev => prev.map(item => 
      item.id === lineItemId 
        ? { 
            ...item, 
            productId: product.id,
            supplierStyleId: product.supplierStyleId || null,
            productName: `${product.brandName} ${product.styleName}`,
            imageUrl: product.imageUrl || null,
            unitPrice: price,
            description: `${product.brandName} ${product.styleName}`,
            availableColors: [], // Will be populated below
            colorData: [], // Will be populated below
          } 
        : item
    ));
    setSearchOpen(null);
    setSearchQuery("");
    
    // Fetch colors from S&S API if we have a supplierStyleId
    if (product.supplierStyleId) {
      try {
        const response = await fetch(`/api/ss-activewear/products/${product.supplierStyleId}`);
        const data = await response.json();
        if (data.success && data.products) {
          // Extract unique colors with their front images
          const colorMap = new Map<string, ColorData>();
          data.products.forEach((p: SSProductData) => {
            if (!colorMap.has(p.colorName)) {
              colorMap.set(p.colorName, {
                colorName: p.colorName,
                colorFrontImage: p.colorFrontImage,
                colorBackImage: p.colorBackImage,
                colorSideImage: p.colorSideImage
              });
            }
          });
          const uniqueColors = Array.from(colorMap.keys());
          const colorDataArray = Array.from(colorMap.values());
          
          setLineItems(prev => prev.map(item => 
            item.id === lineItemId 
              ? { ...item, availableColors: uniqueColors, colorData: colorDataArray }
              : item
          ));
        }
      } catch (err) {
        console.error("Failed to fetch product colors:", err);
      }
    }
  };

  // Update line item field
  const updateLineItem = (id: string, field: keyof LineItem, value: any) => {
    setLineItems(lineItems.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  // Update size quantity for a line item
  const updateSizeQuantity = (lineItemId: string, size: string, qty: number) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== lineItemId) return item;
      const newSizeQtys = { ...item.sizeQuantities };
      if (qty > 0) {
        newSizeQtys[size] = qty;
      } else {
        delete newSizeQtys[size];
      }
      return { ...item, sizeQuantities: newSizeQtys };
    }));
  };

  // Add imprint to line item
  const addImprint = (lineItemId: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== lineItemId) return item;
      return {
        ...item,
        imprints: [...item.imprints, { 
          id: crypto.randomUUID(), 
          location: "Front",
          method: 'screen' as DecorationMethod,
          colors: 1,
          stitchCount: 7,  // Default 7k stitches
          artworkWidth: 10, // Default 10" width
          artworkHeight: 10, // Default 10" height
          artworkX: 50,  // Centered horizontally
          artworkY: 40,  // Near top/chest area
          artworkRotation: 0,
          description: "",
          artworkUrl: null,
          artworkFileName: null
        }]
      };
    }));
  };

  // Remove imprint from line item
  const removeImprint = (lineItemId: string, imprintId: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== lineItemId) return item;
      return {
        ...item,
        imprints: item.imprints.filter(imp => imp.id !== imprintId)
      };
    }));
  };

  // Update imprint field
  const updateImprint = (lineItemId: string, imprintId: string, field: keyof Imprint, value: any) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== lineItemId) return item;
      return {
        ...item,
        imprints: item.imprints.map(imp => 
          imp.id === imprintId ? { ...imp, [field]: value } : imp
        )
      };
    }));
  };

  // Handle artwork upload for an imprint
  const handleArtworkUpload = (lineItemId: string, imprintId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setLineItems(lineItems.map(item => {
        if (item.id !== lineItemId) return item;
        return {
          ...item,
          imprints: item.imprints.map(imp => 
            imp.id === imprintId 
              ? { ...imp, artworkUrl: dataUrl, artworkFileName: file.name } 
              : imp
          )
        };
      }));
    };
    reader.readAsDataURL(file);
  };

  // Remove artwork from imprint
  const removeArtwork = (lineItemId: string, imprintId: string) => {
    setLineItems(lineItems.map(item => {
      if (item.id !== lineItemId) return item;
      return {
        ...item,
        imprints: item.imprints.map(imp => 
          imp.id === imprintId 
            ? { ...imp, artworkUrl: null, artworkFileName: null } 
            : imp
        )
      };
    }));
  };

  // Add fee
  const addFee = () => {
    setFees([...fees, { 
      id: crypto.randomUUID(), 
      name: "", 
      description: "", 
      quantity: 1, 
      amount: 0,
      isTaxed: false 
    }]);
  };

  // Remove fee
  const removeFee = (id: string) => {
    setFees(fees.filter(f => f.id !== id));
  };

  // Update fee field
  const updateFee = (id: string, field: keyof Fee, value: any) => {
    setFees(fees.map(f => f.id === id ? { ...f, [field]: value } : f));
  };

  // Calculate imprint cost for a single imprint based on decoration method
  // Uses categoryQuantity for bulk pricing when items share artwork
  const getImprintCost = (imprint: Imprint, itemQuantity: number, categoryQuantity: number): number => {
    if (itemQuantity === 0) return 0;
    
    // Use category quantity for pricing tier (bulk discount), but item quantity for final cost
    const pricingQty = categoryQuantity || itemQuantity;
    
    switch (imprint.method) {
      case 'screen': {
        // Screen print: use category qty for pricing tier, item qty for total
        const costPerPiece = calculateScreenPrintCostPerPiece(imprint.colors, pricingQty);
        return costPerPiece * itemQuantity;
      }
      case 'dtf': {
        // DTF: gang sheet pricing - use category qty for efficiency
        const { customerCost } = calculateDTFCost(imprint.artworkWidth, imprint.artworkHeight, pricingQty);
        // Prorate cost to this item's portion
        return (customerCost / pricingQty) * itemQuantity;
      }
      case 'embroidery': {
        // Embroidery: use category qty for pricing tier
        const stitchCount = imprint.stitchCount * 1000;
        const costPerPiece = calculateEmbroideryCostPerPiece(stitchCount, pricingQty);
        return costPerPiece * itemQuantity;
      }
      default:
        return 0;
    }
  };

  // Calculate total imprint costs for a line item (with category bulk pricing)
  const getLineItemImprintCost = (item: LineItem): number => {
    const qty = Object.values(item.sizeQuantities).reduce((sum, q) => sum + q, 0);
    const categoryQty = getCategoryTotalQuantity(item.categoryId);
    return item.imprints.reduce((sum, imprint) => sum + getImprintCost(imprint, qty, categoryQty), 0);
  };

  // Calculate totals
  const getTotalQuantity = (item: LineItem) => {
    return Object.values(item.sizeQuantities).reduce((sum, qty) => sum + qty, 0);
  };

  const getLineItemTotal = (item: LineItem) => {
    const qty = getTotalQuantity(item);
    const garmentCost = qty * item.unitPrice;
    const imprintCost = getLineItemImprintCost(item);
    return garmentCost + imprintCost;
  };

  const totalQuantity = lineItems.reduce((sum, item) => sum + getTotalQuantity(item), 0);
  const garmentTotal = lineItems.reduce((sum, item) => sum + (getTotalQuantity(item) * item.unitPrice), 0);
  const imprintTotal = lineItems.reduce((sum, item) => sum + getLineItemImprintCost(item), 0);
  const itemTotal = garmentTotal + imprintTotal;
  const feesTotal = fees.reduce((sum, fee) => sum + (fee.quantity * fee.amount), 0);
  const subTotal = itemTotal + feesTotal;
  
  // NC Sales Tax (7.25%)
  const NC_SALES_TAX_RATE = 0.0725;
  const salesTax = subTotal * NC_SALES_TAX_RATE;
  const totalBeforeDiscount = subTotal + salesTax;
  
  // Customer discount (applies to total after tax)
  const customerDiscountPercent = customerPricing?.discountPercentage || 0;
  const customerDiscountAmount = totalBeforeDiscount * customerDiscountPercent;
  const grandTotal = totalBeforeDiscount - customerDiscountAmount;

  // Create quote mutation
  const saveQuote = useMutation({
    mutationFn: async (sendEmail: boolean) => {
      const orderData = {
        contactName: customerName,
        contactEmail: customerEmail,
        contactPhone: customerPhone,
        organization: customerOrganization,
        nickname,
        customerNotes,
        productionNotes,
        status: "quote",
        items: lineItems.map(item => ({
          productId: item.productId,
          supplierStyleId: item.supplierStyleId,
          productName: item.productName,
          color: item.color,
          imageUrl: item.imageUrl,
          description: item.description,
          sizeQuantities: item.sizeQuantities,
          availableColors: item.availableColors,
          colorData: item.colorData,
          quantity: getTotalQuantity(item),
          unitPrice: item.unitPrice,
          total: getLineItemTotal(item),
          imprints: item.imprints
        })),
        fees: fees.map(fee => ({
          name: fee.name,
          description: fee.description,
          quantity: fee.quantity,
          amount: fee.amount,
          total: fee.quantity * fee.amount,
          isTaxed: fee.isTaxed
        })),
        totalQuantity,
        itemTotal,
        feesTotal,
        salesTax,
        customerDiscountPercent: customerDiscountPercent || 0,
        customerDiscountAmount: customerDiscountAmount || 0,
        totalPrice: grandTotal,
        sendEmail,
        mockups: savedMockups,
        tempQuoteId: isEditMode ? undefined : tempQuoteId,
      };

      if (isEditMode && editingQuoteId) {
        const res = await apiRequest("PATCH", `/api/admin/quotes/${editingQuoteId}`, orderData);
        return res.json();
      } else {
        const res = await apiRequest("POST", "/api/admin/quotes", orderData);
        return res.json();
      }
    },
    onSuccess: (data, sendEmail) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/quotes", editingQuoteId] });
      toast({
        title: isEditMode ? "Quote Updated" : "Quote Created",
        description: sendEmail 
          ? `Quote ${data.order?.orderNumber || existingQuoteData?.orderNumber} ${isEditMode ? 'updated' : 'created'} and sent to ${customerEmail}`
          : `Quote ${data.order?.orderNumber || existingQuoteData?.orderNumber} ${isEditMode ? 'updated' : 'created'} successfully`,
      });
      setLocation("/admin/orders");
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${isEditMode ? 'update' : 'create'} quote. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const isValid = customerName.trim() && customerEmail.trim() && lineItems.some(item => getTotalQuantity(item) > 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/admin/orders")} data-testid="button-back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEditMode ? `Edit Quote: ${existingQuoteData?.orderNumber || ''}` : 'New Quote'}</h1>
      </div>

      {/* Quote Header Section */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nickname">Nickname</Label>
                <Input
                  id="nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Invoice nickname (e.g., Spring Fundraiser Shirts)"
                  data-testid="input-nickname"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customerName">Customer Name *</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer name"
                    data-testid="input-customer-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerEmail">Email *</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="customer@example.com"
                    data-testid="input-customer-email"
                  />
                  {customerPricing && (
                    <p className="text-xs text-green-600 flex items-center gap-1">
                      <Badge variant="secondary" className="text-xs">VIP</Badge>
                      {Math.round(customerPricing.discountPercentage * 100)}% discount applied
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customerPhone">Phone</Label>
                  <Input
                    id="customerPhone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    data-testid="input-customer-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization</Label>
                  <Input
                    id="organization"
                    value={customerOrganization}
                    onChange={(e) => setCustomerOrganization(e.target.value)}
                    placeholder="Company or organization"
                    data-testid="input-organization"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customerNotes">Customer Notes</Label>
                <Textarea
                  id="customerNotes"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Notes visible to customer..."
                  rows={3}
                  data-testid="input-customer-notes"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="productionNotes">Production Notes</Label>
                <Textarea
                  id="productionNotes"
                  value={productionNotes}
                  onChange={(e) => setProductionNotes(e.target.value)}
                  placeholder="Internal production notes..."
                  rows={3}
                  data-testid="input-production-notes"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Line Items Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 flex-wrap">
          <CardTitle className="text-lg">Line Items</CardTitle>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => addLineItem()}
              data-testid="button-add-line-item-header"
            >
              <Plus className="h-4 w-4 mr-1" />
              Line Item
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={addCategory}
              data-testid="button-add-category"
            >
              <FolderPlus className="h-4 w-4 mr-1" />
              New Category
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setMockupBuilderOpen(true)}
              disabled={lineItems.filter(li => li.productId || li.productName).length === 0}
              data-testid="button-mockup-builder"
            >
              <Wand2 className="h-4 w-4 mr-1" />
              Mockup Builder
            </Button>
            <Popover open={sizeSettingsOpen} onOpenChange={setSizeSettingsOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-manage-sizes">
                  <Settings2 className="h-4 w-4 mr-1" />
                  Manage Sizes
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64" align="end">
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Visible Size Columns</h4>
                  <ScrollArea className="h-64">
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Infant</p>
                        {INFANT_SIZES.map(size => (
                          <label key={size} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox 
                              checked={visibleSizes.has(size)}
                              onCheckedChange={() => toggleSizeVisibility(size)}
                            />
                            {size}
                          </label>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Toddler</p>
                        {TODDLER_SIZES.map(size => (
                          <label key={size} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox 
                              checked={visibleSizes.has(size)}
                              onCheckedChange={() => toggleSizeVisibility(size)}
                            />
                            {size}
                          </label>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Youth</p>
                        {YOUTH_SIZES.map(size => (
                          <label key={size} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox 
                              checked={visibleSizes.has(size)}
                              onCheckedChange={() => toggleSizeVisibility(size)}
                            />
                            {size}
                          </label>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Adult</p>
                        {ADULT_SIZES.map(size => (
                          <label key={size} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox 
                              checked={visibleSizes.has(size)}
                              onCheckedChange={() => toggleSizeVisibility(size)}
                            />
                            {size}
                          </label>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Other</p>
                        {OTHER_SIZES.map(size => (
                          <label key={size} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox 
                              checked={visibleSizes.has(size)}
                              onCheckedChange={() => toggleSizeVisibility(size)}
                            />
                            {size}
                          </label>
                        ))}
                      </div>
                    </div>
                  </ScrollArea>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {categories.map((category) => {
            const categoryItems = getItemsForCategory(category.id);
            const categoryQty = getCategoryTotalQuantity(category.id);
            
            return (
              <div key={category.id} className="border rounded-lg overflow-hidden">
                {/* Category Header */}
                <div className="flex items-center justify-between gap-2 p-3 bg-muted/50 border-b">
                  <div className="flex items-center gap-2 flex-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => toggleCategoryExpanded(category.id)}
                      data-testid={`button-toggle-category-${category.id}`}
                    >
                      {category.isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                    <Input
                      value={category.name}
                      onChange={(e) => updateCategoryName(category.id, e.target.value)}
                      className="h-8 font-medium bg-transparent border-0 focus-visible:ring-1 max-w-48"
                      data-testid={`input-category-name-${category.id}`}
                    />
                    <Badge variant="secondary" className="ml-2">
                      {categoryItems.length} item{categoryItems.length !== 1 ? 's' : ''} | {categoryQty} pcs
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addLineItem(category.id)}
                      data-testid={`button-add-item-${category.id}`}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Item
                    </Button>
                    {categories.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => removeCategory(category.id)}
                        data-testid={`button-remove-category-${category.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                
                {/* Category Items */}
                {category.isExpanded && (
                  <div className="p-4 space-y-4">
                    {categoryItems.map((item) => (
                      <div key={item.id} className="border rounded-lg p-4 space-y-4 bg-muted/20">
              {/* Product Selection Row */}
              <div className="grid grid-cols-12 gap-3 items-end">
                <div className="col-span-4">
                  <Label className="text-xs text-muted-foreground">Item #</Label>
                  <Popover open={searchOpen === item.id} onOpenChange={(open) => setSearchOpen(open ? item.id : null)}>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="w-full justify-start font-normal"
                        data-testid={`button-select-product-${item.id}`}
                      >
                        {item.productName || (
                          <span className="text-muted-foreground flex items-center gap-2">
                            <Search className="h-4 w-4" />
                            Search products...
                          </span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[400px] p-0" align="start">
                      <Command>
                        <CommandInput 
                          placeholder="Search by style or brand..." 
                          value={searchQuery}
                          onValueChange={setSearchQuery}
                        />
                        <CommandList>
                          <CommandEmpty>No products found.</CommandEmpty>
                          <CommandGroup>
                            {filteredProducts.map((product) => (
                              <CommandItem
                                key={product.id}
                                value={`${product.brandName} ${product.styleName}`}
                                onSelect={() => selectProduct(item.id, product)}
                                className="flex items-center gap-3 p-2"
                              >
                                {product.imageUrl && (
                                  <img 
                                    src={product.imageUrl.startsWith('http') ? product.imageUrl : `https://www.ssactivewear.com/${product.imageUrl}`}
                                    alt=""
                                    className="w-10 h-10 object-contain rounded bg-white"
                                  />
                                )}
                                <div className="flex-1">
                                  <div className="font-medium">{product.brandName} {product.styleName}</div>
                                  <div className="text-xs text-muted-foreground">
                                    ${(parseFloat(product.basePrice || "0") * 1.35).toFixed(2)} ea
                                  </div>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Color</Label>
                  {item.availableColors.length > 0 ? (
                    <Select
                      value={item.color}
                      onValueChange={(val) => updateLineItem(item.id, "color", val)}
                    >
                      <SelectTrigger data-testid={`select-color-${item.id}`}>
                        <SelectValue placeholder="Select color" />
                      </SelectTrigger>
                      <SelectContent>
                        {item.availableColors.map(color => (
                          <SelectItem key={color} value={color}>{color}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={item.color}
                      onChange={(e) => updateLineItem(item.id, "color", e.target.value)}
                      placeholder="Color"
                      data-testid={`input-color-${item.id}`}
                    />
                  )}
                </div>
                <div className="col-span-3">
                  <Label className="text-xs text-muted-foreground">Description</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => updateLineItem(item.id, "description", e.target.value)}
                    placeholder="Description"
                    data-testid={`input-description-${item.id}`}
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Price/Unit</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={item.unitPrice.toFixed(2)}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        updateLineItem(item.id, "unitPrice", parseFloat(val) || 0);
                      }}
                      className="pl-7 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      data-testid={`input-price-${item.id}`}
                    />
                  </div>
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => removeLineItem(item.id)}
                    disabled={lineItems.length === 1}
                    className="text-muted-foreground hover:text-destructive"
                    data-testid={`button-remove-${item.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Size Quantities Row */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Size Quantities</Label>
                <div className="flex flex-wrap gap-2">
                  {ALL_SIZES.filter(size => visibleSizes.has(size)).map((size: string) => (
                    <div key={size} className="flex flex-col items-center gap-1">
                      <span className="text-xs font-medium text-muted-foreground">{size}</span>
                      <Input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={item.sizeQuantities[size] || ""}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          updateSizeQuantity(item.id, size, parseInt(val) || 0);
                        }}
                        className="w-14 text-center h-8 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        placeholder="0"
                        data-testid={`input-size-${size}-${item.id}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Line Item Summary */}
              <div className="flex items-center justify-between pt-2 border-t">
                <div className="flex items-center gap-4">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => addImprint(item.id)}
                    data-testid={`button-add-imprint-${item.id}`}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Imprint
                  </Button>
                  {item.imprints.length > 0 && (
                    <Badge variant="secondary">{item.imprints.length} imprint(s)</Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-muted-foreground">
                    Qty: <span className="font-medium text-foreground">{getTotalQuantity(item)}</span>
                  </span>
                  <span className="text-muted-foreground">
                    Total: <span className="font-bold text-foreground">${getLineItemTotal(item).toFixed(2)}</span>
                  </span>
                </div>
              </div>

              {/* Imprints */}
              {item.imprints.length > 0 && (
                <div className="space-y-2 pl-4 border-l-2 border-primary/20">
                  {item.imprints.map((imprint) => {
                    const qty = getTotalQuantity(item);
                    const categoryQty = getCategoryTotalQuantity(item.categoryId);
                    const impCost = getImprintCost(imprint, qty, categoryQty);
                    return (
                    <div key={imprint.id} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 p-2 bg-background rounded">
                      <Palette className="h-4 w-4 text-muted-foreground" />
                      {/* Location */}
                      <Select
                        value={imprint.location}
                        onValueChange={(val) => updateImprint(item.id, imprint.id, "location", val)}
                      >
                        <SelectTrigger className="w-28 h-8" data-testid={`select-location-${imprint.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {IMPRINT_LOCATIONS.map(loc => (
                            <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {/* Decoration Method */}
                      <Select
                        value={imprint.method}
                        onValueChange={(val) => updateImprint(item.id, imprint.id, "method", val as DecorationMethod)}
                      >
                        <SelectTrigger className="w-32 h-8" data-testid={`select-method-${imprint.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="screen">Screen Print</SelectItem>
                          <SelectItem value="dtf">Digital (DTF)</SelectItem>
                          <SelectItem value="embroidery">Embroidery</SelectItem>
                        </SelectContent>
                      </Select>
                      {/* Method-specific inputs */}
                      {imprint.method === 'screen' && (
                        <>
                          <Select
                            value={String(imprint.colors)}
                            onValueChange={(val) => updateImprint(item.id, imprint.id, "colors", parseInt(val))}
                          >
                            <SelectTrigger className="w-16 h-8" data-testid={`input-colors-${imprint.id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1">1</SelectItem>
                              <SelectItem value="2">2</SelectItem>
                              <SelectItem value="3">3</SelectItem>
                              <SelectItem value="4">4</SelectItem>
                              <SelectItem value="5">5</SelectItem>
                              <SelectItem value="6">6</SelectItem>
                            </SelectContent>
                          </Select>
                          <span className="text-xs text-muted-foreground">colors</span>
                        </>
                      )}
                      {imprint.method === 'dtf' && (
                        <>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={imprint.artworkWidth}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9.]/g, '');
                              updateImprint(item.id, imprint.id, "artworkWidth", parseFloat(val) || 1);
                            }}
                            className="w-14 h-8 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            data-testid={`input-width-${imprint.id}`}
                          />
                          <span className="text-xs text-muted-foreground">×</span>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={imprint.artworkHeight}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9.]/g, '');
                              updateImprint(item.id, imprint.id, "artworkHeight", parseFloat(val) || 1);
                            }}
                            className="w-14 h-8 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            data-testid={`input-height-${imprint.id}`}
                          />
                          <span className="text-xs text-muted-foreground">inches</span>
                        </>
                      )}
                      {imprint.method === 'embroidery' && (
                        <>
                          <Select
                            value={imprint.stitchCount <= 7 ? 'small' : 'large'}
                            onValueChange={(val) => updateImprint(item.id, imprint.id, "stitchCount", val === 'small' ? 7 : 12)}
                          >
                            <SelectTrigger className="w-32 h-8" data-testid={`select-emb-size-${imprint.id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="small">Under 6"</SelectItem>
                              <SelectItem value="large">Over 6"</SelectItem>
                            </SelectContent>
                          </Select>
                        </>
                      )}
                      <Input
                        value={imprint.description}
                        onChange={(e) => updateImprint(item.id, imprint.id, "description", e.target.value)}
                        placeholder="Description"
                        className="flex-1 min-w-32 h-8"
                        data-testid={`input-imprint-desc-${imprint.id}`}
                      />
                      <span className="text-sm font-medium text-primary min-w-20 text-right">
                        ${impCost.toFixed(2)}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeImprint(item.id, imprint.id)}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        data-testid={`button-remove-imprint-${imprint.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    {/* Artwork Upload & Mockup Preview below imprint controls */}
                    <div className="flex gap-4 items-start mt-2 p-3 bg-muted/30 rounded-lg">
                      {/* Upload Section */}
                      <div className="flex-shrink-0">
                        {imprint.artworkUrl ? (
                          (() => {
                            const ext = imprint.artworkFileName?.split('.').pop()?.toLowerCase() || '';
                            const isVector = ['ai', 'eps', 'pdf', 'svg'].includes(ext);
                            const isImage = imprint.artworkUrl.startsWith('data:image/');
                            return (
                              <div className="relative">
                                <div className="w-24 h-24 border rounded-lg overflow-hidden bg-white flex flex-col items-center justify-center">
                                  {isImage && !isVector ? (
                                    <img 
                                      src={imprint.artworkUrl || undefined} 
                                      alt="Artwork" 
                                      className="max-w-full max-h-full object-contain"
                                    />
                                  ) : (
                                    <>
                                      <Badge className={`${ext === 'ai' ? 'bg-orange-500' : ext === 'eps' ? 'bg-purple-500' : ext === 'pdf' ? 'bg-red-500' : 'bg-green-500'}`}>
                                        {ext.toUpperCase()}
                                      </Badge>
                                      <span className="text-xs text-muted-foreground mt-1">Vector File</span>
                                    </>
                                  )}
                                </div>
                                <Button
                                  size="icon"
                                  variant="destructive"
                                  className="absolute -top-2 -right-2 h-5 w-5"
                                  onClick={() => removeArtwork(item.id, imprint.id)}
                                  data-testid={`button-remove-artwork-${imprint.id}`}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                                <p className="text-xs text-muted-foreground mt-1 max-w-24 truncate" title={imprint.artworkFileName || ''}>
                                  {imprint.artworkFileName}
                                </p>
                              </div>
                            );
                          })()
                        ) : (
                          <label className="cursor-pointer">
                            <div className="w-24 h-24 border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                              <Upload className="h-6 w-6 mb-1" />
                              <span className="text-xs">Upload Art</span>
                            </div>
                            <input
                              type="file"
                              accept="image/*,.ai,.eps,.pdf,.svg"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleArtworkUpload(item.id, imprint.id, file);
                              }}
                              data-testid={`input-artwork-${imprint.id}`}
                            />
                          </label>
                        )}
                      </div>
                      
                      {/* Mockup Preview - shows product with artwork overlay */}
                      {item.productId && (
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <p className="text-xs text-muted-foreground">Mockup Preview</p>
                            {/* Artwork Size Controls */}
                            <div className="flex items-center gap-1 ml-auto text-xs text-muted-foreground">
                              <span>Size:</span>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={imprint.artworkWidth}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 1;
                                  updateImprint(item.id, imprint.id, "artworkWidth", val);
                                }}
                                className="w-14 text-center"
                                data-testid={`input-art-width-${imprint.id}`}
                              />
                              <span>×</span>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={imprint.artworkHeight}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 1;
                                  updateImprint(item.id, imprint.id, "artworkHeight", val);
                                }}
                                className="w-14 text-center"
                                data-testid={`input-art-height-${imprint.id}`}
                              />
                              <span>in</span>
                            </div>
                          </div>
                          {/* View Tabs */}
                          <div className="flex gap-1 mb-2">
                            {(['front', 'back', 'left', 'right'] as const).map(view => {
                              const currentView = mockupViews[imprint.id] || 'front';
                              const isActive = currentView === view;
                              const selectedColorData = item.colorData.find(c => c.colorName === item.color);
                              
                              // Check if view-specific image exists
                              const hasImage = view === 'front' ? true : 
                                view === 'back' ? !!selectedColorData?.colorBackImage :
                                (view === 'left' || view === 'right') ? !!selectedColorData?.colorSideImage : true;
                              
                              return (
                                <Button
                                  key={view}
                                  type="button"
                                  size="sm"
                                  variant={isActive ? 'default' : 'outline'}
                                  disabled={!hasImage && view !== 'front'}
                                  onClick={() => setMockupViews(prev => ({ ...prev, [imprint.id]: view }))}
                                  data-testid={`view-tab-${view}-${imprint.id}`}
                                >
                                  {view.charAt(0).toUpperCase() + view.slice(1)}
                                  {!hasImage && view !== 'front' && <span className="ml-1 text-xs opacity-50">*</span>}
                                </Button>
                              );
                            })}
                          </div>
                          <div className="relative w-48 h-56 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden border">
                            {/* Product Image - use selected color's image for current view */}
                            {(() => {
                              const currentView = mockupViews[imprint.id] || 'front';
                              const selectedColorData = item.colorData.find(c => c.colorName === item.color);
                              let imgUrl: string | undefined;
                              let shouldMirror = false;
                              
                              // Select image based on view
                              if (currentView === 'front') {
                                imgUrl = selectedColorData?.colorFrontImage;
                              } else if (currentView === 'back') {
                                imgUrl = selectedColorData?.colorBackImage || selectedColorData?.colorFrontImage;
                              } else if (currentView === 'left') {
                                imgUrl = selectedColorData?.colorSideImage || selectedColorData?.colorFrontImage;
                              } else if (currentView === 'right') {
                                imgUrl = selectedColorData?.colorSideImage || selectedColorData?.colorFrontImage;
                                shouldMirror = !!selectedColorData?.colorSideImage;
                              }
                              
                              // Fallback to default product image
                              if (!imgUrl) {
                                const prod = products.find(p => p.id === item.productId);
                                imgUrl = prod?.imageUrl;
                              }
                              
                              if (!imgUrl) return null;
                              // Ensure S&S URLs are fully qualified
                              const fullUrl = imgUrl.startsWith('http') ? imgUrl : 
                                (imgUrl.startsWith('Images/') || imgUrl.startsWith('/Images/') || imgUrl.startsWith('dw/')) 
                                  ? `https://www.ssactivewear.com/${imgUrl.startsWith('/') ? imgUrl.slice(1) : imgUrl}`
                                  : imgUrl;
                              return (
                                <img 
                                  src={fullUrl}
                                  alt={item.productName}
                                  className="w-full h-full object-contain"
                                  style={shouldMirror ? { transform: 'scaleX(-1)' } : undefined}
                                />
                              );
                            })()}
                            {/* Interactive Artwork Overlay - drag to move, corners to resize */}
                            {imprint.artworkUrl && imprint.artworkUrl.startsWith('data:image/') && (() => {
                              const currentView = mockupViews[imprint.id] || 'front';
                              const locationViewMap: Record<string, string> = {
                                'Front': 'front',
                                'Back': 'back',
                                'Left Chest': 'front',
                                'Right Chest': 'front',
                                'Left Sleeve': 'left',
                                'Right Sleeve': 'right',
                              };
                              const artworkView = locationViewMap[imprint.location] || 'front';
                              if (artworkView !== currentView) return null;
                              
                              const containerWidth = 192;
                              const containerHeight = 224;
                              const garmentWidthInches = 20;
                              const pixelsPerInch = (containerWidth * 0.8) / garmentWidthInches;
                              const artWidthPx = imprint.artworkWidth * pixelsPerInch;
                              const artHeightPx = imprint.artworkHeight * pixelsPerInch;
                              
                              const posX = (imprint.artworkX ?? 50);
                              const posY = (imprint.artworkY ?? 48);
                              
                              return (
                                <DraggableArtwork
                                  artworkUrl={imprint.artworkUrl}
                                  widthPx={artWidthPx}
                                  heightPx={artHeightPx}
                                  posX={posX}
                                  posY={posY}
                                  containerWidth={containerWidth}
                                  containerHeight={containerHeight}
                                  pixelsPerInch={pixelsPerInch}
                                  onUpdate={(newWidth, newHeight, newX, newY) => {
                                    const widthInches = newWidth / pixelsPerInch;
                                    const heightInches = newHeight / pixelsPerInch;
                                    updateImprint(item.id, imprint.id, "artworkWidth", Math.round(widthInches * 10) / 10);
                                    updateImprint(item.id, imprint.id, "artworkHeight", Math.round(heightInches * 10) / 10);
                                    updateImprint(item.id, imprint.id, "artworkX", Math.round(newX * 10) / 10);
                                    updateImprint(item.id, imprint.id, "artworkY", Math.round(newY * 10) / 10);
                                  }}
                                />
                              );
                            })()}
                            {/* Show indicator for vector files since they can't be overlaid */}
                            {imprint.artworkUrl && !imprint.artworkUrl.startsWith('data:image/') && (
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="bg-white/80 dark:bg-gray-800/80 rounded px-2 py-1 text-xs text-center">
                                  Vector artwork uploaded
                                </div>
                              </div>
                            )}
                            {/* View & Location indicator */}
                            <Badge 
                              variant="secondary" 
                              className="absolute bottom-1 left-1 text-xs py-0 px-1"
                            >
                              {imprint.location}
                            </Badge>
                          </div>
                        </div>
                      )}
                    </div>
                    </div>
                    );
                  })}
                </div>
              )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Fees Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <CardTitle className="text-lg">Fees</CardTitle>
        </CardHeader>
        <CardContent>
          {fees.length > 0 && (
            <div className="space-y-3 mb-4">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-2">
                <div className="col-span-3">Fee</div>
                <div className="col-span-4">Description</div>
                <div className="col-span-1">Qty</div>
                <div className="col-span-2">Amount</div>
                <div className="col-span-1">Total</div>
                <div className="col-span-1"></div>
              </div>
              {fees.map((fee) => (
                <div key={fee.id} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-3">
                    <Input
                      value={fee.name}
                      onChange={(e) => updateFee(fee.id, "name", e.target.value)}
                      placeholder="Fee name"
                      data-testid={`input-fee-name-${fee.id}`}
                    />
                  </div>
                  <div className="col-span-4">
                    <Input
                      value={fee.description}
                      onChange={(e) => updateFee(fee.id, "description", e.target.value)}
                      placeholder="Description"
                      data-testid={`input-fee-desc-${fee.id}`}
                    />
                  </div>
                  <div className="col-span-1">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={fee.quantity || ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '');
                        updateFee(fee.id, "quantity", parseInt(val) || 1);
                      }}
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      data-testid={`input-fee-qty-${fee.id}`}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={fee.amount || ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        updateFee(fee.id, "amount", parseFloat(val) || 0);
                      }}
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      data-testid={`input-fee-amount-${fee.id}`}
                    />
                  </div>
                  <div className="col-span-1 font-medium text-sm">
                    ${(fee.quantity * fee.amount).toFixed(2)}
                  </div>
                  <div className="col-span-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeFee(fee.id)}
                      className="text-muted-foreground hover:text-destructive"
                      data-testid={`button-remove-fee-${fee.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button variant="outline" onClick={addFee} data-testid="button-add-fee">
            <Plus className="h-4 w-4 mr-2" />
            Fee
          </Button>
        </CardContent>
      </Card>

      {/* Saved Mockups Section */}
      {savedMockups.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-lg">Saved Mockups</CardTitle>
            <Badge variant="secondary">{savedMockups.length} mockup(s)</Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {savedMockups.map((mockup, index) => (
                <div key={index} className="relative group">
                  <img 
                    src={mockup.imageUrl} 
                    alt={mockup.name}
                    className="w-full aspect-square object-contain rounded-md border bg-background"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-background/80 px-2 py-1 text-xs truncate">
                    {mockup.name}
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => setSavedMockups(prev => prev.filter((_, i) => i !== index))}
                    data-testid={`button-remove-mockup-${index}`}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Section */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-end">
            <div className="w-64 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Quantity</span>
                <span className="font-medium">{totalQuantity}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Garments</span>
                <span>${garmentTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Imprints/Decoration</span>
                <span>${imprintTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Fees</span>
                <span>${feesTotal.toFixed(2)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>${subTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">NC Sales Tax (7.25%)</span>
                <span>${salesTax.toFixed(2)}</span>
              </div>
              {customerDiscountAmount > 0 && (
                <>
                  <Separator />
                  <div className="flex justify-between text-sm text-green-600">
                    <span className="flex items-center gap-1">
                      Customer Discount ({Math.round(customerDiscountPercent * 100)}%)
                      <Badge variant="secondary" className="ml-1 text-xs">VIP</Badge>
                    </span>
                    <span>-${customerDiscountAmount.toFixed(2)}</span>
                  </div>
                </>
              )}
              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>${grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-between items-center">
        <Button
          variant="outline"
          onClick={() => setLocation("/admin/orders")}
          data-testid="button-cancel"
        >
          Cancel
        </Button>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => saveQuote.mutate(false)}
            disabled={!isValid || saveQuote.isPending}
            data-testid="button-save"
          >
            Save
          </Button>
          <Button
            onClick={() => saveQuote.mutate(true)}
            disabled={!isValid || saveQuote.isPending}
            data-testid="button-save-finish"
          >
            <Send className="h-4 w-4 mr-2" />
            Save & Send
          </Button>
        </div>
      </div>

      {/* Mockup Builder Dialog */}
      <AdminMockupEditor
        isOpen={mockupBuilderOpen}
        onClose={() => setMockupBuilderOpen(false)}
        productsFromOrder={lineItems
          .filter(li => li.productId || li.productName || li.description)
          .map(li => ({
            name: li.productName || li.description || `Product ${li.supplierStyleId || ''}`,
            color: li.color,
            imageUrl: li.imageUrl || '',
            styleNumber: li.supplierStyleId || undefined,
            supplierStyleId: li.supplierStyleId || undefined,
            quantity: getTotalQuantity(li),
          }))}
        orderId={editingQuoteId || tempQuoteId}
        onMockupCreated={(mockup) => {
          setSavedMockups(prev => [...prev, mockup]);
          toast({
            title: "Mockup Created",
            description: `${mockup.name} has been saved to the quote.`,
          });
        }}
      />
    </div>
  );
}
