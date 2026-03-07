import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { useUpload } from "@/hooks/use-upload";
import { apiRequest } from "@/lib/queryClient";
import { 
  Store, Calendar, DollarSign, Package, ArrowRight, ArrowLeft, 
  Check, Users, Clock, Shirt, Plus, Trash2, Settings, Loader2, Search, X,
  Upload, Image, Palette, Phone, Target, FileText, LayoutTemplate
} from "lucide-react";
import SEOHead from "@/components/SEOHead";
import type { ProductCategory, SupplierProduct } from "@shared/schema";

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
  "other": otherIcon,
  "activewear": activewearIcon,
};
const defaultCustomImage = tshirtIcon;
const getCategoryCustomImage = (slug: string): string => categoryCustomImages[slug] || defaultCustomImage;

const HANDLING_FEE_PER_ITEM = 1.00;

const categoryPopularity: Record<string, number> = {
  "t-shirts": 1, "hoodies": 2, "long-sleeves": 3, "sweatshirts": 4,
  "youth": 5, "activewear": 6, "polos": 7, "tank-tops": 8,
  "hats": 9, "jackets": 10, "pants": 11, "bags": 12, "other": 99,
};

const brandPopularityRanks = [
  ["bella", "canvas"], ["gildan"], ["comfort", "colors"], ["next", "level"],
  ["champion"], ["hanes"], ["jerzees"], ["port", "company"],
  ["alternative"], ["district"], ["sport", "tek"], ["augusta"],
  ["adidas"], ["nike"], ["carhartt"],
];

const getBrandPopularity = (brandName: string | null | undefined): number => {
  if (!brandName) return 99;
  const lower = brandName.toLowerCase();
  for (let i = 0; i < brandPopularityRanks.length; i++) {
    if (brandPopularityRanks[i].every(kw => lower.includes(kw))) return i + 1;
  }
  return 50;
};

interface CategoriesResponse { success: boolean; categories: ProductCategory[]; }
interface ProductsResponse { success: boolean; products: SupplierProduct[]; }

interface ColorOption {
  name: string;
  image?: string;
}

interface SelectedStoreProduct {
  catalogId: string;
  name: string;
  brandName: string;
  styleNumber: string;
  imageUrl: string | null;
  basePrice: number;
  yourPrice: number;
  availableColors: ColorOption[];
  selectedColors: string[];
}

export default function CustomStores() {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [storeData, setStoreData] = useState({
    storeName: "",
    storeUrl: "",
    description: "",
    endDate: "",
    contactEmail: "",
    contactPhone: "",
    logoUrl: "",
    bannerUrl: "",
    primaryColor: "#2563eb",
    secondaryColor: "#1e40af",
    organizationType: "",
    fundraisingGoal: "",
    template: "classic",
  });
  const [selectedProducts, setSelectedProducts] = useState<SelectedStoreProduct[]>([]);
  const [artworkFiles, setArtworkFiles] = useState<{ url: string; fileName: string; label: string; decorationType: string; placement: string; notes: string }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [productSearch, setProductSearch] = useState("");

  const logoUpload = useUpload({
    onSuccess: (response) => {
      setStoreData(prev => ({ ...prev, logoUrl: response.objectPath }));
      toast({ title: "Logo uploaded", description: "Your logo has been uploaded successfully." });
    },
    onError: () => {
      toast({ title: "Upload failed", description: "Failed to upload logo. Please try again.", variant: "destructive" });
    },
  });

  const bannerUpload = useUpload({
    onSuccess: (response) => {
      setStoreData(prev => ({ ...prev, bannerUrl: response.objectPath }));
      toast({ title: "Banner uploaded", description: "Your banner has been uploaded successfully." });
    },
    onError: () => {
      toast({ title: "Upload failed", description: "Failed to upload banner. Please try again.", variant: "destructive" });
    },
  });

  const artworkUpload = useUpload({
    onSuccess: (response) => {
      setArtworkFiles(prev => [...prev, {
        url: response.objectPath,
        fileName: response.metadata.name,
        label: "",
        decorationType: "",
        placement: "",
        notes: "",
      }]);
      toast({ title: "Artwork uploaded", description: "Your artwork file has been uploaded successfully." });
    },
    onError: () => {
      toast({ title: "Upload failed", description: "Failed to upload artwork file. Please try again.", variant: "destructive" });
    },
  });

  const handleArtworkChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 25 * 1024 * 1024) {
        toast({ title: "File too large", description: "Maximum file size is 25MB.", variant: "destructive" });
        return;
      }
      await artworkUpload.uploadFile(file);
    }
    e.target.value = "";
  };

  const removeArtworkFile = (index: number) => {
    setArtworkFiles(prev => prev.filter((_, i) => i !== index));
  };

  const updateArtworkFile = (index: number, field: string, value: string) => {
    setArtworkFiles(prev => prev.map((f, i) => i === index ? { ...f, [field]: value } : f));
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await logoUpload.uploadFile(file);
  };

  const handleBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await bannerUpload.uploadFile(file);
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
    staleTime: 0,
  });

  const categories = (categoriesData?.categories || [])
    .filter(c => c.isActive)
    .sort((a, b) => (categoryPopularity[a.slug] || 50) - (categoryPopularity[b.slug] || 50));

  const rawProducts = productsData?.products || [];
  const catalogProducts = rawProducts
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
    .sort((a, b) => getBrandPopularity(a.brandName) - getBrandPopularity(b.brandName));

  const isProductSelected = (productId: string) => selectedProducts.some(p => p.catalogId === productId);

  const toggleProduct = (product: SupplierProduct) => {
    const price = parseFloat(product.basePrice || "0");
    if (price <= 0) return;
    if (isProductSelected(product.id)) {
      setSelectedProducts(prev => prev.filter(p => p.catalogId !== product.id));
    } else {
      const garmentCost = price * 1.30;
      const basePrice = garmentCost + HANDLING_FEE_PER_ITEM;
      const colors: ColorOption[] = Array.isArray(product.availableColors) 
        ? (product.availableColors as any[]).map((c: any) => {
            if (typeof c === "string") return { name: c, image: "" };
            return { name: c.name || c.colorName || "", image: c.image || c.imageUrl || "" };
          }).filter((c: ColorOption) => c.name)
        : [];
      setSelectedProducts(prev => [...prev, {
        catalogId: product.id,
        name: `${product.brandName || ""} ${product.styleName || ""}`.trim(),
        brandName: product.brandName || "",
        styleNumber: product.styleNumber || "",
        imageUrl: product.imageUrl,
        basePrice: Math.round(basePrice * 100) / 100,
        yourPrice: Math.round((basePrice + 5) * 100) / 100,
        availableColors: colors,
        selectedColors: colors.map(c => c.name),
      }]);
    }
  };

  const removeProduct = (catalogId: string) => {
    setSelectedProducts(prev => prev.filter(p => p.catalogId !== catalogId));
  };

  const updateProductPrice = (catalogId: string, price: number) => {
    setSelectedProducts(prev => prev.map(p => p.catalogId === catalogId ? { ...p, yourPrice: price } : p));
  };

  const toggleColor = (catalogId: string, colorName: string) => {
    setSelectedProducts(prev => prev.map(p => {
      if (p.catalogId !== catalogId) return p;
      const isSelected = p.selectedColors.includes(colorName);
      if (isSelected && p.selectedColors.length <= 1) return p;
      return {
        ...p,
        selectedColors: isSelected
          ? p.selectedColors.filter(c => c !== colorName)
          : [...p.selectedColors, colorName],
      };
    }));
  };

  const createStoreMutation = useMutation({
    mutationFn: async () => {
      const today = new Date();
      const endDate = new Date(storeData.endDate);
      
      const storeResponse = await apiRequest("POST", "/api/stores", {
        name: storeData.storeName,
        slug: storeData.storeUrl,
        description: storeData.description || undefined,
        contactEmail: storeData.contactEmail,
        phone: storeData.contactPhone || undefined,
        logoUrl: storeData.logoUrl || undefined,
        bannerUrl: storeData.bannerUrl || undefined,
        primaryColor: storeData.primaryColor || undefined,
        secondaryColor: storeData.secondaryColor || undefined,
        organizationType: storeData.organizationType || undefined,
        fundraisingGoal: storeData.fundraisingGoal ? storeData.fundraisingGoal : undefined,
        template: storeData.template || "classic",
        startDate: today.toISOString(),
        endDate: endDate.toISOString(),
        isActive: true,
        artworkFiles: artworkFiles.length > 0 ? artworkFiles : undefined,
      });
      
      const storeResult = await storeResponse.json();
      
      if (!storeResult.success || !storeResult.store) {
        throw new Error("Failed to create store");
      }
      
      for (const product of selectedProducts) {
        await apiRequest("POST", `/api/stores/${storeResult.store.id}/products`, {
          productName: product.name,
          productDescription: `${product.name} - ${product.styleNumber}`,
          baseCost: String(product.basePrice),
          sellingPrice: String(product.yourPrice),
          catalogProductId: product.catalogId,
          colors: product.selectedColors.length > 0 ? product.selectedColors : null,
          imageUrl: product.imageUrl || null,
        });
      }
      
      return storeResult.store;
    },
    onSuccess: (store) => {
      toast({
        title: "Store Created Successfully",
        description: `Your store "${store.name}" is now live! Share the link with your customers.`,
      });
      setStep(1);
      setStoreData({ storeName: "", storeUrl: "", description: "", endDate: "", contactEmail: "", contactPhone: "", logoUrl: "", bannerUrl: "", primaryColor: "#2563eb", secondaryColor: "#1e40af", organizationType: "", fundraisingGoal: "", template: "classic" });
      setSelectedProducts([]);
      setArtworkFiles([]);
      setSelectedCategory("");
    },
    onError: () => {
      toast({
        title: "Error Creating Store",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    createStoreMutation.mutate();
  };

  const stepTitles = [
    { icon: Store, label: "Store Info" },
    { icon: Shirt, label: "Products" },
    { icon: DollarSign, label: "Pricing" },
    { icon: Check, label: "Review" },
  ];

  const canProceed = () => {
    switch (step) {
      case 1: return storeData.storeName && storeData.storeUrl && storeData.endDate;
      case 2: return selectedProducts.length > 0;
      case 3: return selectedProducts.every(p => p.yourPrice >= p.basePrice);
      case 4: return true;
      default: return false;
    }
  };

  const getProductImageSrc = (imageUrl: string | null) => {
    if (!imageUrl) return null;
    return imageUrl.startsWith('http') ? imageUrl : `https://www.ssactivewear.com/${imageUrl}`;
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium flex items-center gap-2">
                <LayoutTemplate className="h-4 w-4" />
                Choose Your Store Template
              </Label>
              <p className="text-sm text-muted-foreground mb-4">Select a layout style for your custom store</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {[
                {
                  value: "classic",
                  name: "Classic",
                  description: "Centered layout with hero banner at top, product grid below. Clean and traditional.",
                  preview: (
                    <div className="flex flex-col items-center gap-1.5 p-3 h-[120px]">
                      <div className="w-full h-5 rounded-sm bg-primary/20" />
                      <div className="w-3/5 h-2 rounded-sm bg-muted-foreground/20" />
                      <div className="w-2/5 h-1.5 rounded-sm bg-muted-foreground/10" />
                      <div className="grid grid-cols-3 gap-1.5 w-full flex-1 mt-1">
                        <div className="rounded-sm bg-muted-foreground/15" />
                        <div className="rounded-sm bg-muted-foreground/15" />
                        <div className="rounded-sm bg-muted-foreground/15" />
                        <div className="rounded-sm bg-muted-foreground/15" />
                        <div className="rounded-sm bg-muted-foreground/15" />
                        <div className="rounded-sm bg-muted-foreground/15" />
                      </div>
                    </div>
                  ),
                },
                {
                  value: "modern",
                  name: "Modern",
                  description: "Sidebar navigation with full-width product cards and larger images. Sleek and contemporary.",
                  preview: (
                    <div className="flex gap-1.5 p-3 h-[120px]">
                      <div className="w-1/4 flex flex-col gap-1">
                        <div className="h-2 rounded-sm bg-primary/20" />
                        <div className="h-1.5 rounded-sm bg-muted-foreground/15 w-4/5" />
                        <div className="h-1.5 rounded-sm bg-muted-foreground/15 w-3/5" />
                        <div className="h-1.5 rounded-sm bg-muted-foreground/15 w-4/5" />
                        <div className="h-1.5 rounded-sm bg-muted-foreground/15 w-2/3" />
                      </div>
                      <div className="flex-1 flex flex-col gap-1.5">
                        <div className="h-8 rounded-sm bg-muted-foreground/15" />
                        <div className="h-8 rounded-sm bg-muted-foreground/15" />
                        <div className="h-8 rounded-sm bg-muted-foreground/15" />
                      </div>
                    </div>
                  ),
                },
                {
                  value: "bold",
                  name: "Bold",
                  description: "Large hero with dark overlay, overlapping product cards with shadows. Eye-catching and dramatic.",
                  preview: (
                    <div className="flex flex-col p-3 h-[120px] relative">
                      <div className="w-full h-[60%] rounded-sm bg-foreground/20 flex items-center justify-center">
                        <div className="w-2/3 h-2 rounded-sm bg-background/40" />
                      </div>
                      <div className="grid grid-cols-3 gap-2 px-2 -mt-3 relative z-10">
                        <div className="h-12 rounded-sm bg-background border shadow-sm" />
                        <div className="h-12 rounded-sm bg-background border shadow-sm" />
                        <div className="h-12 rounded-sm bg-background border shadow-sm" />
                      </div>
                    </div>
                  ),
                },
              ].map((tmpl) => (
                <div
                  key={tmpl.value}
                  data-testid={`template-card-${tmpl.value}`}
                  onClick={() => setStoreData(prev => ({ ...prev, template: tmpl.value }))}
                  className={`relative cursor-pointer rounded-md border-2 transition-colors ${
                    storeData.template === tmpl.value
                      ? "border-primary"
                      : "border-border hover-elevate"
                  }`}
                >
                  {storeData.template === tmpl.value && (
                    <div className="absolute top-2 right-2 z-10 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                      <Check className="h-3 w-3 text-primary-foreground" />
                    </div>
                  )}
                  <div className="bg-muted/30 rounded-t-md">
                    {tmpl.preview}
                  </div>
                  <div className="p-3">
                    <p className="font-medium text-sm">{tmpl.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tmpl.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <Separator />

            <div>
              <Label className="text-base font-medium">Store Details</Label>
              <p className="text-sm text-muted-foreground mb-4">Set up the basics for your custom store</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="storeName">Store Name</Label>
                <Input
                  id="storeName"
                  placeholder="e.g., Spring Soccer Fundraiser"
                  value={storeData.storeName}
                  onChange={(e) => setStoreData(prev => ({ ...prev, storeName: e.target.value }))}
                  data-testid="input-store-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="storeUrl">Store URL</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">neighborhoodprintshop.com/store/</span>
                  <Input
                    id="storeUrl"
                    placeholder="spring-soccer"
                    value={storeData.storeUrl}
                    onChange={(e) => setStoreData(prev => ({ ...prev, storeUrl: e.target.value.toLowerCase().replace(/\s+/g, '-') }))}
                    className="flex-1"
                    data-testid="input-store-url"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Store Description (optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Tell customers what this store is for..."
                  value={storeData.description}
                  onChange={(e) => setStoreData(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  data-testid="input-store-description"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="organizationType">Organization Type</Label>
                <Select
                  value={storeData.organizationType}
                  onValueChange={(value) => setStoreData(prev => ({ ...prev, organizationType: value }))}
                >
                  <SelectTrigger data-testid="select-organization-type">
                    <SelectValue placeholder="Select organization type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sports_team">Sports Team</SelectItem>
                    <SelectItem value="school">School</SelectItem>
                    <SelectItem value="church_nonprofit">Church / Nonprofit</SelectItem>
                    <SelectItem value="fundraising_campaign">Fundraising Campaign</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div>
                <Label className="text-base font-medium flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  Branding (optional)
                </Label>
                <p className="text-sm text-muted-foreground mb-4">Add your logo and banner to personalize your store</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Logo</Label>
                  <div className="border rounded-md p-4 flex flex-col items-center gap-3">
                    {storeData.logoUrl ? (
                      <div className="relative">
                        <img
                          src={`/api/uploads/${storeData.logoUrl}`}
                          alt="Store logo"
                          className="h-20 w-20 object-contain rounded-md border"
                          data-testid="img-store-logo"
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="absolute -top-2 -right-2"
                          onClick={() => setStoreData(prev => ({ ...prev, logoUrl: "" }))}
                          data-testid="button-remove-logo"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="h-20 w-20 rounded-md border border-dashed flex items-center justify-center bg-muted/50">
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoChange}
                        disabled={logoUpload.isUploading}
                        data-testid="input-logo-upload"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={logoUpload.isUploading}
                        asChild
                      >
                        <span data-testid="button-upload-logo">
                          {logoUpload.isUploading ? (
                            <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Uploading...</>
                          ) : (
                            <><Upload className="h-3 w-3 mr-1" /> Upload Logo</>
                          )}
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Banner Image</Label>
                  <div className="border rounded-md p-4 flex flex-col items-center gap-3">
                    {storeData.bannerUrl ? (
                      <div className="relative w-full">
                        <img
                          src={`/api/uploads/${storeData.bannerUrl}`}
                          alt="Store banner"
                          className="h-20 w-full object-cover rounded-md border"
                          data-testid="img-store-banner"
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="absolute -top-2 -right-2"
                          onClick={() => setStoreData(prev => ({ ...prev, bannerUrl: "" }))}
                          data-testid="button-remove-banner"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="h-20 w-full rounded-md border border-dashed flex items-center justify-center bg-muted/50">
                        <Image className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleBannerChange}
                        disabled={bannerUpload.isUploading}
                        data-testid="input-banner-upload"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={bannerUpload.isUploading}
                        asChild
                      >
                        <span data-testid="button-upload-banner">
                          {bannerUpload.isUploading ? (
                            <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Uploading...</>
                          ) : (
                            <><Upload className="h-3 w-3 mr-1" /> Upload Banner</>
                          )}
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="primaryColor" className="flex items-center gap-2">
                    <Palette className="h-3 w-3" />
                    Primary Color
                  </Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="primaryColor"
                      type="color"
                      value={storeData.primaryColor}
                      onChange={(e) => setStoreData(prev => ({ ...prev, primaryColor: e.target.value }))}
                      className="h-9 w-12 rounded-md border cursor-pointer"
                      data-testid="input-primary-color"
                    />
                    <Input
                      value={storeData.primaryColor}
                      onChange={(e) => setStoreData(prev => ({ ...prev, primaryColor: e.target.value }))}
                      placeholder="#2563eb"
                      className="flex-1"
                      data-testid="input-primary-color-text"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondaryColor" className="flex items-center gap-2">
                    <Palette className="h-3 w-3" />
                    Secondary Color
                  </Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="secondaryColor"
                      type="color"
                      value={storeData.secondaryColor}
                      onChange={(e) => setStoreData(prev => ({ ...prev, secondaryColor: e.target.value }))}
                      className="h-9 w-12 rounded-md border cursor-pointer"
                      data-testid="input-secondary-color"
                    />
                    <Input
                      value={storeData.secondaryColor}
                      onChange={(e) => setStoreData(prev => ({ ...prev, secondaryColor: e.target.value }))}
                      placeholder="#1e40af"
                      className="flex-1"
                      data-testid="input-secondary-color-text"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="endDate">Store Closing Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={storeData.endDate}
                    onChange={(e) => setStoreData(prev => ({ ...prev, endDate: e.target.value }))}
                    data-testid="input-end-date"
                  />
                  <p className="text-xs text-muted-foreground">Orders will be collected until this date</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fundraisingGoal" className="flex items-center gap-2">
                    <Target className="h-3 w-3" />
                    Fundraising Goal (optional)
                  </Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">$</span>
                    <Input
                      id="fundraisingGoal"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="e.g., 5000"
                      value={storeData.fundraisingGoal}
                      onChange={(e) => setStoreData(prev => ({ ...prev, fundraisingGoal: e.target.value }))}
                      data-testid="input-fundraising-goal"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">Set a goal to display a progress bar on your store</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="contactEmail">Your Email</Label>
                  <Input
                    id="contactEmail"
                    type="email"
                    placeholder="your@email.com"
                    value={storeData.contactEmail}
                    onChange={(e) => setStoreData(prev => ({ ...prev, contactEmail: e.target.value }))}
                    data-testid="input-contact-email"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contactPhone" className="flex items-center gap-2">
                    <Phone className="h-3 w-3" />
                    Phone Number
                  </Label>
                  <Input
                    id="contactPhone"
                    type="tel"
                    placeholder="(555) 555-5555"
                    value={storeData.contactPhone}
                    onChange={(e) => setStoreData(prev => ({ ...prev, contactPhone: e.target.value }))}
                    data-testid="input-contact-phone"
                  />
                </div>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            {selectedProducts.length > 0 && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{selectedProducts.length} product{selectedProducts.length !== 1 ? 's' : ''} selected</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedProducts([])}
                    className="text-xs h-7"
                    data-testid="button-clear-all-products"
                  >
                    Clear All
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedProducts.map(p => (
                    <Badge key={p.catalogId} variant="secondary" className="gap-1 pr-1" data-testid={`badge-selected-${p.catalogId}`}>
                      <span className="text-xs truncate max-w-[150px]">{p.brandName} {p.styleNumber}</span>
                      <button
                        onClick={() => removeProduct(p.catalogId)}
                        className="ml-1 hover:bg-muted rounded-full p-0.5"
                        data-testid={`button-remove-selected-${p.catalogId}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {!selectedCategory ? (
              <div>
                <Label className="text-base font-medium">Select a Category</Label>
                <p className="text-sm text-muted-foreground mb-4">Browse our catalog by category to find the products you want</p>
                {isLoadingCategories ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[1,2,3,4,5,6].map(i => (
                      <Skeleton key={i} className="h-24 rounded-lg" />
                    ))}
                  </div>
                ) : categories.length === 0 ? (
                  <div className="text-center py-8 border rounded-lg">
                    <p className="text-muted-foreground">No categories available yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {categories.map((category) => (
                      <div
                        key={category.id}
                        className="flex flex-col items-center justify-center p-4 rounded-lg border cursor-pointer transition-colors min-h-24 hover:bg-muted/50 hover:border-primary/50"
                        onClick={() => {
                          setSelectedCategory(category.id);
                          setProductSearch("");
                        }}
                        data-testid={`store-category-${category.slug}`}
                      >
                        <img src={getCategoryCustomImage(category.slug)} alt={category.name} className="h-6 w-6 mb-2 object-contain dark:invert" />
                        <span className="text-sm font-medium text-center">{category.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Button variant="ghost" size="sm" onClick={() => { setSelectedCategory(""); setProductSearch(""); }} data-testid="button-back-categories">
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Categories
                  </Button>
                  <Badge variant="outline">{categories.find(c => c.id === selectedCategory)?.name}</Badge>
                </div>

                <Label className="text-base font-medium">Select Products</Label>
                <p className="text-sm text-muted-foreground mb-3">Tap products to add or remove them from your store</p>

                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by brand, style, or keyword..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="pl-9"
                    data-testid="input-store-product-search"
                  />
                  {productSearch && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                      onClick={() => setProductSearch("")}
                      data-testid="button-clear-store-search"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {isLoadingProducts ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {[1,2,3,4,5,6].map(i => (
                      <div key={i} className="space-y-2">
                        <Skeleton className="aspect-square rounded-lg" />
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    ))}
                  </div>
                ) : catalogProducts.length === 0 ? (
                  <div className="text-center py-8 border rounded-lg">
                    <p className="text-muted-foreground">
                      {productSearch ? "No products match your search." : "No products available in this category yet."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pr-2">
                    {catalogProducts.map((product) => {
                      const selected = isProductSelected(product.id);
                      const imgSrc = getProductImageSrc(product.imageUrl);
                      const hasPrice = parseFloat(product.basePrice || "0") > 0;
                      return (
                        <div
                          key={product.id}
                          className={`flex flex-col rounded-lg border transition-colors overflow-hidden relative ${
                            !hasPrice ? 'opacity-50 cursor-not-allowed' :
                            selected ? 'border-primary ring-2 ring-primary cursor-pointer' : 'hover:border-primary/50 hover:shadow-sm cursor-pointer'
                          }`}
                          onClick={() => toggleProduct(product)}
                          data-testid={`store-product-${product.id}`}
                        >
                          {selected && (
                            <div className="absolute top-2 right-2 z-10 h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                              <Check className="h-4 w-4 text-primary-foreground" />
                            </div>
                          )}
                          <div className="aspect-square bg-white overflow-hidden">
                            {imgSrc ? (
                              <img 
                                src={imgSrc} 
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
                                  <span className="text-xs text-muted-foreground font-normal">/ea garment</span>
                                </div>
                              ) : (
                                <div className="text-xs text-muted-foreground">Price on request</div>
                              )}
                            </div>
                            {selected && (() => {
                              const selectedProduct = selectedProducts.find(p => p.catalogId === product.id);
                              if (!selectedProduct || selectedProduct.availableColors.length === 0) return null;
                              return (
                                <div className="mt-2 border-t pt-2" onClick={(e) => e.stopPropagation()}>
                                  <div className="text-xs text-muted-foreground mb-1">
                                    Colors ({selectedProduct.selectedColors.length}/{selectedProduct.availableColors.length})
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    {selectedProduct.availableColors.slice(0, 12).map((color) => {
                                      const isColorSelected = selectedProduct.selectedColors.includes(color.name);
                                      return (
                                        <button
                                          key={color.name}
                                          type="button"
                                          title={color.name}
                                          className={`h-6 w-6 rounded-full border-2 overflow-hidden transition-all ${
                                            isColorSelected ? 'border-primary ring-1 ring-primary scale-110' : 'border-muted opacity-40'
                                          }`}
                                          onClick={() => toggleColor(product.id, color.name)}
                                          data-testid={`color-toggle-${product.id}-${color.name}`}
                                        >
                                          {color.image ? (
                                            <img src={color.image} alt={color.name} className="h-full w-full object-cover" />
                                          ) : (
                                            <div className="h-full w-full bg-muted" />
                                          )}
                                        </button>
                                      );
                                    })}
                                    {selectedProduct.availableColors.length > 12 && (
                                      <span className="text-xs text-muted-foreground self-center ml-1">
                                        +{selectedProduct.availableColors.length - 12}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <Separator />

            <div>
              <Label className="text-base font-medium flex items-center gap-2">
                <Palette className="h-4 w-4" />
                Artwork & Design Files
              </Label>
              <p className="text-sm text-muted-foreground mb-4">Upload your logos, designs, or artwork files for decoration</p>

              <div className="border rounded-lg p-4 flex flex-col items-center gap-3 mb-4">
                <div className="h-16 w-16 rounded-md border border-dashed flex items-center justify-center bg-muted/50">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground text-center">PNG, JPG, PDF, AI, SVG - Max 25MB each</p>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf,.ai,.svg,image/png,image/jpeg,application/pdf,application/postscript,image/svg+xml"
                    className="hidden"
                    onChange={handleArtworkChange}
                    disabled={artworkUpload.isUploading}
                    data-testid="input-artwork-upload"
                  />
                  <Button
                    variant="outline"
                    disabled={artworkUpload.isUploading}
                    asChild
                  >
                    <span data-testid="button-upload-artwork">
                      {artworkUpload.isUploading ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Uploading...</>
                      ) : (
                        <><Upload className="h-4 w-4 mr-2" /> Upload Artwork</>
                      )}
                    </span>
                  </Button>
                </label>
              </div>

              {artworkFiles.length > 0 && (
                <div className="space-y-4">
                  {artworkFiles.map((file, index) => {
                    const isImage = /\.(png|jpg|jpeg)$/i.test(file.fileName);
                    return (
                      <Card key={index} data-testid={`card-artwork-${index}`}>
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start gap-3">
                            {isImage ? (
                              <img
                                src={`/api/uploads/${file.url}`}
                                alt={file.fileName}
                                className="h-16 w-16 object-contain rounded-md border flex-shrink-0"
                                data-testid={`img-artwork-${index}`}
                              />
                            ) : (
                              <div className="h-16 w-16 rounded-md border flex items-center justify-center bg-muted/50 flex-shrink-0">
                                <FileText className="h-8 w-8 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate" data-testid={`text-artwork-filename-${index}`}>{file.fileName}</p>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeArtworkFile(index)}
                              data-testid={`button-remove-artwork-${index}`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="space-y-2">
                            <div className="space-y-1">
                              <Label className="text-xs">Label</Label>
                              <Input
                                placeholder='e.g., "Front Logo", "Back Design"'
                                value={file.label}
                                onChange={(e) => updateArtworkFile(index, "label", e.target.value)}
                                data-testid={`input-artwork-label-${index}`}
                              />
                            </div>

                            <div className="grid sm:grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <Label className="text-xs">Decoration Type</Label>
                                <Select
                                  value={file.decorationType}
                                  onValueChange={(value) => updateArtworkFile(index, "decorationType", value)}
                                >
                                  <SelectTrigger data-testid={`select-artwork-decoration-${index}`}>
                                    <SelectValue placeholder="Select type" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Screen Printing">Screen Printing</SelectItem>
                                    <SelectItem value="Embroidery">Embroidery</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-xs">Placement</Label>
                                <Select
                                  value={file.placement}
                                  onValueChange={(value) => updateArtworkFile(index, "placement", value)}
                                >
                                  <SelectTrigger data-testid={`select-artwork-placement-${index}`}>
                                    <SelectValue placeholder="Select placement" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Left Chest">Left Chest</SelectItem>
                                    <SelectItem value="Full Front">Full Front</SelectItem>
                                    <SelectItem value="Full Back">Full Back</SelectItem>
                                    <SelectItem value="Sleeve">Sleeve</SelectItem>
                                    <SelectItem value="Hat Front">Hat Front</SelectItem>
                                    <SelectItem value="Hat Side">Hat Side</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <Label className="text-xs">Notes</Label>
                              <Textarea
                                placeholder="Any special instructions for this artwork..."
                                value={file.notes}
                                onChange={(e) => updateArtworkFile(index, "notes", e.target.value)}
                                rows={2}
                                data-testid={`textarea-artwork-notes-${index}`}
                              />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}

                  <div className="text-sm text-muted-foreground" data-testid="text-artwork-count">
                    {artworkFiles.length} file{artworkFiles.length !== 1 ? 's' : ''} uploaded
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Set Your Pricing</Label>
              <p className="text-sm text-muted-foreground mb-4">Set the price customers will pay. The difference is your profit.</p>
            </div>

            <div className="space-y-4">
              {selectedProducts.map((product) => (
                <div key={product.catalogId} className="p-4 border rounded-lg space-y-3" data-testid={`pricing-row-${product.catalogId}`}>
                  <div className="flex items-center gap-3">
                    {product.imageUrl ? (
                      <img 
                        src={getProductImageSrc(product.imageUrl)!} 
                        alt={product.name} 
                        className="h-10 w-10 object-contain rounded bg-white border" 
                      />
                    ) : (
                      <Shirt className="h-5 w-5 text-muted-foreground" />
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="font-medium text-sm">{product.name}</span>
                      {product.styleNumber && (
                        <div className="text-xs text-muted-foreground">#{product.styleNumber}</div>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeProduct(product.catalogId)}
                      className="flex-shrink-0"
                      data-testid={`button-remove-pricing-${product.catalogId}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4 items-end">
                    <div>
                      <Label className="text-xs text-muted-foreground">Your Cost</Label>
                      <div className="text-lg font-semibold" data-testid={`text-base-cost-${product.catalogId}`}>${product.basePrice.toFixed(2)}</div>
                      <div className="text-xs text-muted-foreground">
                        ${(product.basePrice - HANDLING_FEE_PER_ITEM).toFixed(2)} garment + ${HANDLING_FEE_PER_ITEM.toFixed(2)} handling
                      </div>
                    </div>
                    <div>
                      <Label htmlFor={`price-${product.catalogId}`} className="text-xs">Your Price</Label>
                      <Input
                        id={`price-${product.catalogId}`}
                        type="number"
                        step="0.01"
                        min={product.basePrice}
                        value={product.yourPrice}
                        onChange={(e) => updateProductPrice(product.catalogId, parseFloat(e.target.value) || 0)}
                        className="text-center"
                        data-testid={`input-price-${product.catalogId}`}
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Your Profit</Label>
                      <div className={`text-lg font-semibold ${product.yourPrice >= product.basePrice ? 'text-green-600' : 'text-red-600'}`}>
                        ${(product.yourPrice - product.basePrice).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {product.yourPrice < product.basePrice && (
                    <p className="text-xs text-red-600">Price must be at least ${product.basePrice.toFixed(2)}</p>
                  )}

                  {product.availableColors.length > 0 && (
                    <div className="border-t pt-3 mt-1">
                      <Label className="text-xs text-muted-foreground">
                        Colors included ({product.selectedColors.length})
                      </Label>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {product.availableColors.map((color) => {
                          const isColorSelected = product.selectedColors.includes(color.name);
                          return (
                            <button
                              key={color.name}
                              type="button"
                              title={color.name}
                              className={`h-7 w-7 rounded-full border-2 overflow-hidden transition-all ${
                                isColorSelected ? 'border-primary ring-1 ring-primary' : 'border-muted opacity-30'
                              }`}
                              onClick={() => toggleColor(product.catalogId, color.name)}
                              data-testid={`color-pricing-${product.catalogId}-${color.name}`}
                            >
                              {color.image ? (
                                <img src={color.image} alt={color.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full bg-muted" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">How Pricing Works</span>
              </div>
              <p className="text-sm text-muted-foreground">
                You set the price your customers pay. Your cost includes the garment plus a ${HANDLING_FEE_PER_ITEM.toFixed(2)} per-item 
                handling fee for packaging and shipping. Your profit is the difference between 
                your price and your total cost. Decoration costs will be determined after we review your artwork.
              </p>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center py-6">
              <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Review Your Store</h3>
              <p className="text-muted-foreground">Make sure everything looks good before submitting</p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Store className="h-4 w-4 text-primary" />
                  <span className="font-medium">Store Details</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="text-muted-foreground">Name:</div>
                  <div data-testid="text-review-name">{storeData.storeName}</div>
                  <div className="text-muted-foreground">URL:</div>
                  <div data-testid="text-review-url">neighborhoodprintshop.com/store/{storeData.storeUrl}</div>
                  <div className="text-muted-foreground">Closes:</div>
                  <div data-testid="text-review-end-date">{storeData.endDate}</div>
                  {storeData.organizationType && (
                    <>
                      <div className="text-muted-foreground">Organization:</div>
                      <div data-testid="text-review-org-type">{storeData.organizationType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</div>
                    </>
                  )}
                  {storeData.contactPhone && (
                    <>
                      <div className="text-muted-foreground">Phone:</div>
                      <div data-testid="text-review-phone">{storeData.contactPhone}</div>
                    </>
                  )}
                  {storeData.fundraisingGoal && (
                    <>
                      <div className="text-muted-foreground">Fundraising Goal:</div>
                      <div data-testid="text-review-goal">${parseFloat(storeData.fundraisingGoal).toLocaleString()}</div>
                    </>
                  )}
                  {(storeData.logoUrl || storeData.bannerUrl) && (
                    <>
                      <div className="text-muted-foreground">Branding:</div>
                      <div className="flex items-center gap-2">
                        {storeData.logoUrl && <Badge variant="secondary">Logo</Badge>}
                        {storeData.bannerUrl && <Badge variant="secondary">Banner</Badge>}
                      </div>
                    </>
                  )}
                  {storeData.primaryColor && (
                    <>
                      <div className="text-muted-foreground">Brand Colors:</div>
                      <div className="flex items-center gap-2">
                        <div className="h-5 w-5 rounded-full border" style={{ backgroundColor: storeData.primaryColor }} />
                        <div className="h-5 w-5 rounded-full border" style={{ backgroundColor: storeData.secondaryColor }} />
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Package className="h-4 w-4 text-primary" />
                  <span className="font-medium">Products ({selectedProducts.length})</span>
                </div>
                <div className="space-y-3">
                  {selectedProducts.map((product) => (
                    <div key={product.catalogId} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          {product.imageUrl && (
                            <img src={getProductImageSrc(product.imageUrl)!} alt="" className="h-8 w-8 object-contain rounded bg-white border flex-shrink-0" />
                          )}
                          <span className="truncate">{product.name}</span>
                        </div>
                        <div className="flex items-center gap-4 flex-shrink-0">
                          <span>${product.yourPrice.toFixed(2)}</span>
                          <Badge variant="secondary" className="text-xs" data-testid={`badge-profit-${product.catalogId}`}>
                            +${(product.yourPrice - product.basePrice).toFixed(2)} profit
                          </Badge>
                        </div>
                      </div>
                      {product.selectedColors.length > 0 && (
                        <div className="flex items-center gap-1 ml-10">
                          <span className="text-xs text-muted-foreground">{product.selectedColors.length} colors:</span>
                          <span className="text-xs text-muted-foreground truncate">{product.selectedColors.slice(0, 5).join(", ")}{product.selectedColors.length > 5 ? ` +${product.selectedColors.length - 5} more` : ""}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-medium">What Happens Next</span>
                </div>
                <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                  <li>We'll review and set up your store within 24 hours</li>
                  <li>You'll receive a link to share with your customers</li>
                  <li>Customers order until your closing date</li>
                  <li>We print, pack, and ship all orders</li>
                  <li>You receive your profits via check or transfer</li>
                </ol>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Custom Fundraising Stores" description="Create your own online store for fundraising, team spirit wear, or organization merchandise. We handle printing, fulfillment, and shipping." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <Store className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-custom-stores-title">Create Your Own Store</h1>
            </div>
            <p className="text-lg text-muted-foreground">
              Launch a time-limited online store for your team, group, or fundraiser. 
              We handle printing, packing, and shipping.
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <Card data-testid="card-store-builder">
                <CardHeader>
                  <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
                    {stepTitles.map((s, i) => (
                      <div key={i} className={`flex items-center gap-2 ${i + 1 === step ? 'text-primary' : i + 1 < step ? 'text-muted-foreground' : 'text-muted-foreground/50'}`}>
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                          i + 1 === step ? 'bg-primary text-primary-foreground' : i + 1 < step ? 'bg-primary/20 text-primary' : 'bg-muted'
                        }`}>
                          {i + 1 < step ? <Check className="h-4 w-4" /> : i + 1}
                        </div>
                        <span className="hidden sm:inline text-sm">{s.label}</span>
                      </div>
                    ))}
                  </div>
                  <Progress value={(step / 4) * 100} className="h-2" />
                  <CardTitle className="mt-4">Step {step}: {stepTitles[step - 1].label}</CardTitle>
                  <CardDescription>Complete each step to launch your custom store</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {renderStep()}

                  <div className="flex items-center justify-between gap-4 pt-4 border-t">
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (step === 2 && selectedCategory) {
                          setSelectedCategory("");
                          setProductSearch("");
                        } else {
                          setStep(s => Math.max(1, s - 1));
                        }
                      }}
                      disabled={step === 1}
                      data-testid="button-prev-step"
                    >
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Back
                    </Button>
                    {step < 4 ? (
                      <Button
                        onClick={() => setStep(s => Math.min(4, s + 1))}
                        disabled={!canProceed()}
                        data-testid="button-next-step"
                      >
                        Next
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    ) : (
                      <Button 
                        onClick={handleSubmit} 
                        disabled={createStoreMutation.isPending}
                        data-testid="button-submit-store"
                      >
                        {createStoreMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Creating Store...
                          </>
                        ) : (
                          "Submit Store Request"
                        )}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div>
              <Card className="sticky top-20">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    How It Works
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">1</span>
                    </div>
                    <div>
                      <div className="font-medium text-sm">Create Your Store</div>
                      <div className="text-xs text-muted-foreground">Choose products and set your prices</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">2</span>
                    </div>
                    <div>
                      <div className="font-medium text-sm">Share the Link</div>
                      <div className="text-xs text-muted-foreground">Send your store URL to customers</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">3</span>
                    </div>
                    <div>
                      <div className="font-medium text-sm">Collect Orders</div>
                      <div className="text-xs text-muted-foreground">Customers order until your closing date</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">4</span>
                    </div>
                    <div>
                      <div className="font-medium text-sm">We Handle the Rest</div>
                      <div className="text-xs text-muted-foreground">Printing, packing, and shipping</div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">Perfect For</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">Sports Teams</Badge>
                      <Badge variant="secondary">Schools</Badge>
                      <Badge variant="secondary">Churches</Badge>
                      <Badge variant="secondary">Fundraisers</Badge>
                      <Badge variant="secondary">Events</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
