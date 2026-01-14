import { useState, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Trash2, Send, Search, Package, Palette, DollarSign } from "lucide-react";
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
  productId: string | null;
  supplierStyleId: string | null;
  productName: string;
  color: string;
  availableColors: string[];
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
  description: string;
}

interface Fee {
  id: string;
  name: string;
  description: string;
  quantity: number;
  amount: number;
  isTaxed: boolean;
}

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', 'Other'];
const IMPRINT_LOCATIONS = ['Front', 'Back', 'Left Chest', 'Right Chest', 'Left Sleeve', 'Right Sleeve'];

export default function CreateQuote() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Quote header fields
  const [nickname, setNickname] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerOrganization, setCustomerOrganization] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [productionNotes, setProductionNotes] = useState("");
  
  // Line items
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { 
      id: crypto.randomUUID(), 
      productId: null,
      supplierStyleId: null,
      productName: "",
      color: "",
      availableColors: [],
      description: "",
      sizeQuantities: {},
      unitPrice: 0,
      imprints: []
    }
  ]);
  
  // Fees
  const [fees, setFees] = useState<Fee[]>([]);
  
  // Product search state
  const [searchOpen, setSearchOpen] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch all products for autocomplete
  const { data: productsData } = useQuery<{ products: SupplierProduct[] }>({
    queryKey: ["/api/catalog/products"],
    staleTime: 0,
  });

  const products = productsData?.products || [];

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products.slice(0, 20);
    const query = searchQuery.toLowerCase();
    return products.filter(p => 
      p.styleName?.toLowerCase().includes(query) ||
      p.brandName?.toLowerCase().includes(query)
    ).slice(0, 20);
  }, [products, searchQuery]);

  // Add line item
  const addLineItem = () => {
    setLineItems([...lineItems, { 
      id: crypto.randomUUID(), 
      productId: null,
      supplierStyleId: null,
      productName: "",
      color: "",
      availableColors: [],
      description: "",
      sizeQuantities: {},
      unitPrice: 0,
      imprints: []
    }]);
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
            unitPrice: price,
            description: `${product.brandName} ${product.styleName}`,
            availableColors: [], // Will be populated below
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
          // Extract unique colors
          const uniqueColors = Array.from(new Set(data.products.map((p: SSProductData) => p.colorName))) as string[];
          setLineItems(prev => prev.map(item => 
            item.id === lineItemId 
              ? { ...item, availableColors: uniqueColors as string[] }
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
          description: "" 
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
  const getImprintCost = (imprint: Imprint, quantity: number): number => {
    if (quantity === 0) return 0;
    
    switch (imprint.method) {
      case 'screen': {
        // Screen print: cost per piece based on colors × quantity
        const costPerPiece = calculateScreenPrintCostPerPiece(imprint.colors, quantity);
        return costPerPiece * quantity;
      }
      case 'dtf': {
        // DTF: gang sheet pricing based on artwork size × quantity
        const { customerCost } = calculateDTFCost(imprint.artworkWidth, imprint.artworkHeight, quantity);
        return customerCost;
      }
      case 'embroidery': {
        // Embroidery: cost per piece based on stitch count × quantity
        const stitchCount = imprint.stitchCount * 1000; // Convert from thousands
        const costPerPiece = calculateEmbroideryCostPerPiece(stitchCount, quantity);
        return costPerPiece * quantity;
      }
      default:
        return 0;
    }
  };

  // Calculate total imprint costs for a line item
  const getLineItemImprintCost = (item: LineItem): number => {
    const qty = Object.values(item.sizeQuantities).reduce((sum, q) => sum + q, 0);
    return item.imprints.reduce((sum, imprint) => sum + getImprintCost(imprint, qty), 0);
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

  // Create quote mutation
  const createQuote = useMutation({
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
          productName: item.productName,
          color: item.color,
          description: item.description,
          sizeQuantities: item.sizeQuantities,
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
        totalPrice: subTotal,
        sendEmail
      };

      const res = await apiRequest("POST", "/api/admin/quotes", orderData);
      return res.json();
    },
    onSuccess: (data, sendEmail) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: "Quote Created",
        description: sendEmail 
          ? `Quote ${data.order?.orderNumber} created and sent to ${customerEmail}`
          : `Quote ${data.order?.orderNumber} created successfully`,
      });
      setLocation("/admin/orders");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create quote. Please try again.",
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
        <h1 className="text-2xl font-bold">New Quote</h1>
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
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <CardTitle className="text-lg">Line Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {lineItems.map((item, index) => (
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
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.unitPrice.toFixed(2)}
                      onChange={(e) => updateLineItem(item.id, "unitPrice", parseFloat(e.target.value) || 0)}
                      className="pl-7"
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
                  {STANDARD_SIZES.map(size => (
                    <div key={size} className="flex flex-col items-center gap-1">
                      <span className="text-xs font-medium text-muted-foreground">{size}</span>
                      <Input
                        type="number"
                        min="0"
                        value={item.sizeQuantities[size] || ""}
                        onChange={(e) => updateSizeQuantity(item.id, size, parseInt(e.target.value) || 0)}
                        className="w-14 text-center h-8 text-sm"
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
                    const impCost = getImprintCost(imprint, qty);
                    return (
                    <div key={imprint.id} className="flex flex-wrap items-center gap-2 p-2 bg-background rounded">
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
                          <Input
                            type="number"
                            min="1"
                            max="6"
                            value={imprint.colors}
                            onChange={(e) => updateImprint(item.id, imprint.id, "colors", parseInt(e.target.value) || 1)}
                            className="w-14 h-8"
                            data-testid={`input-colors-${imprint.id}`}
                          />
                          <span className="text-xs text-muted-foreground">colors</span>
                        </>
                      )}
                      {imprint.method === 'dtf' && (
                        <>
                          <Input
                            type="number"
                            min="1"
                            max="22"
                            step="0.5"
                            value={imprint.artworkWidth}
                            onChange={(e) => updateImprint(item.id, imprint.id, "artworkWidth", parseFloat(e.target.value) || 1)}
                            className="w-14 h-8"
                            data-testid={`input-width-${imprint.id}`}
                          />
                          <span className="text-xs text-muted-foreground">×</span>
                          <Input
                            type="number"
                            min="1"
                            max="22"
                            step="0.5"
                            value={imprint.artworkHeight}
                            onChange={(e) => updateImprint(item.id, imprint.id, "artworkHeight", parseFloat(e.target.value) || 1)}
                            className="w-14 h-8"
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
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          <Button variant="outline" onClick={addLineItem} className="w-full" data-testid="button-add-line-item">
            <Plus className="h-4 w-4 mr-2" />
            Line Item
          </Button>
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
                      type="number"
                      min="1"
                      value={fee.quantity}
                      onChange={(e) => updateFee(fee.id, "quantity", parseInt(e.target.value) || 1)}
                      data-testid={`input-fee-qty-${fee.id}`}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={fee.amount}
                      onChange={(e) => updateFee(fee.id, "amount", parseFloat(e.target.value) || 0)}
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
              <div className="flex justify-between font-bold text-lg">
                <span>Sub Total</span>
                <span>${subTotal.toFixed(2)}</span>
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
            onClick={() => createQuote.mutate(false)}
            disabled={!isValid || createQuote.isPending}
            data-testid="button-save"
          >
            Save
          </Button>
          <Button
            onClick={() => createQuote.mutate(true)}
            disabled={!isValid || createQuote.isPending}
            data-testid="button-save-finish"
          >
            <Send className="h-4 w-4 mr-2" />
            Save & Send
          </Button>
        </div>
      </div>
    </div>
  );
}
