import { useState, useMemo, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { ArrowLeft, Plus, Trash2, Send, Search, Package, Palette, DollarSign, Settings2, FolderPlus, ChevronDown, ChevronRight, ImageIcon, Upload, X, Wand2, Info, Tag, Percent } from "lucide-react";
import { AdminMockupEditor } from "@/components/AdminMockupEditor";
import { 
  SCREEN_PRINT_FACILITY_COSTS, 
  EMBROIDERY_FACILITY_COSTS,
  DTF_CONFIG,
  DTF_GANG_SHEET_COSTS,
  OVERHEAD_CONFIG,
  SIZE_UPCHARGES,
  calculateScreenPrintCostPerPiece,
  calculateEmbroideryCostPerPiece,
  calculateDTFCost,
  calculateSizeUpcharges,
  getDecorationMarkup,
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
  unitCost: number;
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
  const [customerDueDate, setCustomerDueDate] = useState<string>("");
  const [productionDueDate, setProductionDueDate] = useState<string>("");
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  
  // Customer autocomplete state
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState("");
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const customerSearchRef = useRef<HTMLDivElement>(null);
  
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
    unitCost: 0,
    unitPrice: 0,
    imprints: []
  }]);
  
  // Fees
  const [fees, setFees] = useState<Fee[]>([]);
  
  // Tax, shipping, and credit card fee
  const [taxExempt, setTaxExempt] = useState(false);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingMethod, setShippingMethod] = useState("");
  const [creditCardFeeEnabled, setCreditCardFeeEnabled] = useState(true);
  const [creditCardFeeRate, setCreditCardFeeRate] = useState(3);
  const [rushOrder, setRushOrder] = useState(false);
  
  // Manual discount
  const [manualDiscountEnabled, setManualDiscountEnabled] = useState(false);
  const [manualDiscountType, setManualDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [manualDiscountValue, setManualDiscountValue] = useState(0);
  const [manualDiscountNote, setManualDiscountNote] = useState("");
  
  // Product search state
  const [searchOpen, setSearchOpen] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Mockup builder state
  const [mockupBuilderOpen, setMockupBuilderOpen] = useState(false);
  const [expandedBreakdowns, setExpandedBreakdowns] = useState<Set<string>>(new Set());
  const [savedMockups, setSavedMockups] = useState<{ name: string; imageUrl: string }[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowLeft' && savedMockups.length > 1) {
        setLightboxIndex(prev => prev !== null ? (prev - 1 + savedMockups.length) % savedMockups.length : null);
      }
      if (e.key === 'ArrowRight' && savedMockups.length > 1) {
        setLightboxIndex(prev => prev !== null ? (prev + 1) % savedMockups.length : null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, savedMockups.length]);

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
    paidAmount?: string;
    items: any[];
    fees: any[];
    mockups?: { name: string; imageUrl: string }[];
    nickname: string;
    customerNotes: string;
    productionNotes: string;
    taxExempt?: boolean;
    shippingCost?: number;
    shippingMethod?: string;
    creditCardFeeEnabled?: boolean;
    creditCardFeeRate?: number;
    rushOrder?: boolean;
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
      if (data.customerDueDate) {
        setCustomerDueDate(new Date(data.customerDueDate).toISOString().split('T')[0]);
      }
      if (data.productionDueDate) {
        setProductionDueDate(new Date(data.productionDueDate).toISOString().split('T')[0]);
      }
      
      // Populate line items from quote
      if (data.items && data.items.length > 0) {
        const quoteCategoryIds = [...new Set(data.items.map((item: any) => item.categoryId).filter(Boolean))];
        const hasMultipleCategories = quoteCategoryIds.length > 1;
        
        const categoryIdMap = new Map<string, string>();
        if (hasMultipleCategories) {
          const newCategories: Category[] = quoteCategoryIds.map((catId: string, idx: number) => {
            const newId = idx === 0 ? defaultCategoryId : crypto.randomUUID();
            categoryIdMap.set(catId, newId);
            return { id: newId, name: `Category ${idx + 1}`, isExpanded: true };
          });
          setCategories(newCategories);
        } else {
          if (quoteCategoryIds.length === 1) {
            categoryIdMap.set(quoteCategoryIds[0], defaultCategoryId);
          }
        }
        
        const existingItems: LineItem[] = data.items.map((item: any, index: number) => ({
          id: crypto.randomUUID(),
          categoryId: categoryIdMap.get(item.categoryId) || defaultCategoryId,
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
          unitCost: parseFloat(item.unitCost) || 0,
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
        
        existingItems.forEach(item => {
          if (item.supplierStyleId && (!item.colorData || item.colorData.length === 0)) {
            fetch(`/api/ss-activewear/products/${item.supplierStyleId}`, { credentials: 'include' })
              .then(res => res.json())
              .then(data => {
                if (data.success && data.products) {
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
                  setLineItems(prev => prev.map(li => 
                    li.id === item.id 
                      ? { ...li, availableColors: Array.from(colorMap.keys()), colorData: Array.from(colorMap.values()) }
                      : li
                  ));
                }
              })
              .catch(() => {});
          }
        });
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
      
      // Populate tax and shipping settings
      if (data.taxExempt !== undefined) {
        setTaxExempt(data.taxExempt);
      }
      if (data.shippingCost !== undefined) {
        setShippingCost(typeof data.shippingCost === 'string' ? parseFloat(data.shippingCost) : data.shippingCost || 0);
      }
      if (data.shippingMethod) {
        setShippingMethod(data.shippingMethod);
      }
      if (data.creditCardFeeEnabled !== undefined) {
        setCreditCardFeeEnabled(data.creditCardFeeEnabled);
      }
      if (data.creditCardFeeRate !== undefined) {
        setCreditCardFeeRate(data.creditCardFeeRate);
      }
      if (data.rushOrder !== undefined) {
        setRushOrder(data.rushOrder);
      }
      if (data.manualDiscountEnabled) {
        setManualDiscountEnabled(true);
        setManualDiscountType(data.manualDiscountType || "percentage");
        setManualDiscountValue(data.manualDiscountValue || 0);
        setManualDiscountNote(data.manualDiscountNote || "");
      }
      
      setIsDataLoaded(true);
    }
  }, [existingQuoteData, isDataLoaded, defaultCategoryId]);

  // Debounce customer search for autocomplete
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCustomerSearch(customerSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [customerSearchQuery]);

  // Customer autocomplete search
  const { data: customerSuggestionsData } = useQuery<{ success: boolean; customers: Array<{ id: string; email: string; name: string | null; phone: string | null; company: string | null }> }>({
    queryKey: ["/api/admin/customers", debouncedCustomerSearch],
    queryFn: async () => {
      if (!debouncedCustomerSearch || debouncedCustomerSearch.length < 2) {
        return { success: true, customers: [] };
      }
      const res = await fetch(`/api/admin/customers?search=${encodeURIComponent(debouncedCustomerSearch)}`, { credentials: 'include' });
      return res.json();
    },
    enabled: debouncedCustomerSearch.length >= 2,
  });
  const customerSuggestions = customerSuggestionsData?.customers || [];

  // Close customer suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (customerSearchRef.current && !customerSearchRef.current.contains(e.target as Node)) {
        setShowCustomerSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
      p.brandName?.toLowerCase().includes(query) ||
      p.styleNumber?.toLowerCase().includes(query)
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
      unitCost: 0,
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
      unitCost: 0,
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
    const baseCost = parseFloat(product.basePrice || "0");
    const price = baseCost * 1.35;
    
    // First update the line item with basic info
    setLineItems(prev => prev.map(item => 
      item.id === lineItemId 
        ? { 
            ...item, 
            productId: product.id,
            supplierStyleId: product.supplierStyleId || null,
            productName: `${product.brandName} ${product.styleName}`,
            imageUrl: product.imageUrl || null,
            unitCost: baseCost,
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

  const getLineItemSizeUpcharge = (item: LineItem) => {
    return calculateSizeUpcharges(item.sizeQuantities);
  };

  const getLineItemTotal = (item: LineItem) => {
    const qty = getTotalQuantity(item);
    const garmentCost = qty * item.unitPrice;
    const imprintCost = getLineItemImprintCost(item);
    const sizeUpcharge = getLineItemSizeUpcharge(item);
    return garmentCost + imprintCost + sizeUpcharge;
  };

  const totalQuantity = lineItems.reduce((sum, item) => sum + getTotalQuantity(item), 0);
  const garmentTotal = lineItems.reduce((sum, item) => sum + (getTotalQuantity(item) * item.unitPrice), 0);
  const imprintTotal = lineItems.reduce((sum, item) => sum + getLineItemImprintCost(item), 0);

  // Size upcharges (2XL+)
  const sizeUpchargeTotal = lineItems.reduce((sum, item) => sum + calculateSizeUpcharges(item.sizeQuantities), 0);

  const itemTotal = garmentTotal + imprintTotal + sizeUpchargeTotal;
  const feesTotal = fees.reduce((sum, fee) => sum + (fee.quantity * fee.amount), 0);
  const subTotalBeforeOverhead = itemTotal + feesTotal;

  // Overhead (12% shop overhead) - hidden from customer, folded into total
  const overheadAmount = subTotalBeforeOverhead * OVERHEAD_CONFIG.overheadPercentage;
  const subTotalAfterOverhead = subTotalBeforeOverhead + overheadAmount;

  // Rush fee (25% premium)
  const rushFeeAmount = rushOrder ? subTotalAfterOverhead * OVERHEAD_CONFIG.rushOrderPremium : 0;

  const subTotal = subTotalAfterOverhead + rushFeeAmount;
  
  // NC Sales Tax (7.25%) - only if not tax exempt
  const NC_SALES_TAX_RATE = 0.0725;
  const salesTax = taxExempt ? 0 : subTotal * NC_SALES_TAX_RATE;
  const totalBeforeExtras = subTotal + salesTax + shippingCost;
  
  // Customer discount (applies to total after tax)
  const customerDiscountPercent = customerPricing?.discountPercentage || 0;
  const customerDiscountAmount = totalBeforeExtras * customerDiscountPercent;
  const totalAfterCustomerDiscount = totalBeforeExtras - customerDiscountAmount;
  
  // Manual discount (admin-applied one-off discount)
  const manualDiscountAmount = manualDiscountEnabled
    ? manualDiscountType === "percentage"
      ? totalAfterCustomerDiscount * (manualDiscountValue / 100)
      : Math.min(manualDiscountValue, totalAfterCustomerDiscount)
    : 0;
  const totalAfterDiscount = totalAfterCustomerDiscount - manualDiscountAmount;
  
  // Credit card processing fee
  const creditCardFeeAmount = creditCardFeeEnabled ? totalAfterDiscount * (creditCardFeeRate / 100) : 0;
  const grandTotal = totalAfterDiscount + creditCardFeeAmount;

  // Create quote mutation
  const saveQuote = useMutation({
    mutationFn: async (sendEmail: boolean) => {
      const ohMultiplier = 1 + OVERHEAD_CONFIG.overheadPercentage;
      const orderData = {
        contactName: customerName,
        contactEmail: customerEmail,
        contactPhone: customerPhone,
        organization: customerOrganization,
        nickname,
        customerNotes,
        productionNotes,
        status: "quote",
        items: lineItems.map(item => {
          const colorSpecificImage = item.color && item.colorData?.length
            ? item.colorData.find(c => c.colorName === item.color)?.colorFrontImage
            : null;
          return {
            productId: item.productId,
            supplierStyleId: item.supplierStyleId,
            productName: item.productName,
            color: item.color,
            imageUrl: colorSpecificImage || item.imageUrl,
            description: item.description,
            sizeQuantities: item.sizeQuantities,
            categoryId: item.categoryId,
            quantity: getTotalQuantity(item),
            unitCost: item.unitCost,
            unitPrice: parseFloat((item.unitPrice * ohMultiplier).toFixed(2)),
            total: parseFloat((getLineItemTotal(item) * ohMultiplier).toFixed(2)),
            imprints: item.imprints
          };
        }),
        fees: fees.map(fee => ({
          name: fee.name,
          description: fee.description,
          quantity: fee.quantity,
          amount: parseFloat((fee.amount * ohMultiplier).toFixed(2)),
          total: parseFloat((fee.quantity * fee.amount * ohMultiplier).toFixed(2)),
          isTaxed: fee.isTaxed
        })),
        totalQuantity,
        itemTotal: isFinite(itemTotal) ? itemTotal : 0,
        garmentTotal: isFinite(garmentTotal) ? garmentTotal : 0,
        imprintTotal: isFinite(imprintTotal) ? imprintTotal : 0,
        sizeUpchargeTotal: isFinite(sizeUpchargeTotal) ? sizeUpchargeTotal : 0,
        overheadAmount: isFinite(overheadAmount) ? overheadAmount : 0,
        overheadBaked: true,
        rushOrder,
        rushFeeAmount: isFinite(rushFeeAmount) ? rushFeeAmount : 0,
        feesTotal: isFinite(feesTotal) ? feesTotal : 0,
        salesTax: isFinite(salesTax) ? salesTax : 0,
        taxExempt,
        shippingCost: isFinite(shippingCost) ? shippingCost : 0,
        shippingMethod,
        creditCardFeeEnabled,
        creditCardFeeRate,
        creditCardFeeAmount: isFinite(creditCardFeeAmount) ? creditCardFeeAmount : 0,
        customerDiscountPercent: customerDiscountPercent || 0,
        customerDiscountAmount: customerDiscountAmount || 0,
        manualDiscountEnabled,
        manualDiscountType,
        manualDiscountValue: manualDiscountEnabled ? manualDiscountValue : 0,
        manualDiscountAmount: manualDiscountAmount || 0,
        manualDiscountNote: manualDiscountNote || "",
        totalPrice: isFinite(grandTotal) ? grandTotal : 0,
        sendEmail,
        mockups: savedMockups,
        tempQuoteId: isEditMode ? undefined : tempQuoteId,
        customerDueDate: customerDueDate || null,
        productionDueDate: productionDueDate || null,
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
    onError: (error: any) => {
      console.error("Quote save error:", error);
      toast({
        title: "Error",
        description: error?.message || `Failed to ${isEditMode ? 'update' : 'create'} quote. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const isValid = customerName.trim() && customerEmail.trim() && lineItems.some(item => getTotalQuantity(item) > 0);

  return (
    <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2 sm:gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/admin/orders")} data-testid="button-back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-lg sm:text-2xl font-bold truncate">{isEditMode ? `Edit Quote: ${existingQuoteData?.nickname || existingQuoteData?.orderNumber || ''}` : 'New Quote'}</h1>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 relative" ref={customerSearchRef}>
                  <Label htmlFor="customerName">Customer Name *</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setCustomerSearchQuery(e.target.value);
                      if (e.target.value.length >= 2) setShowCustomerSuggestions(true);
                    }}
                    onFocus={() => {
                      if (customerName.length >= 2) setShowCustomerSuggestions(true);
                    }}
                    placeholder="Start typing to search..."
                    autoComplete="off"
                    data-testid="input-customer-name"
                  />
                  {showCustomerSuggestions && customerSuggestions.length > 0 && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto">
                      {customerSuggestions.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover-elevate flex flex-col"
                          data-testid={`button-select-customer-${c.id}`}
                          onClick={() => {
                            setCustomerName(c.name || "");
                            setCustomerEmail(c.email);
                            if (c.phone) setCustomerPhone(c.phone);
                            if (c.company) setCustomerOrganization(c.company);
                            setShowCustomerSuggestions(false);
                            setCustomerSearchQuery("");
                          }}
                        >
                          <span className="font-medium">{c.name || c.email}</span>
                          <span className="text-xs text-muted-foreground flex flex-wrap gap-2">
                            <span>{c.email}</span>
                            {c.phone && <span>{c.phone}</span>}
                            {c.company && <span>{c.company}</span>}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customerDueDate">Customer Due Date</Label>
                  <Input
                    id="customerDueDate"
                    type="date"
                    value={customerDueDate}
                    onChange={(e) => setCustomerDueDate(e.target.value)}
                    data-testid="input-customer-due-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="productionDueDate">Production Due Date</Label>
                  <Input
                    id="productionDueDate"
                    type="date"
                    value={productionDueDate}
                    onChange={(e) => setProductionDueDate(e.target.value)}
                    data-testid="input-production-due-date"
                  />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Line Items Section */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 pb-4">
          <CardTitle className="text-lg">Line Items</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => addLineItem()}
              data-testid="button-add-line-item-header"
            >
              <Plus className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Line Item</span>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={addCategory}
              data-testid="button-add-category"
            >
              <FolderPlus className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">New Category</span>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setMockupBuilderOpen(true)}
              disabled={lineItems.filter(li => li.productId || li.productName).length === 0}
              data-testid="button-mockup-builder"
            >
              <Wand2 className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Mockup Builder</span>
            </Button>
            <Popover open={sizeSettingsOpen} onOpenChange={setSizeSettingsOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-manage-sizes">
                  <Settings2 className="h-4 w-4 sm:mr-1" />
                  <span className="hidden sm:inline">Manage Sizes</span>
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
                <div className="flex items-center justify-between gap-2 p-3 bg-muted/50 border-b flex-wrap">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 flex-shrink-0"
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
                      className="h-8 font-medium bg-transparent border-0 focus-visible:ring-1 max-w-32 sm:max-w-48"
                      data-testid={`input-category-name-${category.id}`}
                    />
                    <Badge variant="secondary" className="ml-1 sm:ml-2 text-xs whitespace-nowrap">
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
                  <div className="p-2 sm:p-4 space-y-4">
                    {categoryItems.map((item) => (
                      <div key={item.id} className="border rounded-lg p-2 sm:p-4 space-y-4 bg-muted/20">
              {/* Product Selection Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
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
                                value={`${product.brandName} ${product.styleName} ${product.styleNumber}`}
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
                                    Item #{product.styleNumber} &middot; ${(parseFloat(product.basePrice || "0") * 1.35).toFixed(2)} ea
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
                <div className="sm:col-span-2">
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
                <div className="sm:col-span-3">
                  <Label className="text-xs text-muted-foreground">Description</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => updateLineItem(item.id, "description", e.target.value)}
                    placeholder="Description"
                    data-testid={`input-description-${item.id}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs text-muted-foreground">Price/Unit</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={(() => {
                        const qty = getTotalQuantity(item);
                        const impCost = getLineItemImprintCost(item);
                        const decoPerUnit = qty > 0 ? impCost / qty : 0;
                        return (item.unitPrice + decoPerUnit).toFixed(2);
                      })()}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        const newTotal = parseFloat(val) || 0;
                        const qty = getTotalQuantity(item);
                        const impCost = getLineItemImprintCost(item);
                        const decoPerUnit = qty > 0 ? impCost / qty : 0;
                        updateLineItem(item.id, "unitPrice", Math.max(0, newTotal - decoPerUnit));
                      }}
                      className="pl-7 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      data-testid={`input-price-${item.id}`}
                    />
                  </div>
                </div>
                <div className="sm:col-span-1 flex justify-end">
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
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => {
                      const next = new Set(expandedBreakdowns);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      setExpandedBreakdowns(next);
                    }}
                    data-testid={`button-breakdown-${item.id}`}
                  >
                    <Info className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {expandedBreakdowns.has(item.id) && (() => {
                const qty = getTotalQuantity(item);
                const catQty = getCategoryTotalQuantity(item.categoryId);
                const pricingQty = catQty || qty;
                const decoMarkup = getDecorationMarkup(pricingQty);
                const imprintCostTotal = getLineItemImprintCost(item);
                const decorationPerUnit = qty > 0 ? imprintCostTotal / qty : 0;
                const lineSizeUpcharge = getLineItemSizeUpcharge(item);
                const totalPerUnit = qty > 0 ? (item.unitPrice + decorationPerUnit + lineSizeUpcharge / qty) : item.unitPrice;
                return (
                <div className="bg-muted/50 rounded p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Garment ({qty} x ${item.unitPrice.toFixed(2)}) — <span className="italic">manual price</span></span>
                    <span>${(qty * item.unitPrice).toFixed(2)}</span>
                  </div>
                  {item.imprints.length > 0 && (
                    <div className="text-[10px] text-muted-foreground/70 italic pl-1">
                      Decoration markup: {decoMarkup}x ({pricingQty < 96 ? '<96 pcs' : '96+ pcs'})
                    </div>
                  )}
                  {item.imprints.map((imp) => {
                    const cost = getImprintCost(imp, qty, catQty);
                    const perUnit = qty > 0 ? cost / qty : 0;
                    const facilityCostPerUnit = qty > 0 ? perUnit / decoMarkup : 0;
                    return (
                      <div key={imp.id} className="space-y-0.5">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            {imp.location} - {imp.method === 'screen' ? 'Screen Print' : imp.method === 'dtf' ? 'DTF' : 'Embroidery'} ({imp.colors || 1} color{(imp.colors || 1) > 1 ? 's' : ''}) @ ${perUnit.toFixed(2)}/ea
                          </span>
                          <span>${cost.toFixed(2)}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground/70 pl-3 italic">
                          Facility: ${facilityCostPerUnit.toFixed(2)}/ea x {decoMarkup}x = ${perUnit.toFixed(2)}/ea
                        </div>
                      </div>
                    );
                  })}
                  {lineSizeUpcharge > 0 && (
                    <>
                      <Separator className="my-1" />
                      <div className="flex justify-between text-muted-foreground">
                        <span>Size Upcharges (2XL+)</span>
                        <span>${lineSizeUpcharge.toFixed(2)}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground/70 pl-3">
                        {Object.entries(item.sizeQuantities)
                          .filter(([size, q]) => {
                            const norm = size.toUpperCase().trim();
                            const upcharge = SIZE_UPCHARGES[norm] || 0;
                            return upcharge > 0 && q > 0;
                          })
                          .map(([size, q]) => {
                            const norm = size.toUpperCase().trim();
                            const upcharge = SIZE_UPCHARGES[norm] || 0;
                            return `${size}: ${q} x $${upcharge.toFixed(2)}`;
                          })
                          .join(', ')}
                      </div>
                    </>
                  )}
                  {item.imprints.length > 0 && (
                    <>
                      <Separator className="my-1" />
                      <div className="flex justify-between text-muted-foreground">
                        <span>Decoration Total ({qty} x ${decorationPerUnit.toFixed(2)})</span>
                        <span>${imprintCostTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Combined Per Unit</span>
                        <span>${totalPerUnit.toFixed(2)}/ea</span>
                      </div>
                    </>
                  )}
                  <Separator className="my-1" />
                  <div className="flex justify-between font-medium">
                    <span>Line Total</span>
                    <span>${getLineItemTotal(item).toFixed(2)}</span>
                  </div>
                </div>
                );
              })()}

              {/* Imprints */}
              {item.imprints.length > 0 && (
                <div className="space-y-2 pl-4 border-l-2 border-primary/20">
                  {item.imprints.map((imprint) => {
                    const qty = getTotalQuantity(item);
                    const categoryQty = getCategoryTotalQuantity(item.categoryId);
                    const impCost = getImprintCost(imprint, qty, categoryQty);
                    return (
                    <div key={imprint.id} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 p-2 bg-background rounded overflow-x-auto">
                      <Palette className="h-4 w-4 text-muted-foreground flex-shrink-0" />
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
                    <div className="flex flex-col sm:flex-row gap-4 items-start mt-2 p-3 bg-muted/30 rounded-lg">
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
            <CardTitle className="text-lg">Mockup Images</CardTitle>
            <Badge variant="secondary">{savedMockups.length} mockup(s)</Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {savedMockups.map((mockup, index) => (
                <div key={index} className="relative group">
                  <button
                    onClick={() => setLightboxIndex(index)}
                    className="w-full cursor-pointer"
                    data-testid={`button-view-mockup-${index}`}
                  >
                    <img 
                      src={mockup.imageUrl} 
                      alt={mockup.name}
                      className="w-full aspect-[3/4] object-contain rounded-md"
                    />
                  </button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (lightboxIndex === index) setLightboxIndex(null);
                      else if (lightboxIndex !== null && lightboxIndex > index) setLightboxIndex(lightboxIndex - 1);
                      setSavedMockups(prev => prev.filter((_, i) => i !== index));
                    }}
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

      {/* Mockup Lightbox */}
      {lightboxIndex !== null && savedMockups[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80"
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Mockup image viewer"
          data-testid="mockup-lightbox"
        >
          <div className="relative max-w-3xl max-h-[90vh] w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <img
              src={savedMockups[lightboxIndex].imageUrl}
              alt={savedMockups[lightboxIndex].name}
              className="w-full h-auto max-h-[85vh] object-contain rounded-lg"
              data-testid="lightbox-image"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white px-4 py-2 rounded-b-lg text-sm">
              {savedMockups[lightboxIndex].name}
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="absolute -top-3 -right-3 bg-background text-foreground rounded-full shadow-lg"
              onClick={() => setLightboxIndex(null)}
              autoFocus
              data-testid="button-close-lightbox"
            >
              <X className="h-4 w-4" />
            </Button>
            {savedMockups.length > 1 && (
              <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-2 pointer-events-none">
                <Button
                  size="icon"
                  variant="ghost"
                  className="bg-background/80 rounded-full shadow pointer-events-auto"
                  onClick={() => setLightboxIndex((lightboxIndex - 1 + savedMockups.length) % savedMockups.length)}
                  data-testid="button-lightbox-prev"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="bg-background/80 rounded-full shadow pointer-events-auto"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % savedMockups.length)}
                  data-testid="button-lightbox-next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Summary Section */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-end">
            <div className="w-full sm:w-72 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Total Quantity</span>
                <span className="font-medium">{totalQuantity}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-medium">Item Total</span>
                <span>${itemTotal.toFixed(2)}</span>
              </div>
              {sizeUpchargeTotal > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span className="pl-2">incl. Size Upcharges (2XL+)</span>
                  <span>${sizeUpchargeTotal.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="font-medium">Fees Total</span>
                <span>${feesTotal.toFixed(2)}</span>
              </div>

              {/* Overhead (admin-only, hidden from customer) */}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Info className="h-3 w-3" />
                  Overhead ({Math.round(OVERHEAD_CONFIG.overheadPercentage * 100)}%)
                  <Badge variant="secondary" className="text-[10px] ml-1">admin only</Badge>
                </span>
                <span className="text-muted-foreground">${overheadAmount.toFixed(2)}</span>
              </div>

              {/* Rush Order Toggle */}
              <div className="flex justify-between items-center text-sm">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="rushOrder"
                    checked={rushOrder}
                    onChange={(e) => setRushOrder(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                    data-testid="checkbox-rush-order"
                  />
                  <label htmlFor="rushOrder" className="text-muted-foreground cursor-pointer">
                    Rush Order ({Math.round(OVERHEAD_CONFIG.rushOrderPremium * 100)}% premium)
                  </label>
                </div>
              </div>
              {rushOrder && rushFeeAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground pl-6">Rush Fee</span>
                  <span>${rushFeeAmount.toFixed(2)}</span>
                </div>
              )}

              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Sub Total</span>
                <span>${subTotal.toFixed(2)}</span>
              </div>
              
              {/* Tax Exempt Toggle */}
              <div className="flex justify-between items-center text-sm">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="taxExempt"
                    checked={taxExempt}
                    onChange={(e) => setTaxExempt(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                    data-testid="checkbox-tax-exempt"
                  />
                  <label htmlFor="taxExempt" className="text-muted-foreground cursor-pointer">
                    Tax Exempt (Out of State)
                  </label>
                </div>
              </div>
              
              <div className="flex justify-between text-sm">
                <span className={`text-muted-foreground ${taxExempt ? 'line-through' : ''}`}>
                  NC Sales Tax (7.25%)
                </span>
                <span className={taxExempt ? 'line-through text-muted-foreground' : ''}>
                  ${(taxExempt ? 0 : salesTax).toFixed(2)}
                </span>
              </div>
              
              {/* Shipping */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Shipping:</span>
                  <div className="flex items-center gap-1">
                    <span className="text-sm">$</span>
                    <Input
                      type="number"
                      value={shippingCost || ""}
                      onChange={(e) => setShippingCost(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-24 h-8"
                      step="0.01"
                      min="0"
                      data-testid="input-shipping-cost"
                    />
                  </div>
                </div>
                {shippingCost > 0 && (
                  <Input
                    value={shippingMethod}
                    onChange={(e) => setShippingMethod(e.target.value)}
                    placeholder="Shipping method (e.g., UPS Ground)"
                    className="h-8 text-sm"
                    data-testid="input-shipping-method"
                  />
                )}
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

              {/* Manual Discount */}
              <Separator />
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="manualDiscount"
                      checked={manualDiscountEnabled}
                      onChange={(e) => setManualDiscountEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300"
                      data-testid="checkbox-manual-discount"
                    />
                    <label htmlFor="manualDiscount" className="text-muted-foreground cursor-pointer flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      Quote Discount
                    </label>
                  </div>
                  {manualDiscountEnabled && (
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        value={manualDiscountValue || ""}
                        onChange={(e) => setManualDiscountValue(parseFloat(e.target.value) || 0)}
                        className="w-20 h-7 text-sm text-right"
                        step={manualDiscountType === "percentage" ? "1" : "0.01"}
                        min="0"
                        max={manualDiscountType === "percentage" ? "100" : undefined}
                        placeholder="0"
                        data-testid="input-manual-discount-value"
                      />
                      <button
                        type="button"
                        onClick={() => setManualDiscountType(manualDiscountType === "percentage" ? "fixed" : "percentage")}
                        className="h-7 px-2 text-xs border rounded-md hover-elevate"
                        data-testid="button-toggle-discount-type"
                      >
                        {manualDiscountType === "percentage" ? "%" : "$"}
                      </button>
                    </div>
                  )}
                </div>
                {manualDiscountEnabled && (
                  <Input
                    value={manualDiscountNote}
                    onChange={(e) => setManualDiscountNote(e.target.value)}
                    placeholder="Discount reason (e.g., Repeat customer, Bulk order)"
                    className="h-7 text-xs"
                    data-testid="input-manual-discount-note"
                  />
                )}
                {manualDiscountEnabled && manualDiscountAmount > 0 && (
                  <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                    <span className="flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      Discount
                      {manualDiscountType === "percentage" ? ` (${manualDiscountValue}%)` : ""}
                    </span>
                    <span>-${manualDiscountAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Credit Card Fee Toggle */}
              <div className="flex justify-between items-center text-sm">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="creditCardFee"
                    checked={creditCardFeeEnabled}
                    onChange={(e) => setCreditCardFeeEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                    data-testid="checkbox-credit-card-fee"
                  />
                  <label htmlFor="creditCardFee" className="text-muted-foreground cursor-pointer">
                    Credit Card Fee
                  </label>
                </div>
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    value={creditCardFeeRate}
                    onChange={(e) => setCreditCardFeeRate(parseFloat(e.target.value) || 0)}
                    className="w-16 h-7 text-sm text-right"
                    step="0.1"
                    min="0"
                    max="10"
                    disabled={!creditCardFeeEnabled}
                    data-testid="input-credit-card-rate"
                  />
                  <span className="text-muted-foreground">%</span>
                </div>
              </div>
              {creditCardFeeEnabled && creditCardFeeAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground pl-6">CC Fee ({creditCardFeeRate}%)</span>
                  <span>${creditCardFeeAmount.toFixed(2)}</span>
                </div>
              )}

              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>Total Due</span>
                <span>${grandTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-medium">Paid</span>
                <span>${(existingQuoteData?.paidAmount ? parseFloat(String(existingQuoteData.paidAmount)) : 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-primary">
                <span>Amount Outstanding</span>
                <span>${(grandTotal - (existingQuoteData?.paidAmount ? parseFloat(String(existingQuoteData.paidAmount)) : 0)).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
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
            className="flex-1 sm:flex-initial"
            onClick={() => saveQuote.mutate(false)}
            disabled={!isValid || saveQuote.isPending}
            data-testid="button-save"
          >
            Save
          </Button>
          <Button
            className="flex-1 sm:flex-initial"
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
          .map(li => {
            // Extract style number from product name or description
            // Try description first (e.g., "Comfort Colors 1717" -> "1717")
            // Then try product name (e.g., "1822 - Ice Blue" -> "1822")
            const descMatch = li.description?.match(/(\d{3,}[A-Z]?)/i);
            const nameMatch = li.productName?.match(/(\d{3,}[A-Z]?)/i);
            // Prefer description style (usually the actual style like "1717") over name (often supplier ID like "1822")
            const styleFromDesc = descMatch ? descMatch[1] : undefined;
            const styleFromName = nameMatch ? nameMatch[1] : undefined;
            
            // Force log to debug
            console.log('[CreateQuote] Line item mapping:', {
              productName: li.productName,
              description: li.description,
              color: li.color,
              styleFromDesc,
              styleFromName,
              supplierStyleId: li.supplierStyleId
            });
            
            // Extract color from product name or description if color field is empty/placeholder
            // Pattern: "Brand Style# - ColorName" or just "- ColorName"
            let effectiveColor = li.color;
            if (!effectiveColor || effectiveColor === 'To be discussed' || effectiveColor === '') {
              // Try product name first (e.g., "1822 - Ice Blue")
              const nameColorMatch = li.productName?.match(/\s-\s+(.+?)$/i);
              // Try description second (e.g., "Comfort Colors 1717 - Ivory")
              const descColorMatch = li.description?.match(/\s-\s+(.+?)$/i);
              
              if (nameColorMatch && nameColorMatch[1].toLowerCase() !== 'to be discussed') {
                effectiveColor = nameColorMatch[1].trim();
              } else if (descColorMatch) {
                effectiveColor = descColorMatch[1].trim();
              }
              
              if (import.meta.env.DEV) {
                console.log('[CreateQuote] Color extraction:', {
                  originalColor: li.color,
                  nameColorMatch: nameColorMatch?.[1],
                  descColorMatch: descColorMatch?.[1],
                  finalColor: effectiveColor
                });
              }
            }
            
            return {
              name: li.productName || li.description || `Product ${li.supplierStyleId || ''}`,
              color: effectiveColor,
              imageUrl: li.imageUrl || '',
              // Use style from description first (actual style), then name, then supplierStyleId
              styleNumber: styleFromDesc || styleFromName || li.supplierStyleId || undefined,
              supplierStyleId: li.supplierStyleId || undefined,
              quantity: getTotalQuantity(li),
            };
          })}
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
