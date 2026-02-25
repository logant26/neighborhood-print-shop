import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Upload, ArrowLeft, ArrowRight, Check, Shirt, Palette, MapPin, Hash, X, Image as ImageIcon, Ruler, TrendingDown, Zap, Loader2, Search, ShoppingBag, Printer, FileText, CreditCard, Truck, Plus, Mail, Save, LogOut } from "lucide-react";
import { useLocation } from "wouter";
import { ARTWORK_SIZE_PRESETS, PRINT_LOCATION_SPECS, chooseBestPrintMethod, SHIPPING_OPTIONS, calculateDecorationPricing, type PrintMethod, type ShippingMethod } from "@shared/pricing";
import { GiPoloShirt, GiTShirt, GiHoodie, GiShorts, GiTrousers, GiBilledCap, GiBackpack, GiBabyFace, GiSleevelessJacket, GiShirt, GiMonclerJacket } from "react-icons/gi";
import type { IconType } from "react-icons";
import { Textarea } from "@/components/ui/textarea";
import tshirtIcon from "@assets/shirt_1767632291377.png";
import longSleeveIcon from "@assets/long_sleeve_1767632426778.png";
import tankTopIcon from "@assets/tanktop_1767632492747.png";
import hoodieIcon from "@assets/hoodie_1767632648251.png";
import crewneckIcon from "@assets/crewneck_1767632887469.png";
import pantsIcon from "@assets/pants_1767633028487.png";
import shortsIcon from "@assets/shorts_1767633134908.png";
import jacketsIcon from "@assets/jackets_and_outerwear_1767633331987.png";
import bagsIcon from "@assets/bags_1767633503954.png";
import hatsIcon from "@assets/hats_1767633800102.png";
import youthIcon from "@assets/youth_shirts_1767633890980.png";
import polosIcon from "@assets/polos_1767633965517.png";
import otherIcon from "@assets/other_1767634075455.png";
import activewearIcon from "@assets/activewear_1767650214955.png";
import { Skeleton } from "@/components/ui/skeleton";
import { MockupPreview, type ArtworkState, LOCATION_POSITIONS } from "@/components/MockupPreview";
import { QuoteDownloadButton, QuotePrintButton, QuotePreviewButton } from "@/components/QuotePDF";
import type { ProductCategory, SupplierProduct, SupplierVariant } from "@shared/schema";

interface CategoriesResponse {
  success: boolean;
  categories: ProductCategory[];
}

interface ProductsResponse {
  success: boolean;
  products: SupplierProduct[];
}

interface ProductDetailResponse {
  success: boolean;
  product: SupplierProduct;
  variants: SupplierVariant[];
}

const categoryCustomImages: Record<string, string> = {
  "t-shirts": tshirtIcon,
  "long-sleeves": longSleeveIcon,
  "tank-tops": tankTopIcon,
  "hoodies": hoodieIcon,
  "sweatshirts": crewneckIcon,
  "pants": pantsIcon,
  "shorts": shortsIcon,
  "jackets": jacketsIcon,
  "bags": bagsIcon,
  "hats": hatsIcon,
  "youth": youthIcon,
  "polos": polosIcon,
  "activewear": activewearIcon,
  "other": otherIcon,
};

const defaultCustomImage = otherIcon;

const categoryIcons: Record<string, IconType> = {
  "t-shirts": GiTShirt,
  "long-sleeves": GiShirt,
  "tank-tops": GiSleevelessJacket,
  "hoodies": GiHoodie,
  "sweatshirts": GiHoodie,
  "pants": GiTrousers,
  "shorts": GiShorts,
  "jackets": GiMonclerJacket,
  "bags": GiBackpack,
  "hats": GiBilledCap,
  "youth": GiBabyFace,
  "polos": GiPoloShirt,
};

const getCategoryCustomImage = (slug: string): string => {
  return categoryCustomImages[slug] || defaultCustomImage;
};

const getCategoryIcon = (slug: string): IconType => {
  return categoryIcons[slug] || GiTShirt;
};

// Customer-friendly category descriptions
const categoryDescriptions: Record<string, string> = {
  "t-shirts": "Classic T-Shirt",
  "long-sleeves": "Long Sleeve Shirt",
  "tank-tops": "Tank Top",
  "hoodies": "Hooded Sweatshirt",
  "sweatshirts": "Crewneck Sweatshirt",
  "pants": "Pants",
  "shorts": "Athletic Shorts",
  "jackets": "Jacket",
  "bags": "Tote Bag",
  "hats": "Cap",
  "youth": "Youth Apparel",
  "polos": "Polo Shirt",
  "activewear": "Performance Wear",
  "other": "Apparel",
};

const getProductSubtitle = (categorySlug: string): string => {
  return categoryDescriptions[categorySlug] || "Apparel";
};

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
      return { extension: 'SVG', label: 'Vector File', color: 'bg-green-500', isVector: true };
    case 'png':
      return { extension: 'PNG', label: 'PNG Image', color: 'bg-blue-500', isVector: false };
    case 'jpg':
    case 'jpeg':
      return { extension: 'JPG', label: 'JPEG Image', color: 'bg-blue-400', isVector: false };
    default:
      return { extension: ext.toUpperCase(), label: 'File', color: 'bg-gray-500', isVector: true };
  }
};

const quantityBreaks = [
  { min: 12, max: 24, discount: 0, label: "12-24 units" },
  { min: 25, max: 49, discount: 5, label: "25-49 units" },
  { min: 50, max: 99, discount: 10, label: "50-99 units" },
  { min: 100, max: 249, discount: 15, label: "100-249 units" },
  { min: 250, max: Infinity, discount: 20, label: "250+ units" },
];

interface DesignUpload {
  id: string;
  fileName: string;
  previewUrl: string | null;
  notes: string;
  location: string; // Which print location this design is for
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
  colorCount: number;
  stitchCount: number; // For embroidery
}

interface LocationSetting {
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
  colorCount: number;
}

interface OrderBuilderProps {
  onQuoteUpdate?: (data: {
    garment: string;
    garmentId?: string;
    selectedColor: string;
    garmentCost: number;
    quantity: number;
    locations: { location: string; colors: number }[];
    colors: number;
    stitchCount?: number;
    rushOrder?: boolean;
    printMethod: PrintMethod;
    artworkWidth?: number;
    artworkHeight?: number;
    isComplete?: boolean;
    shippingMethod?: ShippingMethod;
    sizeQuantities?: Record<string, number>;
  }) => void;
  onSubmit?: () => void;
  onRequestQuote?: () => void;
}

const printLocations = [
  { id: "front-center", label: "Front Center", defaultPreset: "standard-front" },
  { id: "back-center", label: "Back Center", defaultPreset: "back-large" },
  { id: "left-chest", label: "Left Chest", defaultPreset: "left-chest" },
  { id: "right-chest", label: "Right Chest", defaultPreset: "left-chest" },
  { id: "left-sleeve", label: "Left Sleeve", defaultPreset: "sleeve" },
  { id: "right-sleeve", label: "Right Sleeve", defaultPreset: "sleeve" },
];

const getDefaultLocationSetting = (locationId: string): LocationSetting => {
  // Use location-specific specs for realistic sizing
  const locationSpec = PRINT_LOCATION_SPECS[locationId];
  if (locationSpec) {
    return {
      artworkPreset: 'custom',
      artworkWidth: locationSpec.defaultWidth,
      artworkHeight: locationSpec.defaultHeight,
      colorCount: 1,
    };
  }
  // Fallback to standard front sizing
  return {
    artworkPreset: 'full-front',
    artworkWidth: 10,
    artworkHeight: 12,
    colorCount: 1,
  };
};

export default function OrderBuilder({ onQuoteUpdate, onSubmit, onRequestQuote }: OrderBuilderProps) {
  const [step, setStep] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedProduct, setSelectedProduct] = useState<SupplierProduct | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [locationSettings, setLocationSettings] = useState<Record<string, LocationSetting>>({});
  const [artworkStates, setArtworkStates] = useState<Record<string, ArtworkState>>({});
  const [mockupContainerWidth, setMockupContainerWidth] = useState(300);
  const [colorCount, setColorCount] = useState(1);
  const [quantities, setQuantities] = useState<Record<string, number>>({
    S: 0, M: 0, L: 0, XL: 0, "2XL": 0, "3XL": 0, "4XL": 0, "5XL": 0,
  });
  const [designs, setDesigns] = useState<DesignUpload[]>([]);
  const [designAssignments, setDesignAssignments] = useState<Record<string, string>>({}); // locationId -> designId
  const [rushOrder, setRushOrder] = useState(false);
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('standard');
  const [productSearch, setProductSearch] = useState("");
  const [printMethod, setPrintMethod] = useState<PrintMethod>('screen');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevQuoteRef = useRef<string>("");
  const containerRef = useRef<HTMLDivElement>(null);
  const colorSectionRef = useRef<HTMLDivElement>(null);
  const productDetailsSectionRef = useRef<HTMLDivElement>(null);
  const navButtonsRef = useRef<HTMLDivElement>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [, navigate] = useLocation();
  
  // Check if order has been started (any progress made)
  const hasOrderProgress = useMemo(() => {
    return customerName !== "" ||
           customerEmail !== "" ||
           selectedCategory !== "" || 
           selectedProduct !== null || 
           designs.length > 0 || 
           Object.values(quantities).some(q => q > 0);
  }, [customerName, customerEmail, selectedCategory, selectedProduct, designs, quantities]);
  
  // Browser beforeunload warning for unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasOrderProgress) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasOrderProgress]);

  // Save abandoned cart - capture email immediately when user moves past step 1
  const abandonedCartSaved = useRef(false);
  const lastSavedStep = useRef(0);
  
  useEffect(() => {
    // Save as soon as user has valid email and moves past step 1
    const hasValidEmail = customerEmail && customerEmail.includes("@");
    const shouldSave = hasValidEmail && step >= 2 && step < 7;
    
    // Only save if step has changed or it's first save
    if (shouldSave && (!abandonedCartSaved.current || step > lastSavedStep.current)) {
      const saveAbandonedCart = async () => {
        try {
          const cartData = {
            customerName,
            customerEmail,
            selectedCategory,
            selectedProduct: selectedProduct ? {
              styleId: selectedProduct.supplierStyleId,
              styleName: selectedProduct.styleName,
              brandName: selectedProduct.brandName,
            } : null,
            selectedColor,
            printMethod,
            designs: designs.map(d => ({
              id: d.id,
              fileName: d.fileName,
              previewUrl: d.previewUrl,
            })),
            quantities,
            step,
          };
          
          await apiRequest('POST', '/api/abandoned-cart', { customerName, customerEmail, cartData });
          abandonedCartSaved.current = true;
          lastSavedStep.current = step;
          console.log('[OrderBuilder] Abandoned cart saved at step', step);
        } catch (error) {
          console.error('[OrderBuilder] Failed to save abandoned cart:', error);
        }
      };
      
      // Save immediately when moving to step 2, debounce for later updates
      const delay = step === 2 && !abandonedCartSaved.current ? 0 : 2000;
      const timeoutId = setTimeout(saveAbandonedCart, delay);
      return () => clearTimeout(timeoutId);
    }
  }, [customerName, customerEmail, designs.length, step, selectedCategory, selectedProduct, selectedColor, printMethod, quantities]);
  
  // Scroll to top of OrderBuilder when step changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [step]);
  
  // Ref to track previous colorOptions length for scroll trigger
  const prevColorOptionsLength = useRef(0);
  
  // Scroll to product details when color is selected (after render completes)
  useEffect(() => {
    if (selectedColor && selectedProduct) {
      // Use requestAnimationFrame to ensure the DOM has updated with the new color selection
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (productDetailsSectionRef.current) {
            productDetailsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            navButtonsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
          }
        }, 50);
      });
    }
  }, [selectedColor, selectedProduct]);
  
  // Scroll to product details section (shows description after color pick)
  const scrollToProductDetails = () => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (productDetailsSectionRef.current) {
          productDetailsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          navButtonsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
      }, 50);
    });
  };
  
  // Scroll to navigation buttons (show Next button)
  const scrollToNavButtons = () => {
    setTimeout(() => {
      navButtonsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 100);
  };
  
  // Function to assign a design to a location
  const assignDesignToLocation = (locationId: string, designId: string | null) => {
    setDesignAssignments(prev => {
      if (designId === null) {
        const updated = { ...prev };
        delete updated[locationId];
        return updated;
      }
      return { ...prev, [locationId]: designId };
    });
  };

  const { data: categoriesData, isLoading: isLoadingCategories } = useQuery<CategoriesResponse>({
    queryKey: ["/api/catalog/categories"],
  });

  const { data: productsData, isLoading: isLoadingProducts } = useQuery<ProductsResponse>({
    queryKey: ["/api/catalog/products", selectedCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory) params.set("categoryId", selectedCategory);
      const response = await fetch(`/api/catalog/products?${params.toString()}`);
      return response.json();
    },
    enabled: !!selectedCategory,
    staleTime: 0, // Always fetch fresh data to avoid stale prices
  });

  const { data: productDetail } = useQuery<ProductDetailResponse>({
    queryKey: ["/api/catalog/products", selectedProduct?.id],
    queryFn: async () => {
      const response = await fetch(`/api/catalog/products/${selectedProduct?.id}`);
      return response.json();
    },
    enabled: !!selectedProduct?.id,
  });

  // Fetch S&S product data with view-specific images and live pricing
  interface SSProductData {
    colorName: string;
    colorCode: string;
    colorHex?: string;
    colorFrontImage: string;
    colorBackImage: string;
    colorSideImage: string;
    colorDirectSideImage: string;
    piecePrice: number;
    sizeName: string;
  }
  
  interface SSVariantData {
    colorName: string;
    colorCode: string;
    sizeName: string;
    piecePrice: number;
    qty: number;
    inStock: boolean;
    colorFrontImage: string;
    colorBackImage: string;
    colorSideImage: string;
    colorDirectSideImage: string;
  }
  
  const { data: ssProductImages } = useQuery<{ success: boolean; products: SSProductData[]; allVariants?: SSVariantData[] }>({
    queryKey: ["/api/ss-activewear/products", selectedProduct?.supplierStyleId],
    queryFn: async () => {
      const response = await fetch(`/api/ss-activewear/products/${selectedProduct?.supplierStyleId}`);
      return response.json();
    },
    enabled: !!selectedProduct?.supplierStyleId && !selectedProduct?.isCustomProduct,
  });
  
  const ssProducts = ssProductImages?.products || [];
  // allVariants contains ALL color+size combinations for proper size availability
  const ssAllVariants = ssProductImages?.allVariants || [];
  
  // Direct S&S image lookup by color name (bypasses all intermediate processing)
  // This ensures we always have images when S&S API returns them
  const ssImageByColor = useMemo(() => {
    const map = new Map<string, string>();
    for (const variant of ssAllVariants) {
      if (variant.colorFrontImage && !map.has(variant.colorName)) {
        map.set(variant.colorName, variant.colorFrontImage);
      }
    }
    // Also check products array as backup
    for (const prod of ssProducts) {
      if (prod.colorFrontImage && !map.has(prod.colorName)) {
        map.set(prod.colorName, prod.colorFrontImage);
      }
    }
    return map;
  }, [ssAllVariants, ssProducts]);

  // Category popularity ranking (most popular first)
  // Row 1: T-Shirts, Hoodies, Long Sleeves, Sweatshirts, Youth, Activewear
  // Row 2: Polos, Tank Tops, Hats, Jackets, Pants, Bags, Other
  const categoryPopularity: Record<string, number> = {
    "t-shirts": 1,
    "hoodies": 2,
    "long-sleeves": 3,
    "sweatshirts": 4,
    "youth": 5,
    "activewear": 6,
    "polos": 7,
    "tank-tops": 8,
    "hats": 9,
    "jackets": 10,
    "pants": 11,
    "bags": 12,
    "other": 99,
  };
  
  const categories = (categoriesData?.categories || []).sort((a, b) => {
    const popA = categoryPopularity[a.slug] || 50;
    const popB = categoryPopularity[b.slug] || 50;
    return popA - popB;
  });
  
  // Brand popularity ranking (most popular first)
  // Use normalized keys (lowercase, no special chars) for better matching
  const brandPopularityRanks = [
    ["bella", "canvas"], // Bella + Canvas, BELLA+CANVAS, etc.
    ["gildan"],
    ["comfort", "colors"],
    ["next", "level"],
    ["champion"],
    ["hanes"],
    ["jerzees"],
    ["port", "company"],
    ["alternative"],
    ["district"],
    ["sport", "tek"],
    ["augusta"],
    ["adidas"],
    ["nike"],
    ["carhartt"],
  ];
  
  const getBrandPopularity = (brandName: string | null | undefined): number => {
    if (!brandName) return 99;
    const lower = brandName.toLowerCase();
    for (let i = 0; i < brandPopularityRanks.length; i++) {
      const keywords = brandPopularityRanks[i];
      if (keywords.every(kw => lower.includes(kw))) {
        return i + 1;
      }
    }
    return 50; // Unknown brands go in the middle
  };
  
  // Filter and sort products
  const rawProducts = productsData?.products || [];
  const products = rawProducts
    .filter(p => {
      if (!productSearch.trim()) return true;
      const search = productSearch.toLowerCase();
      return (
        p.brandName?.toLowerCase().includes(search) ||
        p.styleName?.toLowerCase().includes(search) ||
        p.styleNumber?.toLowerCase().includes(search) ||
        p.description?.toLowerCase().includes(search)
      );
    })
    .sort((a, b) => {
      const popA = getBrandPopularity(a.brandName);
      const popB = getBrandPopularity(b.brandName);
      return popA - popB;
    });
  
  const variants = productDetail?.variants || [];
  
  // Group unique colors with their data (hex, swatch image, product image, stock status)
  // Combine database variants with S&S API images for best coverage
  const colorOptions = (() => {
    // Build S&S lookup map for filling in missing images
    const ssLookup = new Map<string, typeof ssProducts[0]>();
    if (ssProducts) {
      for (const ssProd of ssProducts) {
        if (!ssLookup.has(ssProd.colorName)) {
          ssLookup.set(ssProd.colorName, ssProd);
        }
      }
    }
    
    // First try to build from database variants
    if (variants.length > 0) {
      return variants.reduce((acc, v) => {
        const existing = acc.find(c => c.colorName === v.colorName);
        if (existing) {
          // Add to total inventory for this color
          existing.totalInventory += (v.inventory || 0);
          if (v.isAvailable) existing.hasAvailableSizes = true;
          // Update colorCode if this variant has one and existing doesn't
          if (!existing.colorCode && v.colorCode) {
            existing.colorCode = v.colorCode;
          }
        } else {
          // Try to get S&S API data for images if database variant doesn't have them
          const ssData = ssLookup.get(v.colorName);
          const swatchImage = v.colorSwatchImage || ssData?.colorFrontImage || null;
          const productImage = v.imageUrl || ssData?.colorFrontImage || null;
          const hexCode = v.colorHexCode || ssData?.colorHex || null;
          
          acc.push({
            colorName: v.colorName,
            colorCode: v.colorCode || ssData?.colorCode || null,
            colorHexCode: hexCode,
            colorSwatchImage: swatchImage,
            imageUrl: productImage,
            totalInventory: v.inventory || 0,
            hasAvailableSizes: v.isAvailable ?? true,
          });
        }
        return acc;
      }, [] as { colorName: string; colorCode: string | null; colorHexCode: string | null; colorSwatchImage: string | null; imageUrl: string | null; totalInventory: number; hasAvailableSizes: boolean }[]);
    }
    
    // For custom products, use stored availableColors from the product itself
    if (selectedProduct?.isCustomProduct && selectedProduct?.availableColors) {
      const productColors = selectedProduct.availableColors as Array<{ name: string; hexCode?: string; imageUrl?: string; swatchUrl?: string; code?: string }>;
      if (Array.isArray(productColors) && productColors.length > 0) {
        return productColors.map(color => ({
          colorName: color.name,
          colorCode: color.code || null,
          colorHexCode: color.hexCode || null,
          colorSwatchImage: color.swatchUrl || color.imageUrl || null,
          imageUrl: color.swatchUrl || color.imageUrl || selectedProduct.imageUrl || null,
          totalInventory: 1000, // Assume available for custom products
          hasAvailableSizes: true,
        }));
      }
    }
    
    // Fallback: Build color options from S&S API data when variants are empty
    if (ssProducts && ssProducts.length > 0) {
      const colorMap = new Map<string, typeof ssProducts[0]>();
      for (const ssProd of ssProducts) {
        if (!colorMap.has(ssProd.colorName)) {
          colorMap.set(ssProd.colorName, ssProd);
        }
      }
      return Array.from(colorMap.values()).map(ssProd => ({
        colorName: ssProd.colorName,
        colorCode: ssProd.colorCode || null,
        colorHexCode: null, // S&S doesn't provide hex directly
        colorSwatchImage: ssProd.colorFrontImage || null,
        imageUrl: ssProd.colorFrontImage || null,
        totalInventory: 1000, // Assume available when using API fallback
        hasAvailableSizes: true,
      }));
    }
    
    return [];
  })();
  
  const availableColors = colorOptions.map(c => c.colorName);
  const selectedVariant = variants.find(v => v.colorName === selectedColor);
  const selectedColorOption = colorOptions.find(c => c.colorName === selectedColor);
  
  // Scroll to color options when they become available after product selection
  useEffect(() => {
    // Only scroll when colorOptions goes from 0 to >0 (just loaded)
    if (selectedProduct && colorOptions.length > 0 && prevColorOptionsLength.current === 0) {
      // Give the DOM time to render the color section
      setTimeout(() => {
        colorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
    prevColorOptionsLength.current = colorOptions.length;
  }, [selectedProduct, colorOptions.length]);
  
  // Get effective base price - manualBasePrice first, then live API, then stored database price
  const effectiveBasePrice = useMemo(() => {
    if (!selectedProduct) return 0;
    // Priority 1: Manual price override (admin-set)
    const manualPrice = parseFloat(selectedProduct.manualBasePrice || "0");
    if (manualPrice > 0) return manualPrice;
    // Priority 2: Live S&S API price (most current)
    if (ssProducts && ssProducts.length > 0) {
      const prices = ssProducts.map(p => p.piecePrice || 0).filter(p => p > 0);
      if (prices.length > 0) return Math.min(...prices);
    }
    // Priority 3: Stored base price from database (fallback if API unavailable)
    const basePrice = parseFloat(selectedProduct.basePrice || "0");
    if (basePrice > 0) return basePrice;
    return 0;
  }, [selectedProduct, ssProducts]);
  
  // Get size-level inventory for selected color
  // Priority: Use live S&S API data (ssAllVariants) over database variants
  const sizeInventory = useMemo(() => {
    // Priority 1: Use live S&S API variants
    if (ssAllVariants.length > 0 && selectedColor) {
      const relevantVariants = ssAllVariants.filter(v => v.colorName === selectedColor);
      return relevantVariants.reduce((acc, v) => {
        acc[v.sizeName] = {
          inventory: v.qty || 0,
          isAvailable: v.inStock ?? (v.qty > 0),
        };
        return acc;
      }, {} as Record<string, { inventory: number; isAvailable: boolean }>);
    }
    
    // Priority 2: Use database variants
    return variants
      .filter(v => v.colorName === selectedColor)
      .reduce((acc, v) => {
        acc[v.sizeName] = {
          inventory: v.inventory || 0,
          isAvailable: v.isAvailable ?? true,
        };
        return acc;
      }, {} as Record<string, { inventory: number; isAvailable: boolean }>);
  }, [ssAllVariants, variants, selectedColor]);

  // Size ordering for different categories
  const sizeOrder: Record<string, number> = {
    // Adult sizes
    'XS': 1, 'S': 2, 'M': 3, 'L': 4, 'XL': 5, '2XL': 6, '3XL': 7, '4XL': 8, '5XL': 9, '6XL': 10,
    // Youth sizes
    'YXS': 11, 'YS': 12, 'YM': 13, 'YL': 14, 'YXL': 15,
    // Infant/Toddler sizes
    'NB': 20, '3M': 21, '6M': 22, '12M': 23, '18M': 24, '24M': 25,
    '2T': 26, '2/3T': 27, '3T': 28, '4T': 29, '5T': 30, '5/6T': 31, '6T': 32,
    // One size
    'OSFA': 50, 'OS': 51, 'One Size': 52, 'Adjustable': 53,
  };

  const availableSizes = useMemo(() => {
    // Priority 1: Use S&S API allVariants (complete size data from live API)
    if (ssAllVariants.length > 0) {
      const relevantSSVariants = selectedColor 
        ? ssAllVariants.filter(v => v.colorName === selectedColor)
        : ssAllVariants;
      
      if (relevantSSVariants.length > 0) {
        const uniqueSizes = Array.from(new Set(relevantSSVariants.map(v => v.sizeName)));
        return uniqueSizes.sort((a, b) => {
          const orderA = sizeOrder[a] ?? 100;
          const orderB = sizeOrder[b] ?? 100;
          return orderA - orderB;
        });
      }
    }
    
    const relevantVariants = selectedColor
      ? variants.filter(v => v.colorName === selectedColor)
      : variants;
    
    if (relevantVariants.length > 0) {
      const uniqueSizes = Array.from(new Set(relevantVariants.map(v => v.sizeName)));
      return uniqueSizes.sort((a, b) => {
        const orderA = sizeOrder[a] ?? 100;
        const orderB = sizeOrder[b] ?? 100;
        return orderA - orderB;
      });
    }
    
    return [];
  }, [ssAllVariants, variants, selectedColor]);

  // Determine size category for display labels
  const sizeCategory = useMemo(() => {
    if (availableSizes.length === 0) return 'adult';
    if (availableSizes.length === 1 && 
        ['OSFA', 'OS', 'One Size', 'Adjustable'].includes(availableSizes[0])) {
      return 'onesize';
    }
    if (availableSizes.some(s => ['YXS', 'YS', 'YM', 'YL', 'YXL'].includes(s))) {
      return 'youth';
    }
    if (availableSizes.some(s => ['NB', '3M', '6M', '12M', '18M', '24M', '2T', '2/3T', '3T', '4T', '5T', '5/6T', '6T'].includes(s))) {
      return 'infant';
    }
    return 'adult';
  }, [availableSizes]);

  // Reset quantities when available sizes change
  useEffect(() => {
    if (availableSizes.length > 0) {
      const newQuantities: Record<string, number> = {};
      availableSizes.forEach(size => {
        newQuantities[size] = quantities[size] || 0;
      });
      // Only update if sizes actually changed (compare sorted copies to avoid mutating)
      const currentSizes = Object.keys(quantities).slice().sort().join(',');
      const newSizes = [...availableSizes].sort().join(',');
      if (currentSizes !== newSizes) {
        setQuantities(newQuantities);
      }
    }
  }, [availableSizes]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const vectorExtensions = ['.ai', '.eps', '.pdf'];
    
    for (const file of Array.from(files)) {
      const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      const isVector = vectorExtensions.includes(ext);
      const isImage = file.type.startsWith('image/') || ext === '.svg';
      
      const designId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      if (isVector) {
        const placeholderDesign: DesignUpload = {
          id: designId,
          fileName: file.name,
          previewUrl: null,
          notes: '',
          location: '',
          artworkPreset: 'full-front',
          artworkWidth: 10,
          artworkHeight: 12,
          colorCount: 1,
          stitchCount: 7000,
        };
        setDesigns(prev => [...prev, placeholderDesign]);
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
          const response = await fetch('/api/convert-vector', {
            method: 'POST',
            body: formData,
          });
          
          if (response.ok) {
            const data = await response.json();
            if (data.success && data.previewUrl) {
              setDesigns(prev => prev.map(d => 
                d.id === designId ? { ...d, previewUrl: data.previewUrl } : d
              ));
            }
          }
        } catch (err) {
          console.error('Vector conversion failed:', err);
        }
      } else if (isImage) {
        const previewUrl = URL.createObjectURL(file);
        setDesigns(prev => [...prev, {
          id: designId,
          fileName: file.name,
          previewUrl,
          notes: '',
          location: '',
          artworkPreset: 'full-front',
          artworkWidth: 10,
          artworkHeight: 12,
          colorCount: 1,
          stitchCount: 7000,
        }]);
      } else {
        setDesigns(prev => [...prev, {
          id: designId,
          fileName: file.name,
          previewUrl: null,
          notes: '',
          location: '',
          artworkPreset: 'full-front',
          artworkWidth: 10,
          artworkHeight: 12,
          colorCount: 1,
          stitchCount: 7000,
        }]);
      }
    }
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeDesign = (id: string) => {
    setDesigns(prev => {
      const design = prev.find(d => d.id === id);
      if (design?.previewUrl && design.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(design.previewUrl);
      }
      return prev.filter(d => d.id !== id);
    });
  };

  const updateDesignNotes = (id: string, notes: string) => {
    setDesigns(prev => prev.map(d => d.id === id ? { ...d, notes } : d));
  };

  const updateDesignSettings = (id: string, updates: Partial<DesignUpload>) => {
    setDesigns(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
    
    if (updates.artworkWidth !== undefined || updates.artworkHeight !== undefined) {
      const locationId = Object.entries(designAssignments).find(([, dId]) => dId === id)?.[0];
      if (locationId) {
        setLocationSettings(prev => ({
          ...prev,
          [locationId]: {
            ...prev[locationId],
            ...(updates.artworkWidth !== undefined ? { artworkWidth: updates.artworkWidth } : {}),
            ...(updates.artworkHeight !== undefined ? { artworkHeight: updates.artworkHeight } : {}),
            artworkPreset: 'custom',
          },
        }));
      }
    }
  };

  const updateDesignPreset = (id: string, presetId: string) => {
    const preset = ARTWORK_SIZE_PRESETS.find(p => p.id === presetId);
    if (preset) {
      if (preset.id === 'custom') {
        setDesigns(prev => prev.map(d => d.id === id ? { 
          ...d, 
          artworkPreset: presetId,
        } : d));
      } else {
        setDesigns(prev => prev.map(d => d.id === id ? { 
          ...d, 
          artworkPreset: presetId,
          artworkWidth: preset.width,
          artworkHeight: preset.height,
        } : d));
      }
    }
  };

  const totalQuantity = Object.values(quantities).reduce((a, b) => a + b, 0);
  // garmentCost includes 30% profit margin
  const garmentCost = effectiveBasePrice * 1.30;

  // Auto-select cheapest print method based on actual cost comparison
  // Only auto-select between screen and dtf - don't override if user explicitly chose embroidery
  useEffect(() => {
    if (totalQuantity > 0 && garmentCost > 0 && selectedLocations.length > 0 && printMethod !== 'embroidery') {
      const dims = getArtworkDimensionsForPricing();
      const effectiveColorCount = getMaxColorCount();
      const result = chooseBestPrintMethod({
        garmentCostPerPiece: garmentCost,
        quantity: totalQuantity,
        colorCount: effectiveColorCount,
        artworkWidth: dims.width,
        artworkHeight: dims.height,
        printLocations: selectedLocations.length,
        rushOrder,
      });
      if (result.method !== printMethod) {
        setPrintMethod(result.method);
      }
    }
  }, [totalQuantity, colorCount, garmentCost, selectedLocations, locationSettings, rushOrder, designs]);

  const isOrderComplete = step === 7 && selectedProduct && selectedLocations.length > 0 && totalQuantity >= 12;

  // Track previous step to detect transitions
  const prevStepRef = useRef<number>(step);
  const hasAutoAssignedRef = useRef<boolean>(false);
  
  // Auto-setup locations and assignments when entering preview step (only on transition into step 5)
  useEffect(() => {
    const previousStep = prevStepRef.current;
    prevStepRef.current = step;
    
    // Only run auto-setup when transitioning INTO step 6 (preview) (not when already on step 6)
    if (step === 6 && previousStep !== 6 && designs.length > 0 && !hasAutoAssignedRef.current) {
      hasAutoAssignedRef.current = true;
      
      // Collect all unique locations from designs (default to front-center if no location specified)
      const designLocations = Array.from(new Set(
        designs.map(d => d.location || 'front-center')
      ));
      
      // Add any missing locations to selectedLocations
      setSelectedLocations(prev => {
        const newLocations = designLocations.filter(loc => !prev.includes(loc));
        return newLocations.length > 0 ? [...prev, ...newLocations] : prev;
      });
      
      // Add location settings for new locations
      setLocationSettings(prev => {
        const newSettings = { ...prev };
        designLocations.forEach(loc => {
          if (!newSettings[loc]) {
            newSettings[loc] = getDefaultLocationSetting(loc);
          }
        });
        return newSettings;
      });
      
      // Auto-assign each design to its designated location (or front-center as default)
      setDesignAssignments(prev => {
        const newAssignments = { ...prev };
        designs.forEach(design => {
          const targetLocation = design.location || 'front-center';
          if (!newAssignments[targetLocation]) {
            newAssignments[targetLocation] = design.id;
          }
        });
        return newAssignments;
      });
    }
    
    // Reset auto-assign flag when leaving step 6 (preview)
    if (step !== 6 && previousStep === 6) {
      hasAutoAssignedRef.current = false;
    }
  }, [step, designs.length]);

  useEffect(() => {
    if (onQuoteUpdate) {
      const dims = getArtworkDimensionsForPricing();
      const effectiveColorCount = getMaxColorCount();
      const effectiveStitchCount = getMaxStitchCount();
      const quoteData = {
        garment: selectedProduct ? `${selectedProduct.brandName} ${selectedProduct.styleName}${selectedColor ? ` - ${selectedColor}` : ''}` : '',
        garmentId: selectedProduct?.id?.toString() || '',
        selectedColor: selectedColor || '',
        garmentCost,
        quantity: totalQuantity,
        locations: selectedLocations.map(loc => {
          const settings = locationSettings[loc] || getDefaultLocationSetting(loc);
          // Use design color count if designs exist, otherwise location settings
          const designMaxColors = designs.length > 0 ? Math.max(...designs.map(d => d.colorCount), 1) : settings.colorCount;
          return { 
            location: printLocations.find(p => p.id === loc)?.label || loc, 
            colors: designMaxColors,
            artworkWidth: dims.width,
            artworkHeight: dims.height,
          };
        }),
        colors: effectiveColorCount,
        stitchCount: effectiveStitchCount,
        rushOrder,
        printMethod,
        artworkWidth: dims.width,
        artworkHeight: dims.height,
        isComplete: !!selectedProduct && selectedLocations.length > 0 && totalQuantity >= 12,
        shippingMethod,
        sizeQuantities: quantities,
      };
      const quoteKey = JSON.stringify(quoteData);
      if (quoteKey !== prevQuoteRef.current) {
        prevQuoteRef.current = quoteKey;
        onQuoteUpdate(quoteData);
      }
    }
  }, [selectedProduct, selectedColor, garmentCost, totalQuantity, selectedLocations, locationSettings, colorCount, rushOrder, printMethod, shippingMethod, onQuoteUpdate, step, designs, quantities]);

  const toggleLocation = (id: string) => {
    setSelectedLocations(prev => {
      if (prev.includes(id)) {
        // Remove location and its settings
        setLocationSettings(current => {
          const updated = { ...current };
          delete updated[id];
          return updated;
        });
        return prev.filter(l => l !== id);
      } else {
        // Add location with default settings
        setLocationSettings(current => ({
          ...current,
          [id]: getDefaultLocationSetting(id),
        }));
        return [...prev, id];
      }
    });
  };

  const updateLocationSetting = (locationId: string, updates: Partial<LocationSetting>) => {
    setLocationSettings(prev => ({
      ...prev,
      [locationId]: { ...prev[locationId], ...updates },
    }));
    
    // If resizing (width/height changed), also update the assigned design's dimensions
    if (updates.artworkWidth !== undefined || updates.artworkHeight !== undefined) {
      const assignedDesignId = designAssignments[locationId];
      if (assignedDesignId) {
        setDesigns(prev => prev.map(d => {
          if (d.id === assignedDesignId) {
            return {
              ...d,
              artworkWidth: updates.artworkWidth ?? d.artworkWidth,
              artworkHeight: updates.artworkHeight ?? d.artworkHeight,
              artworkPreset: 'custom', // Switch to custom since user resized manually
            };
          }
          return d;
        }));
      }
    }
  };

  const updateLocationPreset = (locationId: string, presetId: string) => {
    const preset = ARTWORK_SIZE_PRESETS.find(p => p.id === presetId);
    if (preset && preset.id !== 'custom') {
      updateLocationSetting(locationId, {
        artworkPreset: presetId,
        artworkWidth: preset.width,
        artworkHeight: preset.height,
      });
    } else {
      updateLocationSetting(locationId, { artworkPreset: presetId });
    }
  };

  // Calculate max artwork dimensions for pricing - use design settings when available
  const getArtworkDimensionsForPricing = () => {
    // Use design settings if designs are uploaded
    if (designs.length > 0) {
      let maxWidth = 0;
      let maxHeight = 0;
      for (const design of designs) {
        if (design.artworkWidth > maxWidth) maxWidth = design.artworkWidth;
        if (design.artworkHeight > maxHeight) maxHeight = design.artworkHeight;
      }
      return { width: maxWidth || 10, height: maxHeight || 12 };
    }
    // Fallback to location settings
    if (selectedLocations.length === 0) return { width: 10, height: 12 };
    let maxWidth = 0;
    let maxHeight = 0;
    for (const locId of selectedLocations) {
      const settings = locationSettings[locId] || getDefaultLocationSetting(locId);
      if (settings.artworkWidth > maxWidth) maxWidth = settings.artworkWidth;
      if (settings.artworkHeight > maxHeight) maxHeight = settings.artworkHeight;
    }
    return { width: maxWidth || 10, height: maxHeight || 12 };
  };
  
  // Get max color count from designs
  const getMaxColorCount = () => {
    if (designs.length > 0) {
      return Math.max(...designs.map(d => d.colorCount), 1);
    }
    // Fallback to the colorCount state
    return colorCount;
  };

  // Get max stitch count from designs (for embroidery)
  const getMaxStitchCount = () => {
    if (designs.length > 0) {
      return Math.max(...designs.map(d => d.stitchCount || 7000), 7000);
    }
    return 7000;
  };

  const canProceed = () => {
    switch (step) {
      case 1: return customerName.trim() !== "" && customerEmail.trim() !== "" && customerEmail.includes("@");
      case 2: return !!selectedCategory;
      case 3: 
        if (!selectedProduct) return false;
        if (availableColors.length > 0 && !selectedColor) return false;
        return true;
      case 4: return true; // Design upload - always can proceed
      case 5: return totalQuantity >= 12; // Quantity
      case 6: return selectedLocations.length > 0; // Preview - need at least one location selected
      default: return true;
    }
  };

  // Get the product image for the selected color (used in step 5 and 6)
  const selectedVariantImage = variants.find(v => v.colorName === selectedColor)?.imageUrl;
  const productImageForMockup = selectedVariantImage || selectedProduct?.imageUrl || null;
  
  // Convert variants to color variants for mockup with view-specific images
  // If we have local variants, use those; otherwise build from S&S API directly (production fallback)
  const colorVariantsForMockup = useMemo(() => {
    if (colorOptions.length > 0) {
      // Use local variants combined with S&S data
      return colorOptions.map(colorOption => {
        const variant = variants.find(v => v.colorName === colorOption.colorName);
        // Find the S&S product data - try colorCode first, fall back to colorName
        let ssProduct = colorOption.colorCode 
          ? ssProducts?.find(p => p.colorCode === colorOption.colorCode)
          : undefined;
        // Fallback to colorName matching if colorCode match fails
        if (!ssProduct) {
          ssProduct = ssProducts?.find(p => 
            p.colorName.toLowerCase() === colorOption.colorName.toLowerCase()
          );
        }
        // Handle empty strings from S&S API as undefined
        const backImg = ssProduct?.colorBackImage && ssProduct.colorBackImage.trim() !== '' ? ssProduct.colorBackImage : undefined;
        const sideImg = ssProduct?.colorSideImage && ssProduct.colorSideImage.trim() !== '' ? ssProduct.colorSideImage : undefined;
        const directSideImg = ssProduct?.colorDirectSideImage && ssProduct.colorDirectSideImage.trim() !== '' ? ssProduct.colorDirectSideImage : undefined;
        const frontImg = ssProduct?.colorFrontImage && ssProduct.colorFrontImage.trim() !== '' ? ssProduct.colorFrontImage : undefined;
        
        return {
          colorName: colorOption.colorName,
          colorHex: variant?.colorHexCode || undefined,
          imageUrl: variant?.imageUrl || frontImg || undefined,
          frontImage: frontImg || variant?.imageUrl || undefined,
          backImage: backImg,
          sideImage: sideImg || directSideImg,
          directSideImage: directSideImg,
        };
      });
    } else if (ssProducts && ssProducts.length > 0) {
      // No local variants - build color variants directly from S&S API (production fallback)
      // Group by color name to deduplicate
      const colorMap = new Map<string, SSProductData>();
      for (const ssProd of ssProducts) {
        if (!colorMap.has(ssProd.colorName)) {
          colorMap.set(ssProd.colorName, ssProd);
        }
      }
      return Array.from(colorMap.values()).map(ssProd => {
        const backImg = ssProd.colorBackImage && ssProd.colorBackImage.trim() !== '' ? ssProd.colorBackImage : undefined;
        const sideImg = ssProd.colorSideImage && ssProd.colorSideImage.trim() !== '' ? ssProd.colorSideImage : undefined;
        const directSideImg = ssProd.colorDirectSideImage && ssProd.colorDirectSideImage.trim() !== '' ? ssProd.colorDirectSideImage : undefined;
        const frontImg = ssProd.colorFrontImage && ssProd.colorFrontImage.trim() !== '' ? ssProd.colorFrontImage : undefined;
        return {
          colorName: ssProd.colorName,
          colorHex: undefined,
          imageUrl: frontImg,
          frontImage: frontImg,
          backImage: backImg,
          sideImage: sideImg || directSideImg,
          directSideImage: directSideImg,
        };
      });
    } else {
      return [];
    }
  }, [colorOptions, variants, ssProducts]);

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Your Contact Information</Label>
              <p className="text-sm text-muted-foreground mb-4">We'll use this to send your quote and order updates</p>
              <div className="space-y-4 max-w-md">
                <div className="space-y-2">
                  <Label htmlFor="customerName">Your Name *</Label>
                  <Input
                    id="customerName"
                    placeholder="Enter your full name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    data-testid="input-customer-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerEmail">Email Address *</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    placeholder="you@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    data-testid="input-customer-email"
                  />
                  {customerEmail && !customerEmail.includes("@") && (
                    <p className="text-sm text-destructive">Please enter a valid email address</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Select Category</Label>
              <p className="text-sm text-muted-foreground mb-4">Choose the type of apparel you're looking for</p>
              {isLoadingCategories ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[1,2,3,4,5,6].map(i => (
                    <Skeleton key={i} className="h-24 rounded-lg" />
                  ))}
                </div>
              ) : categories.length === 0 ? (
                <div className="text-center py-8 border rounded-lg">
                  <p className="text-muted-foreground">No categories available yet.</p>
                  <p className="text-sm text-muted-foreground mt-1">Please check back soon or contact us for a quote.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {categories.filter(c => c.isActive).map((category) => (
                    <div
                      key={category.id}
                      className={`flex flex-col items-center justify-center p-4 rounded-lg border cursor-pointer transition-colors min-h-24 ${
                        selectedCategory === category.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                      }`}
                      onClick={() => {
                        setSelectedCategory(category.id);
                        setSelectedProduct(null);
                        setSelectedColor("");
                        scrollToNavButtons();
                      }}
                      data-testid={`category-${category.slug}`}
                    >
                      <img src={getCategoryCustomImage(category.slug)} alt={category.name} className="h-6 w-6 mb-2 object-contain dark:invert" />
                      <span className="text-sm font-medium text-center">{category.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
              <Button variant="ghost" size="sm" onClick={() => setStep(2)} data-testid="button-back-category">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Categories
              </Button>
              <Badge variant="outline">{categories.find(c => c.id === selectedCategory)?.name}</Badge>
            </div>
            <div>
              <Label className="text-base font-medium">Select Garment</Label>
              <p className="text-sm text-muted-foreground mb-3">Choose from our catalog of premium blanks</p>
              
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by brand, style, or keyword..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="pl-9"
                  data-testid="input-product-search"
                />
                {productSearch && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => setProductSearch("")}
                    data-testid="button-clear-search"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              
              {isLoadingProducts ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1,2,3,4,5,6,7,8].map(i => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="aspect-square rounded-lg" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-8 border rounded-lg">
                  <p className="text-muted-foreground">
                    {productSearch ? "No products match your search." : "No products available in this category yet."}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {productSearch ? "Try a different search term." : "Products are being added. Check back soon!"}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[500px] overflow-y-auto pr-2">
                  {products.map((product) => (
                    <div
                      key={product.id}
                      className={`flex flex-col rounded-lg border cursor-pointer transition-colors overflow-hidden ${
                        selectedProduct?.id === product.id ? 'border-primary ring-2 ring-primary' : 'hover:border-primary/50 hover:shadow-sm'
                      }`}
                      onClick={() => {
                        setSelectedProduct(product);
                        setSelectedColor("");
                        // Reset ref so scroll triggers when colors load
                        prevColorOptionsLength.current = 0;
                      }}
                      data-testid={`product-${product.id}`}
                    >
                      <div className="aspect-square bg-white overflow-hidden">
                        {product.imageUrl ? (
                          <img 
                            src={product.imageUrl.startsWith('http') ? product.imageUrl : `https://www.ssactivewear.com/${product.imageUrl}`} 
                            alt={product.brandName || ""} 
                            className="h-full w-full object-contain p-2" 
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-muted">
                            <Shirt className="h-12 w-12 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="p-3 flex flex-col gap-1">
                        <div className="text-xs text-muted-foreground">{product.brandName}</div>
                        <div className="text-sm font-medium line-clamp-2">{product.styleName || ''}</div>
                        {product.styleNumber && <div className="text-xs text-muted-foreground">Item #{product.styleNumber}</div>}
                        <div className="mt-1">
                          {parseFloat(product.basePrice || "0") > 0 ? (
                            <div className="text-sm font-semibold text-primary">
                              ${(parseFloat(product.basePrice || "0") * 1.30).toFixed(2)}
                              <span className="text-xs text-muted-foreground font-normal">/ea</span>
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground">Select for price</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedProduct && colorOptions.length > 0 && (
              <div ref={colorSectionRef} className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Select Color</Label>
                  <p className="text-sm text-muted-foreground mb-3">
                    Choose from {colorOptions.length} available colors
                    {selectedColor && <span className="ml-1 font-medium">- {selectedColor}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {colorOptions.map((color) => {
                      const isOutOfStock = !color.hasAvailableSizes;
                      // Direct lookup from S&S API data - bypasses all intermediate processing
                      const directSwatchImage = ssImageByColor.get(color.colorName) || color.colorSwatchImage;
                      return (
                        <button
                          key={color.colorName}
                          type="button"
                          title={isOutOfStock ? `${color.colorName} (Out of Stock)` : color.colorName}
                          disabled={isOutOfStock}
                          className={`relative w-10 h-10 rounded-md overflow-hidden border-2 transition-all ${
                            selectedColor === color.colorName 
                              ? 'border-primary ring-2 ring-primary ring-offset-2' 
                              : isOutOfStock
                                ? 'border-border opacity-40 cursor-not-allowed'
                                : 'border-border hover:border-primary/50'
                          }`}
                          onClick={() => {
                            if (!isOutOfStock) {
                              setSelectedColor(color.colorName);
                              scrollToProductDetails();
                            }
                          }}
                          data-testid={`color-swatch-${color.colorName.replace(/\s+/g, '-').toLowerCase()}`}
                        >
                          {directSwatchImage ? (
                            <img 
                              src={directSwatchImage} 
                              alt={color.colorName}
                              className="w-full h-full object-cover"
                            />
                          ) : color.colorHexCode ? (
                            <div 
                              className="w-full h-full" 
                              style={{ backgroundColor: color.colorHexCode }}
                            />
                          ) : (
                            <div className="w-full h-full bg-muted flex items-center justify-center">
                              <Palette className="h-4 w-4 text-muted-foreground" />
                            </div>
                          )}
                          {selectedColor === color.colorName && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                              <Check className="h-4 w-4 text-white drop-shadow-md" />
                            </div>
                          )}
                          {isOutOfStock && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="w-full h-0.5 bg-red-500 rotate-45 absolute" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                
                {selectedColor && (
                  <div ref={productDetailsSectionRef} className="flex flex-col gap-4 p-4 bg-muted/30 rounded-lg">
                    <div className="flex items-start gap-4">
                      {selectedColorOption?.imageUrl ? (
                        <div className="w-32 h-32 rounded-lg overflow-hidden bg-white flex-shrink-0">
                          <img 
                            src={selectedColorOption.imageUrl}
                            alt={`${selectedProduct.brandName} ${selectedProduct.styleName} in ${selectedColor}`}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-32 h-32 rounded-lg overflow-hidden bg-muted flex-shrink-0 flex items-center justify-center">
                          <Shirt className="h-12 w-12 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="font-medium">{selectedProduct.brandName} {selectedProduct.styleName}</div>
                        <div className="text-sm text-muted-foreground mb-2">Color: {selectedColor}</div>
                        <div className="text-lg font-semibold text-primary">
                          ${garmentCost.toFixed(2)}
                          <span className="text-sm text-muted-foreground font-normal ml-1">per unit</span>
                        </div>
                        {selectedProduct.styleNumber && (
                          <div className="text-xs text-muted-foreground mt-1">Item #{selectedProduct.styleNumber}</div>
                        )}
                      </div>
                    </div>
                    <div className="border-t pt-3">
                      <div className="text-xs font-medium text-muted-foreground uppercase mb-2">Product Details</div>
                      {(productDetail?.product?.description || selectedProduct.description) ? (
                        <ul className="text-sm text-muted-foreground list-disc pl-4 space-y-1">
                          {(productDetail?.product?.description || selectedProduct.description || '')
                            .split('\n')
                            .map(line => line.trim())
                            .filter(line => line.length > 0)
                            .map((line, index) => (
                              <li key={index}>{line}</li>
                            ))
                          }
                        </ul>
                      ) : (
                        <div className="text-sm text-muted-foreground">
                          <p>{selectedProduct.brandName} {selectedProduct.styleName} in {selectedColor}.</p>
                          <p className="mt-2">Available in {availableSizes.length > 0 ? availableSizes.join(', ') : 'various sizes'}. Ready for custom printing or embroidery.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            {/* Decoration Method Selection */}
            <div>
              <Label className="text-base font-medium">Decoration Method</Label>
              <p className="text-sm text-muted-foreground mb-3">Choose how you'd like your design applied</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className={`p-4 rounded-lg border-2 transition-all text-left ${
                    printMethod !== 'embroidery' 
                      ? 'border-primary bg-primary/5' 
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setPrintMethod('screen')}
                  data-testid="button-method-print"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Printer className="h-5 w-5 text-primary" />
                    <span className="font-medium">Print</span>
                  </div>
                  <p className="text-xs text-muted-foreground">High-quality printed designs. Great for logos, graphics, and photos.</p>
                </button>
                <button
                  type="button"
                  className={`p-4 rounded-lg border-2 transition-all text-left ${
                    printMethod === 'embroidery' 
                      ? 'border-primary bg-primary/5' 
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setPrintMethod('embroidery')}
                  data-testid="button-method-embroidery"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Shirt className="h-5 w-5 text-primary" />
                    <span className="font-medium">Embroidery</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Premium stitched designs. Professional look for logos.</p>
                </button>
              </div>
            </div>

            <Separator />

            <div>
              <Label className="text-base font-medium">Upload Your Designs</Label>
              <p className="text-sm text-muted-foreground mb-4">Upload your logo or artwork files (PNG, JPG, AI, EPS, PDF)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.ai,.eps,.pdf,image/png,image/jpeg,application/pdf"
                onChange={handleFileChange}
                multiple
                className="hidden"
                data-testid="input-file-upload"
              />
              <div
                className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30"
                onClick={() => fileInputRef.current?.click()}
                data-testid="dropzone-design"
              >
                <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium">Click to upload designs</p>
                <p className="text-sm text-muted-foreground">PNG, JPG, AI, EPS, or PDF up to 10MB each</p>
              </div>
            </div>

            {designs.length > 0 && (
              <div className="space-y-4">
                <Label className="text-base font-medium">Uploaded Designs ({designs.length})</Label>
                {designs.map((design, index) => (
                  <div key={design.id} className="border rounded-lg p-4 space-y-4" data-testid={`design-item-${index}`}>
                    <div className="flex items-start gap-4">
                      <div className="h-24 w-24 bg-muted rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden relative">
                        {design.previewUrl ? (
                          <img 
                            src={design.previewUrl} 
                            alt={design.fileName}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-1">
                            <div className={`${getFileTypeInfo(design.fileName).color} text-white text-xs font-bold px-2 py-1 rounded`}>
                              {getFileTypeInfo(design.fileName).extension}
                            </div>
                            <FileText className="h-8 w-8 text-muted-foreground" />
                            <span className="text-[10px] text-muted-foreground text-center px-1">
                              {getFileTypeInfo(design.fileName).label}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <p className="font-medium text-sm truncate">{design.fileName}</p>
                            {!design.previewUrl && (
                              <Badge variant="outline" className="text-[10px] shrink-0">Vector</Badge>
                            )}
                          </div>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => removeDesign(design.id)}
                            data-testid={`button-remove-design-${index}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3 mt-3">
                          <div>
                            <Label className="text-xs text-muted-foreground">Placement</Label>
                            <Select 
                              value={design.artworkPreset} 
                              onValueChange={(v) => updateDesignPreset(design.id, v)}
                            >
                              <SelectTrigger className="w-full mt-1" data-testid={`select-size-design-${index}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ARTWORK_SIZE_PRESETS.map((preset) => (
                                  <SelectItem key={preset.id} value={preset.id}>{preset.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {printMethod === 'embroidery' ? (
                            <div>
                              <Label className="text-xs text-muted-foreground">Stitch Count</Label>
                              <Select 
                                value={design.stitchCount.toString()} 
                                onValueChange={(v) => updateDesignSettings(design.id, { stitchCount: parseInt(v) })}
                              >
                                <SelectTrigger className="w-full mt-1" data-testid={`select-stitch-design-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="5000">Up to 5,000 (Small logo)</SelectItem>
                                  <SelectItem value="7000">Up to 7,000 (Standard)</SelectItem>
                                  <SelectItem value="10000">Up to 10,000 (Medium)</SelectItem>
                                  <SelectItem value="15000">Up to 15,000 (Large)</SelectItem>
                                  <SelectItem value="20000">Up to 20,000 (Extra Large)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          ) : (
                            <div>
                              <Label className="text-xs text-muted-foreground">Colors in Design</Label>
                              <Select 
                                value={design.colorCount.toString()} 
                                onValueChange={(v) => updateDesignSettings(design.id, { colorCount: parseInt(v) })}
                              >
                                <SelectTrigger className="w-full mt-1" data-testid={`select-colors-design-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {[1, 2, 3, 4, 5, 6].map((n) => (
                                    <SelectItem key={n} value={n.toString()}>
                                      {n} {n === 1 ? 'color' : 'colors'}
                                    </SelectItem>
                                  ))}
                                  <SelectItem value="99">Full Color</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                        
                        <div className="mt-2">
                          <Label className="text-xs font-medium text-foreground">Print Size (inches)</Label>
                          <div className="grid grid-cols-2 gap-3 mt-1">
                            <div>
                              <Label className="text-xs text-muted-foreground">Width</Label>
                              <Input
                                type="number"
                                min={1}
                                max={14}
                                step={0.5}
                                value={design.artworkWidth}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (!isNaN(val)) updateDesignSettings(design.id, { artworkWidth: val, artworkPreset: 'custom' });
                                }}
                                onBlur={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (isNaN(val) || val < 1) updateDesignSettings(design.id, { artworkWidth: 1 });
                                  if (val > 14) updateDesignSettings(design.id, { artworkWidth: 14 });
                                }}
                                className="mt-1"
                                data-testid={`input-width-design-${index}`}
                              />
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Height</Label>
                              <Input
                                type="number"
                                min={1}
                                max={19}
                                step={0.5}
                                value={design.artworkHeight}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (!isNaN(val)) updateDesignSettings(design.id, { artworkHeight: val, artworkPreset: 'custom' });
                                }}
                                onBlur={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (isNaN(val) || val < 1) updateDesignSettings(design.id, { artworkHeight: 1 });
                                  if (val > 19) updateDesignSettings(design.id, { artworkHeight: 19 });
                                }}
                                className="mt-1"
                                data-testid={`input-height-design-${index}`}
                              />
                            </div>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-1">Set the print dimensions for your design. Max: 14" × 19"</p>
                        </div>
                      </div>
                    </div>
                    
                    <Textarea
                      placeholder="Add notes about placement or special instructions..."
                      value={design.notes}
                      onChange={(e) => updateDesignNotes(design.id, e.target.value)}
                      className="text-sm"
                      rows={2}
                      data-testid={`input-design-notes-${index}`}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-sm font-medium mb-2">Need help with your design?</p>
              <p className="text-sm text-muted-foreground mb-3">Our design team can help you create or refine your artwork at no extra cost.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.location.href = 'mailto:support@neighborhoodclt.com?subject=Design Help Request'}
                data-testid="button-contact-design-help"
              >
                <Mail className="h-4 w-4 mr-2" />
                Contact Us
              </Button>
            </div>
          </div>
        );

      case 5:
        // Use available sizes from S&S API, or fallback to default adult sizes
        const sizesToShow = availableSizes.length > 0 
          ? availableSizes 
          : ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
        
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">
                {sizeCategory === 'onesize' ? 'Quantity' : 'Quantity by Size'}
              </Label>
              <p className="text-sm text-muted-foreground mb-4">
                {sizeCategory === 'youth' && 'Youth sizes available for this product'}
                {sizeCategory === 'infant' && 'Infant/Toddler sizes available for this product'}
                {sizeCategory === 'onesize' && 'This product comes in one size'}
                {sizeCategory === 'adult' && 'Enter the quantity for each size'}
              </p>
              <div className={`grid gap-3 ${sizeCategory === 'onesize' ? 'grid-cols-1 max-w-[200px]' : 'grid-cols-3 sm:grid-cols-6'}`}>
                {sizesToShow.map((size) => {
                  const qty = quantities[size] || 0;
                  const sizeStock = sizeInventory[size];
                  const hasVariantData = Object.keys(sizeInventory).length > 0;
                  const isOutOfStock = hasVariantData && (!sizeStock || !sizeStock.isAvailable || sizeStock.inventory === 0);
                  const stockLevel = sizeStock?.inventory || 0;
                  const isLowStock = stockLevel > 0 && stockLevel < 50;
                  
                  return (
                    <div key={size} className="space-y-1">
                      <Label className={`text-xs text-center block ${isOutOfStock ? 'text-red-500' : ''}`}>
                        {sizeCategory === 'onesize' ? 'One Size' : size}
                        {isOutOfStock && <span className="block text-[10px]">Out of Stock</span>}
                        {isLowStock && !isOutOfStock && <span className="block text-[10px] text-amber-500">Low Stock</span>}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={qty}
                        disabled={isOutOfStock}
                        onChange={(e) => {
                          setQuantities(prev => ({ ...prev, [size]: parseInt(e.target.value) || 0 }));
                        }}
                        onFocus={(e) => e.target.select()}
                        className={`text-center ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
                        data-testid={`input-qty-${size}`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 p-3 bg-muted/50 rounded-lg flex items-center justify-between">
                <span className="text-sm">Total Units:</span>
                <Badge variant="secondary" data-testid="badge-total-qty">{totalQuantity}</Badge>
              </div>
            </div>

            {totalQuantity > 0 && totalQuantity < 12 && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-sm text-amber-700 dark:text-amber-400">
                Minimum order quantity is 12 units. Please add more items to proceed.
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <TrendingDown className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Volume Discounts</span>
              </div>
              <div className="space-y-2">
                {quantityBreaks.map((tier) => {
                  const isActive = totalQuantity >= tier.min && totalQuantity <= tier.max;
                  return (
                    <div
                      key={tier.label}
                      className={`flex items-center justify-between text-sm py-1 px-2 rounded ${
                        isActive ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground'
                      }`}
                      data-testid={`tier-${tier.min}`}
                    >
                      <span>{tier.label}</span>
                      <span>{tier.discount > 0 ? `${tier.discount}% off` : 'Base price'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div 
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                rushOrder ? 'border-amber-500 bg-amber-500/5' : 'hover:bg-muted/50'
              }`}
              onClick={() => {
                setRushOrder(prev => !prev);
              }}
              data-testid="toggle-rush-order"
            >
              <Checkbox checked={rushOrder} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="font-medium">Rush Order</span>
                  <Badge variant="secondary" className="text-xs">+25%</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Need it fast? Rush orders are prioritized and completed within 5-7 business days instead of the standard 10-14 days.
                </p>
              </div>
            </div>
          </div>
        );

      case 6:
        return (
          <div className="space-y-6">
            {/* Design Summary - shows uploaded designs with their locations */}
            {designs.length > 0 && (
              <div className="bg-muted/30 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    Your Designs ({designs.length})
                  </h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStep(4)}
                    data-testid="button-add-more-designs"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add More
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {designs.map((design, index) => {
                    const locationLabel = printLocations.find(p => p.id === design.location)?.label || design.location;
                    return (
                      <div 
                        key={design.id} 
                        className="flex items-center gap-3 p-3 bg-background rounded-lg border"
                        data-testid={`design-summary-${index}`}
                      >
                        {design.previewUrl ? (
                          <img 
                            src={design.previewUrl} 
                            alt={design.fileName} 
                            className="w-12 h-12 object-contain bg-muted rounded"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-muted rounded flex flex-col items-center justify-center">
                            <div className={`${getFileTypeInfo(design.fileName).color} text-white text-[8px] font-bold px-1.5 py-0.5 rounded mb-0.5`}>
                              {getFileTypeInfo(design.fileName).extension}
                            </div>
                            <FileText className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{design.fileName}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className="text-xs">
                              {locationLabel}
                            </Badge>
                            {!design.previewUrl && (
                              <Badge variant="secondary" className="text-[10px]">Vector</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  Your designs are shown on the mockup below. Drag to reposition, use handles to resize or rotate.
                </p>
              </div>
            )}

            <MockupPreview
              productImage={productImageForMockup}
              productName={`${selectedProduct?.brandName || ''} ${selectedProduct?.styleName || ''}`}
              selectedLocations={selectedLocations}
              locationSettings={locationSettings}
              designs={designs}
              printLocations={printLocations}
              onUpdateLocationSettings={updateLocationSetting}
              designAssignments={designAssignments}
              onAssignDesign={assignDesignToLocation}
              colorVariants={colorVariantsForMockup}
              onColorChange={setSelectedColor}
              selectedColor={selectedColor}
              onToggleLocation={toggleLocation}
              artworkStates={artworkStates}
              onArtworkStatesChange={setArtworkStates}
              onContainerWidthChange={setMockupContainerWidth}
            />
          </div>
        );

      case 7:
        return (
          <div className="space-y-6">
            <div className="text-center py-8">
              <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-10 w-10 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Order Summary</h3>
              <p className="text-muted-foreground">Review your order details below</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Garment</span>
                </div>
                <span className="font-medium text-right">{selectedProduct?.brandName} {selectedProduct?.styleName}</span>
              </div>
              {selectedColor && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Color</span>
                  </div>
                  <span className="font-medium">{selectedColor}</span>
                </div>
              )}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Quantity</span>
                </div>
                <span className="font-medium">{totalQuantity} units</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Print Locations</span>
                </div>
                <span className="font-medium">{selectedLocations.length}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Printer className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Decoration Method</span>
                </div>
                <span className="font-medium">
                  {printMethod === 'embroidery' ? 'Embroidery' : 'Print'}
                </span>
              </div>
              {printMethod === 'embroidery' ? (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Shirt className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Stitch Count</span>
                  </div>
                  <span className="font-medium">{getMaxStitchCount().toLocaleString()}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Design Colors</span>
                  </div>
                  <span className="font-medium">{getMaxColorCount() === 99 ? 'Full Color' : getMaxColorCount()}</span>
                </div>
              )}
              {rushOrder && (
                <div className="flex items-center justify-between p-3 bg-amber-500/10 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" />
                    <span className="text-sm">Rush Order</span>
                  </div>
                  <Badge variant="secondary">+25%</Badge>
                </div>
              )}
              {designs.length > 0 && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Design Files</span>
                  </div>
                  <span className="font-medium">{designs.length} file(s)</span>
                </div>
              )}
            </div>

            {/* Shipping Options */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Truck className="h-4 w-4" />
                Shipping Method
              </h4>
              <div className="space-y-2">
                {SHIPPING_OPTIONS.map(option => (
                  <div
                    key={option.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      shippingMethod === option.id 
                        ? 'border-primary bg-primary/5' 
                        : 'border-border hover-elevate'
                    }`}
                    onClick={() => setShippingMethod(option.id)}
                    data-testid={`shipping-option-${option.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          shippingMethod === option.id ? 'border-primary' : 'border-muted-foreground'
                        }`}>
                          {shippingMethod === option.id && (
                            <div className="w-2 h-2 rounded-full bg-primary" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{option.label}</div>
                          <div className="text-xs text-muted-foreground">{option.description}</div>
                        </div>
                      </div>
                      <div className="text-sm font-medium">
                        {option.baseCost === 0 ? 'Free' : `$${(option.baseCost + option.perItemCost * totalQuantity).toFixed(2)}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mockup Preview - same component as step 5 for consistency */}
            {selectedLocations.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Your Mockup
                </h4>
                <MockupPreview
                  productImage={productImageForMockup}
                  productName={`${selectedProduct?.brandName || ''} ${selectedProduct?.styleName || ''}`}
                  selectedLocations={selectedLocations}
                  locationSettings={locationSettings}
                  designs={designs}
                  printLocations={printLocations}
                  onUpdateLocationSettings={() => {}}
                  designAssignments={designAssignments}
                  onAssignDesign={() => {}}
                  colorVariants={colorVariantsForMockup}
                  onColorChange={setSelectedColor}
                  selectedColor={selectedColor}
                  artworkStates={artworkStates}
                />
              </div>
            )}

            {/* Quote Actions */}
            {(() => {
              const isOrderComplete = selectedProduct && selectedLocations.length > 0 && totalQuantity >= 12;
              
              if (!isOrderComplete) {
                return (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                      <FileText className="h-4 w-4" />
                      Generate Quote
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      Complete your order (select garment, locations, and min 12 qty) to generate a quote.
                    </p>
                  </div>
                );
              }
              
              const dims = getArtworkDimensionsForPricing();
              const effectiveColorCount = getMaxColorCount();
              const effectiveStitchCount = getMaxStitchCount();
              const pricingResult = calculateDecorationPricing({
                garmentCostPerPiece: garmentCost,
                quantity: totalQuantity,
                printMethod,
                colorCount: effectiveColorCount,
                artworkWidth: dims.width,
                artworkHeight: dims.height,
                stitchCount: effectiveStitchCount,
                printLocations: selectedLocations.length,
                rushOrder,
              });
              
              const quoteData = {
                customerName: customerName || "Wholesale Customer",
                customerEmail: customerEmail || "Contact info collected at submission",
                garmentStyle: `${selectedProduct?.brandName || ""} ${selectedProduct?.styleName || ""}`.trim(),
                garmentColor: selectedColor || "Not selected",
                quantity: totalQuantity,
                printLocations: selectedLocations.map(loc => {
                  const locSettings = locationSettings[loc] || getDefaultLocationSetting(loc);
                  const assignedDesignId = designAssignments[loc];
                  const assignedDesign = assignedDesignId ? designs.find(d => d.id === assignedDesignId) : null;
                  const colorCount = assignedDesign ? assignedDesign.colorCount : locSettings.colorCount;
                  return {
                    location: printLocations.find(p => p.id === loc)?.label || loc,
                    colors: colorCount,
                  };
                }),
                pricing: {
                  garmentTotal: pricingResult.breakdown.garmentTotal,
                  decorationTotal: pricingResult.breakdown.decorationTotal,
                  handlingTotal: pricingResult.breakdown.handlingTotal,
                  overheadAmount: pricingResult.breakdown.overheadAmount,
                  rushFee: pricingResult.breakdown.rushFee,
                  subtotal: pricingResult.total,
                  salesTax: pricingResult.total * 0.0725,
                  total: pricingResult.total * 1.0725,
                  pricePerPiece: (pricingResult.total * 1.0725) / totalQuantity,
                },
                isRushOrder: rushOrder,
              };
              
              return (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Generate Quote
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Preview, print, or download a quote for customer review before submitting your order.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <QuotePreviewButton variant="outline" quoteData={quoteData} />
                    <QuotePrintButton variant="outline" quoteData={quoteData} />
                    <QuoteDownloadButton variant="outline" quoteData={quoteData} />
                  </div>
                </div>
              );
            })()}
          </div>
        );

      default:
        return null;
    }
  };

  const stepTitles = [
    "Contact",
    "Category",
    "Garment",
    "Design",
    "Quantity",
    "Preview",
    "Review",
  ];

  return (
    <Card ref={containerRef} className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Shirt className="h-5 w-5" />
            Build Your Order
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (hasOrderProgress) {
                setShowLeaveDialog(true);
              } else {
                navigate('/');
              }
            }}
            data-testid="button-close-order-builder"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <CardDescription>
          Step {step} of 7: {stepTitles[step - 1]}
        </CardDescription>
        <div className="flex gap-1 mt-3">
          {stepTitles.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i + 1 <= step ? 'bg-primary' : 'bg-muted'
              }`}
            />
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {renderStep()}

        <div ref={navButtonsRef} className="flex items-center justify-between gap-4 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setStep(s => Math.max(1, s - 1))}
            disabled={step === 1}
            data-testid="button-prev-step"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          {step < 7 ? (
            <Button
              onClick={() => {
                if (step === 1 && customerName && customerEmail && customerEmail.includes("@")) {
                  apiRequest('POST', '/api/leads', { name: customerName, email: customerEmail }).catch(() => {});
                }
                setStep(s => s + 1);
              }}
              disabled={!canProceed()}
              data-testid="button-next-step"
            >
              Continue
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                onClick={onRequestQuote}
                data-testid="button-request-quote"
              >
                <FileText className="h-4 w-4 mr-2" />
                Request Quote
              </Button>
              <Button
                onClick={onSubmit}
                data-testid="button-pay-now"
              >
                <CreditCard className="h-4 w-4 mr-2" />
                Pay Now
              </Button>
            </div>
          )}
        </div>
      </CardContent>
      
      {/* Leave Confirmation Dialog */}
      <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave Order Builder?</AlertDialogTitle>
            <AlertDialogDescription>
              You have an order in progress. What would you like to do?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="mt-0">
              Continue Building
            </AlertDialogCancel>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowLeaveDialog(false);
                navigate('/auth?redirect=/wholesale&save=true');
              }}
              data-testid="button-save-order"
            >
              <Save className="h-4 w-4 mr-2" />
              Save & Login
            </Button>
            <AlertDialogAction 
              onClick={() => {
                setShowLeaveDialog(false);
                navigate('/');
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-leave-order"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Leave Without Saving
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
