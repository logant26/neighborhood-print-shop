import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Store, Calendar, DollarSign, Package, ArrowRight, ArrowLeft, 
  Check, Users, Clock, Shirt, Plus, Trash2, Settings, Loader2
} from "lucide-react";
import SEOHead from "@/components/SEOHead";

interface StoreProduct {
  id: number;
  name: string;
  basePrice: number;
  yourPrice: number;
  sizes: string[];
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
  });
  const [products, setProducts] = useState<StoreProduct[]>([
    { id: 1, name: "Gildan Heavy Cotton Tee", basePrice: 8.50, yourPrice: 15.00, sizes: ["S", "M", "L", "XL", "2XL"] },
  ]);

  const addProduct = () => {
    const newId = Math.max(...products.map(p => p.id), 0) + 1;
    setProducts([...products, { 
      id: newId, 
      name: "Select a product", 
      basePrice: 0, 
      yourPrice: 0, 
      sizes: ["S", "M", "L", "XL"] 
    }]);
  };

  const removeProduct = (id: number) => {
    if (products.length > 1) {
      setProducts(products.filter(p => p.id !== id));
    }
  };

  const updateProductPrice = (id: number, price: number) => {
    setProducts(products.map(p => p.id === id ? { ...p, yourPrice: price } : p));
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
        startDate: today.toISOString(),
        endDate: endDate.toISOString(),
        isActive: true,
      });
      
      const storeResult = await storeResponse.json();
      
      if (!storeResult.success || !storeResult.store) {
        throw new Error("Failed to create store");
      }
      
      for (const product of products) {
        await apiRequest("POST", `/api/stores/${storeResult.store.id}/products`, {
          productName: product.name,
          productDescription: `${product.name} - Sizes: ${product.sizes.join(", ")}`,
          baseCost: String(product.basePrice),
          sellingPrice: String(product.yourPrice),
          sizes: product.sizes,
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
      setStoreData({
        storeName: "",
        storeUrl: "",
        description: "",
        endDate: "",
        contactEmail: "",
        contactPhone: "",
      });
      setProducts([
        { id: 1, name: "Gildan Heavy Cotton Tee", basePrice: 8.50, yourPrice: 15.00, sizes: ["S", "M", "L", "XL", "2XL"] },
      ]);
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
      case 2: return products.length > 0;
      case 3: return products.every(p => p.yourPrice >= p.basePrice);
      case 4: return true;
      default: return false;
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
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
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Select Products</Label>
              <p className="text-sm text-muted-foreground mb-4">Choose the garments you want to offer in your store</p>
            </div>

            <div className="space-y-4">
              {products.map((product, index) => (
                <div key={product.id} className="flex items-center gap-4 p-4 border rounded-lg" data-testid={`product-row-${product.id}`}>
                  <div className="h-12 w-12 bg-muted rounded flex items-center justify-center flex-shrink-0">
                    <Shirt className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <select 
                      className="w-full p-2 border rounded-md bg-background"
                      value={product.name}
                      onChange={(e) => {
                        const selected = e.target.value;
                        const basePrices: Record<string, number> = {
                          "Gildan Heavy Cotton Tee": 8.50,
                          "Next Level Cotton Crew": 9.75,
                          "Bella+Canvas Unisex Jersey": 10.25,
                          "Gildan Heavy Blend Hoodie": 18.50,
                          "Champion Powerblend Hoodie": 26.00,
                        };
                        setProducts(products.map(p => 
                          p.id === product.id 
                            ? { ...p, name: selected, basePrice: basePrices[selected] || 0, yourPrice: (basePrices[selected] || 0) + 5 }
                            : p
                        ));
                      }}
                      data-testid={`select-product-${product.id}`}
                    >
                      <option value="Gildan Heavy Cotton Tee">Gildan Heavy Cotton Tee</option>
                      <option value="Next Level Cotton Crew">Next Level Cotton Crew</option>
                      <option value="Bella+Canvas Unisex Jersey">Bella+Canvas Unisex Jersey</option>
                      <option value="Gildan Heavy Blend Hoodie">Gildan Heavy Blend Hoodie</option>
                      <option value="Champion Powerblend Hoodie">Champion Powerblend Hoodie</option>
                    </select>
                    <div className="text-sm text-muted-foreground mt-1">
                      Base cost: ${product.basePrice.toFixed(2)} | Sizes: {product.sizes.join(", ")}
                    </div>
                  </div>
                  {products.length > 1 && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeProduct(product.id)}
                      data-testid={`button-remove-product-${product.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}

              <Button variant="outline" onClick={addProduct} className="w-full gap-2" data-testid="button-add-product">
                <Plus className="h-4 w-4" />
                Add Another Product
              </Button>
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
              {products.map((product) => (
                <div key={product.id} className="p-4 border rounded-lg space-y-3" data-testid={`pricing-row-${product.id}`}>
                  <div className="flex items-center gap-3">
                    <Shirt className="h-5 w-5 text-muted-foreground" />
                    <span className="font-medium">{product.name}</span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4 items-end">
                    <div>
                      <Label className="text-xs text-muted-foreground">Base Cost</Label>
                      <div className="text-lg font-semibold">${product.basePrice.toFixed(2)}</div>
                    </div>
                    <div>
                      <Label htmlFor={`price-${product.id}`} className="text-xs">Your Price</Label>
                      <Input
                        id={`price-${product.id}`}
                        type="number"
                        step="0.01"
                        min={product.basePrice}
                        value={product.yourPrice}
                        onChange={(e) => updateProductPrice(product.id, parseFloat(e.target.value) || 0)}
                        className="text-center"
                        data-testid={`input-price-${product.id}`}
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
                </div>
              ))}
            </div>

            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">How Pricing Works</span>
              </div>
              <p className="text-sm text-muted-foreground">
                You set the price your customers pay. We handle printing, packing, and shipping after 
                your store closes. Your profit is the difference between your price and the base cost.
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
                  <div>{storeData.storeName}</div>
                  <div className="text-muted-foreground">URL:</div>
                  <div>neighborhoodprintshop.com/store/{storeData.storeUrl}</div>
                  <div className="text-muted-foreground">Closes:</div>
                  <div>{storeData.endDate}</div>
                </div>
              </div>

              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Package className="h-4 w-4 text-primary" />
                  <span className="font-medium">Products ({products.length})</span>
                </div>
                <div className="space-y-2">
                  {products.map((product) => (
                    <div key={product.id} className="flex items-center justify-between text-sm">
                      <span>{product.name}</span>
                      <div className="flex items-center gap-4">
                        <span>${product.yourPrice.toFixed(2)}</span>
                        <Badge variant="secondary" className="text-xs">
                          +${(product.yourPrice - product.basePrice).toFixed(2)} profit
                        </Badge>
                      </div>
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
                      onClick={() => setStep(s => Math.max(1, s - 1))}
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
                      <div className="font-medium text-sm">We Fulfill</div>
                      <div className="text-xs text-muted-foreground">We print, pack, and ship everything</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">5</span>
                    </div>
                    <div>
                      <div className="font-medium text-sm">Get Paid</div>
                      <div className="text-xs text-muted-foreground">Receive your profits after fulfillment</div>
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
