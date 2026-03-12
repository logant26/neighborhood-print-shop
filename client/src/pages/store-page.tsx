import { useState, useEffect, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import SEOHead from "@/components/SEOHead";
import type { CustomStore, CustomStoreProduct } from "@shared/schema";
import {
  ShoppingCart, Minus, Plus, Trash2, Clock, Target,
  CheckCircle, XCircle, Loader2, Package, Calendar
} from "lucide-react";
import { EmbeddedPayment } from "@/components/EmbeddedPayment";

interface StoreCartItem {
  productId: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  imageUrl?: string | null;
}

interface StoreResponse {
  success: boolean;
  store: CustomStore;
  products: CustomStoreProduct[];
}

const SIZES = ["S", "M", "L", "XL", "2XL", "3XL"];

function getCountdown(endDate: Date) {
  const now = new Date();
  const diff = endDate.getTime() - now.getTime();
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return { days, hours, minutes };
}

function getProductImageSrc(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  return imageUrl.startsWith("http") ? imageUrl : `https://www.ssactivewear.com/${imageUrl}`;
}

function getImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("http") ? url : `/api/uploads/${url}`;
}

interface TemplateProps {
  store: CustomStore;
  products: CustomStoreProduct[];
  isStoreOpen: boolean;
  primaryColor: string;
  secondaryColor: string;
  countdown: { days: number; hours: number; minutes: number } | null;
  fundraisingGoal: number;
  amountRaised: number;
  fundraisingProgress: number;
  cart: StoreCartItem[];
  cartCount: number;
  cartTotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  selectedSizes: Record<string, string>;
  setSelectedSizes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  selectedColors: Record<string, string>;
  setSelectedColors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  quantities: Record<string, number>;
  setQuantities: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  addToCart: (product: CustomStoreProduct) => void;
  updateCartQuantity: (index: number, newQty: number) => void;
  removeCartItem: (index: number) => void;
  customerName: string;
  setCustomerName: (name: string) => void;
  customerEmail: string;
  setCustomerEmail: (email: string) => void;
  handleCheckout: () => void;
  checkoutPending: boolean;
}

function StoreStatusBar({ store, isStoreOpen, countdown, primaryColor }: {
  store: CustomStore;
  isStoreOpen: boolean;
  countdown: { days: number; hours: number; minutes: number } | null;
  primaryColor: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {isStoreOpen ? (
        <Badge
          className="no-default-hover-elevate no-default-active-elevate"
          style={{ backgroundColor: primaryColor, color: "#fff" }}
          data-testid="badge-store-open"
        >
          <CheckCircle className="h-3 w-3 mr-1" /> Open
        </Badge>
      ) : (
        <Badge variant="secondary" data-testid="badge-store-closed">
          <XCircle className="h-3 w-3 mr-1" /> Closed
        </Badge>
      )}
      {store.endDate && (
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <span data-testid="text-store-end-date">
            {isStoreOpen ? "Closes" : "Closed"} {new Date(store.endDate).toLocaleDateString()}
          </span>
        </div>
      )}
      {isStoreOpen && countdown && (
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span data-testid="text-countdown">
            {countdown.days}d {countdown.hours}h {countdown.minutes}m remaining
          </span>
        </div>
      )}
    </div>
  );
}

function FundraisingProgressBar({ fundraisingGoal, amountRaised, fundraisingProgress, primaryColor }: {
  fundraisingGoal: number;
  amountRaised: number;
  fundraisingProgress: number;
  primaryColor: string;
}) {
  if (fundraisingGoal <= 0) return null;
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4" style={{ color: primaryColor }} />
            <span className="font-medium text-sm">Fundraising Goal</span>
          </div>
          <span className="text-sm text-muted-foreground" data-testid="text-fundraising-amount">
            ${amountRaised.toFixed(2)} of ${fundraisingGoal.toFixed(2)}
          </span>
        </div>
        <Progress value={fundraisingProgress} className="h-2" data-testid="progress-fundraising" />
        <p className="text-xs text-muted-foreground text-right" data-testid="text-fundraising-percent">
          {fundraisingProgress.toFixed(0)}% reached
        </p>
      </CardContent>
    </Card>
  );
}

function StoreClosedNotice({ store }: { store: CustomStore }) {
  return (
    <Card>
      <CardContent className="p-6 text-center space-y-2">
        <XCircle className="h-8 w-8 mx-auto text-muted-foreground" />
        <h3 className="font-semibold" data-testid="text-store-closed-message">This store is currently closed</h3>
        <p className="text-sm text-muted-foreground">
          {store.status === "fulfilled"
            ? "All orders have been fulfilled. Thank you for your support!"
            : store.status === "closed"
              ? "The ordering window has ended. Orders are being processed."
              : "This store is not currently accepting orders."}
        </p>
      </CardContent>
    </Card>
  );
}

function SizeQuantitySelector({ product, selectedSizes, setSelectedSizes, selectedColors, setSelectedColors, quantities, setQuantities }: {
  product: CustomStoreProduct;
  selectedSizes: Record<string, string>;
  setSelectedSizes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  selectedColors: Record<string, string>;
  setSelectedColors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  quantities: Record<string, number>;
  setQuantities: React.Dispatch<React.SetStateAction<Record<string, number>>>;
}) {
  const hasColors = product.colors && product.colors.length > 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Label className="text-xs">Size</Label>
          <Select
            value={selectedSizes[product.id] || "M"}
            onValueChange={(val) => setSelectedSizes((prev) => ({ ...prev, [product.id]: val }))}
          >
            <SelectTrigger data-testid={`select-size-${product.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(product.sizes && product.sizes.length > 0 ? product.sizes : SIZES).map((size) => (
                <SelectItem key={size} value={size}>{size}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasColors && (
          <div className="flex-1">
            <Label className="text-xs">Color</Label>
            <Select
              value={selectedColors[product.id] || product.colors![0]}
              onValueChange={(val) => setSelectedColors((prev) => ({ ...prev, [product.id]: val }))}
            >
              <SelectTrigger data-testid={`select-color-${product.id}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {product.colors!.map((color) => (
                  <SelectItem key={color} value={color}>{color}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="w-20">
          <Label className="text-xs">Qty</Label>
          <div className="flex items-center border rounded-md">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: Math.max(1, (prev[product.id] || 1) - 1) }))}
              data-testid={`button-qty-minus-${product.id}`}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span className="flex-1 text-center text-sm" data-testid={`text-qty-${product.id}`}>
              {quantities[product.id] || 1}
            </span>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: (prev[product.id] || 1) + 1 }))}
              data-testid={`button-qty-plus-${product.id}`}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CartSheet({ cart, cartCount, cartTotal, cartOpen, setCartOpen, primaryColor, updateCartQuantity, removeCartItem, customerName, setCustomerName, customerEmail, setCustomerEmail, handleCheckout, checkoutPending }: {
  cart: StoreCartItem[];
  cartCount: number;
  cartTotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  primaryColor: string;
  updateCartQuantity: (index: number, newQty: number) => void;
  removeCartItem: (index: number) => void;
  customerName: string;
  setCustomerName: (name: string) => void;
  customerEmail: string;
  setCustomerEmail: (email: string) => void;
  handleCheckout: () => void;
  checkoutPending: boolean;
}) {
  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent className="flex flex-col" data-testid="sheet-store-cart">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Your Cart ({cartCount})
          </SheetTitle>
        </SheetHeader>
        {cart.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-muted-foreground" data-testid="text-empty-cart">Your cart is empty</p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto space-y-3 py-4">
              {cart.map((item, index) => {
                const imgSrc = getProductImageSrc(item.imageUrl);
                return (
                  <div
                    key={`${item.productId}-${item.size}-${index}`}
                    className="flex gap-3 p-3 rounded-md border"
                    data-testid={`cart-item-${index}`}
                  >
                    {imgSrc ? (
                      <img src={imgSrc} alt={item.productName} className="h-14 w-14 object-contain rounded-md bg-muted" />
                    ) : (
                      <div className="h-14 w-14 rounded-md bg-muted flex items-center justify-center">
                        <Package className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        Size: {item.size}{item.color ? ` / ${item.color}` : ""}
                      </p>
                      <p className="text-sm font-semibold" style={{ color: primaryColor }}>
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Button size="icon" variant="ghost" onClick={() => removeCartItem(index)} data-testid={`button-remove-cart-${index}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" onClick={() => updateCartQuantity(index, item.quantity - 1)} disabled={item.quantity <= 1} data-testid={`button-cart-minus-${index}`}>
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="text-sm w-5 text-center">{item.quantity}</span>
                        <Button size="icon" variant="ghost" onClick={() => updateCartQuantity(index, item.quantity + 1)} data-testid={`button-cart-plus-${index}`}>
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <Separator />
            <div className="space-y-3 pt-3">
              <div className="flex justify-between text-sm font-semibold">
                <span>Total</span>
                <span data-testid="text-cart-total">${cartTotal.toFixed(2)}</span>
              </div>
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label htmlFor="checkout-name" className="text-xs">Name</Label>
                  <Input id="checkout-name" placeholder="Your name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} data-testid="input-checkout-name" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="checkout-email" className="text-xs">Email</Label>
                  <Input id="checkout-email" type="email" placeholder="your@email.com" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} data-testid="input-checkout-email" />
                </div>
              </div>
              <Button
                className="w-full"
                style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }}
                onClick={handleCheckout}
                disabled={checkoutPending || cart.length === 0}
                data-testid="button-checkout"
              >
                {checkoutPending ? (
                  <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Processing...</>
                ) : (
                  <>Checkout - ${cartTotal.toFixed(2)}</>
                )}
              </Button>
              <p className="text-xs text-center text-muted-foreground" data-testid="text-fulfillment-notice-cart">
                Orders will be fulfilled after the store closes
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ClassicTemplate(props: TemplateProps) {
  const { store, products, isStoreOpen, primaryColor, countdown, fundraisingGoal, amountRaised, fundraisingProgress, cartCount, setCartOpen, selectedSizes, setSelectedSizes, selectedColors, setSelectedColors, quantities, setQuantities, addToCart } = props;
  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={`${store.name} | Neighborhood Print Shop`}
        description={store.description || `Shop custom merchandise from ${store.name}`}
      />
      {store.bannerUrl && (
        <div className="relative h-48 sm:h-64 w-full overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-black/60 z-10" />
          <img
            src={getImageUrl(store.bannerUrl)!}
            alt={`${store.name} banner`}
            className="w-full h-full object-cover"
            data-testid="img-store-banner"
          />
          <div className="absolute bottom-4 left-4 z-20 flex items-end gap-4">
            {store.logoUrl && (
              <img
                src={getImageUrl(store.logoUrl)!}
                alt={`${store.name} logo`}
                className="h-16 w-16 sm:h-20 sm:w-20 object-contain rounded-md border-2 border-white bg-white"
                data-testid="img-store-logo"
              />
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white" data-testid="text-store-name">{store.name}</h1>
              {store.description && (
                <p className="text-white/80 text-sm sm:text-base mt-1" data-testid="text-store-description">{store.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {!store.bannerUrl && (
          <div className="flex items-center gap-4 flex-wrap">
            {store.logoUrl && (
              <img src={getImageUrl(store.logoUrl)!} alt={`${store.name} logo`} className="h-16 w-16 object-contain rounded-md border" data-testid="img-store-logo" />
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold" data-testid="text-store-name">{store.name}</h1>
              {store.description && <p className="text-muted-foreground mt-1" data-testid="text-store-description">{store.description}</p>}
            </div>
          </div>
        )}
        <StoreStatusBar store={store} isStoreOpen={isStoreOpen} countdown={countdown} primaryColor={primaryColor} />
        <FundraisingProgressBar fundraisingGoal={fundraisingGoal} amountRaised={amountRaised} fundraisingProgress={fundraisingProgress} primaryColor={primaryColor} />
        {!isStoreOpen && <StoreClosedNotice store={store} />}
        {isStoreOpen && (
          <div className="flex items-center justify-between gap-2 p-3 rounded-md border bg-muted/30">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Package className="h-4 w-4" />
              <span data-testid="text-fulfillment-notice">Orders will be fulfilled after the store closes</span>
            </div>
            <Button variant="outline" onClick={() => setCartOpen(true)} className="relative" data-testid="button-open-cart">
              <ShoppingCart className="h-4 w-4 mr-1" />
              Cart
              {cartCount > 0 && (
                <Badge className="ml-1.5 no-default-hover-elevate no-default-active-elevate" style={{ backgroundColor: primaryColor, color: "#fff" }} data-testid="badge-cart-count">
                  {cartCount}
                </Badge>
              )}
            </Button>
          </div>
        )}
        {products.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Package className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground" data-testid="text-no-products">No products available yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => {
              const imgSrc = getProductImageSrc(product.imageUrl);
              const price = parseFloat(product.sellingPrice);
              return (
                <Card key={product.id} data-testid={`card-product-${product.id}`}>
                  <CardContent className="p-4 space-y-3">
                    {imgSrc ? (
                      <div className="aspect-square bg-muted rounded-md overflow-hidden">
                        <img src={imgSrc} alt={product.productName} className="w-full h-full object-contain" data-testid={`img-product-${product.id}`} />
                      </div>
                    ) : (
                      <div className="aspect-square bg-muted rounded-md flex items-center justify-center">
                        <Package className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-semibold text-sm" data-testid={`text-product-name-${product.id}`}>{product.productName}</h3>
                      {product.productDescription && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{product.productDescription}</p>}
                      <p className="text-lg font-bold mt-1" style={{ color: primaryColor }} data-testid={`text-product-price-${product.id}`}>${price.toFixed(2)}</p>
                    </div>
                    {isStoreOpen && (
                      <div className="space-y-2">
                        <SizeQuantitySelector product={product} selectedSizes={selectedSizes} setSelectedSizes={setSelectedSizes} selectedColors={selectedColors} setSelectedColors={setSelectedColors} quantities={quantities} setQuantities={setQuantities} />
                        <Button className="w-full" style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }} onClick={() => addToCart(product)} data-testid={`button-add-to-cart-${product.id}`}>
                          <ShoppingCart className="h-4 w-4 mr-1" /> Add to Cart
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      <CartSheet {...props} />
    </div>
  );
}

function ModernTemplate(props: TemplateProps) {
  const { store, products, isStoreOpen, primaryColor, countdown, fundraisingGoal, amountRaised, fundraisingProgress, cart, cartCount, cartTotal, cartOpen, setCartOpen, selectedSizes, setSelectedSizes, selectedColors, setSelectedColors, quantities, setQuantities, addToCart, customerName, setCustomerName, customerEmail, setCustomerEmail, handleCheckout, checkoutPending } = props;
  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={`${store.name} | Neighborhood Print Shop`}
        description={store.description || `Shop custom merchandise from ${store.name}`}
      />
      <div className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between gap-4 h-14">
          <div className="flex items-center gap-3">
            {store.logoUrl && (
              <img src={getImageUrl(store.logoUrl)!} alt={`${store.name} logo`} className="h-8 w-8 object-contain rounded-md" data-testid="img-store-logo" />
            )}
            <h1 className="font-semibold text-lg truncate" data-testid="text-store-name">{store.name}</h1>
          </div>
          <Button variant="outline" onClick={() => setCartOpen(true)} data-testid="button-open-cart">
            <ShoppingCart className="h-4 w-4 mr-1" />
            Cart
            {cartCount > 0 && (
              <Badge className="ml-1.5 no-default-hover-elevate no-default-active-elevate" style={{ backgroundColor: primaryColor, color: "#fff" }} data-testid="badge-cart-count">
                {cartCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {store.bannerUrl && (
        <div className="relative h-[200px] w-full overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-black/50 z-10" />
          <img src={getImageUrl(store.bannerUrl)!} alt={`${store.name} banner`} className="w-full h-full object-cover" data-testid="img-store-banner" />
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex gap-8">
          <aside className="hidden md:block w-64 flex-shrink-0 space-y-5">
            {store.description && (
              <div>
                <p className="text-sm text-muted-foreground" data-testid="text-store-description">{store.description}</p>
              </div>
            )}
            <Separator />
            <StoreStatusBar store={store} isStoreOpen={isStoreOpen} countdown={countdown} primaryColor={primaryColor} />
            <FundraisingProgressBar fundraisingGoal={fundraisingGoal} amountRaised={amountRaised} fundraisingProgress={fundraisingProgress} primaryColor={primaryColor} />
            {!isStoreOpen && <StoreClosedNotice store={store} />}
            {isStoreOpen && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground p-3 rounded-md border bg-muted/30">
                <Package className="h-4 w-4 flex-shrink-0" />
                <span data-testid="text-fulfillment-notice">Orders fulfilled after store closes</span>
              </div>
            )}
          </aside>

          <main className="flex-1 min-w-0 space-y-4">
            <div className="md:hidden space-y-4">
              {store.description && !store.bannerUrl && (
                <p className="text-sm text-muted-foreground" data-testid="text-store-description-mobile">{store.description}</p>
              )}
              <StoreStatusBar store={store} isStoreOpen={isStoreOpen} countdown={countdown} primaryColor={primaryColor} />
              <FundraisingProgressBar fundraisingGoal={fundraisingGoal} amountRaised={amountRaised} fundraisingProgress={fundraisingProgress} primaryColor={primaryColor} />
              {!isStoreOpen && <StoreClosedNotice store={store} />}
            </div>

            {products.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Package className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground" data-testid="text-no-products">No products available yet.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {products.map((product) => {
                  const imgSrc = getProductImageSrc(product.imageUrl);
                  const price = parseFloat(product.sellingPrice);
                  return (
                    <Card key={product.id} data-testid={`card-product-${product.id}`}>
                      <CardContent className="p-4">
                        <div className="flex flex-col sm:flex-row gap-4">
                          <div className="sm:w-40 sm:h-40 flex-shrink-0">
                            {imgSrc ? (
                              <div className="aspect-square bg-muted rounded-md overflow-hidden">
                                <img src={imgSrc} alt={product.productName} className="w-full h-full object-contain" data-testid={`img-product-${product.id}`} />
                              </div>
                            ) : (
                              <div className="aspect-square bg-muted rounded-md flex items-center justify-center">
                                <Package className="h-10 w-10 text-muted-foreground" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-4 justify-between">
                            <div className="flex-1">
                              <h3 className="font-semibold" data-testid={`text-product-name-${product.id}`}>{product.productName}</h3>
                              {product.productDescription && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{product.productDescription}</p>}
                              <p className="text-xl font-bold mt-2" style={{ color: primaryColor }} data-testid={`text-product-price-${product.id}`}>${price.toFixed(2)}</p>
                            </div>
                            {isStoreOpen && (
                              <div className="sm:w-52 flex-shrink-0 space-y-2">
                                <SizeQuantitySelector product={product} selectedSizes={selectedSizes} setSelectedSizes={setSelectedSizes} selectedColors={selectedColors} setSelectedColors={setSelectedColors} quantities={quantities} setQuantities={setQuantities} />
                                <Button className="w-full" style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }} onClick={() => addToCart(product)} data-testid={`button-add-to-cart-${product.id}`}>
                                  <ShoppingCart className="h-4 w-4 mr-1" /> Add to Cart
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>

      {isStoreOpen && cartCount > 0 && (
        <div className="fixed bottom-4 right-4 z-40">
          <Card className="shadow-lg">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-4">
                <div className="text-sm">
                  <span className="font-medium">{cartCount} item{cartCount !== 1 ? "s" : ""}</span>
                  <span className="mx-1 text-muted-foreground">-</span>
                  <span className="font-bold" style={{ color: primaryColor }} data-testid="text-sticky-cart-total">${cartTotal.toFixed(2)}</span>
                </div>
                <Button style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }} onClick={() => setCartOpen(true)} data-testid="button-sticky-cart">
                  <ShoppingCart className="h-4 w-4 mr-1" /> View Cart
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <CartSheet
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartTotal}
        cartOpen={cartOpen}
        setCartOpen={setCartOpen}
        primaryColor={primaryColor}
        updateCartQuantity={props.updateCartQuantity}
        removeCartItem={props.removeCartItem}
        customerName={customerName}
        setCustomerName={setCustomerName}
        customerEmail={customerEmail}
        setCustomerEmail={setCustomerEmail}
        handleCheckout={handleCheckout}
        checkoutPending={checkoutPending}
      />
    </div>
  );
}

function BoldTemplate(props: TemplateProps) {
  const { store, products, isStoreOpen, primaryColor, secondaryColor, countdown, fundraisingGoal, amountRaised, fundraisingProgress, cartCount, setCartOpen, selectedSizes, setSelectedSizes, selectedColors, setSelectedColors, quantities, setQuantities, addToCart } = props;
  const bannerSrc = getImageUrl(store.bannerUrl);
  const logoSrc = getImageUrl(store.logoUrl);

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={`${store.name} | Neighborhood Print Shop`}
        description={store.description || `Shop custom merchandise from ${store.name}`}
      />

      <div className="relative" style={{ minHeight: "60vh" }}>
        {bannerSrc ? (
          <img src={bannerSrc} alt={`${store.name} banner`} className="absolute inset-0 w-full h-full object-cover" data-testid="img-store-banner" />
        ) : (
          <div className="absolute inset-0" style={{ backgroundColor: secondaryColor }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black/80 z-10" />

        <div className="relative z-20 flex flex-col items-center justify-center text-center px-6 py-16" style={{ minHeight: "60vh" }}>
          {logoSrc && (
            <img src={logoSrc} alt={`${store.name} logo`} className="h-24 w-24 object-contain rounded-md border-2 border-white bg-white mb-6" data-testid="img-store-logo" />
          )}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight" data-testid="text-store-name">{store.name}</h1>
          {store.description && (
            <p className="text-white/80 text-lg sm:text-xl mt-4 max-w-2xl" data-testid="text-store-description">{store.description}</p>
          )}

          {isStoreOpen && countdown && (
            <div className="mt-8 flex items-center gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-white" data-testid="text-countdown-days">{countdown.days}</div>
                <div className="text-xs text-white/70 uppercase tracking-wide">Days</div>
              </div>
              <div className="text-2xl text-white/50">:</div>
              <div className="text-center">
                <div className="text-3xl font-bold text-white" data-testid="text-countdown-hours">{countdown.hours}</div>
                <div className="text-xs text-white/70 uppercase tracking-wide">Hours</div>
              </div>
              <div className="text-2xl text-white/50">:</div>
              <div className="text-center">
                <div className="text-3xl font-bold text-white" data-testid="text-countdown-minutes">{countdown.minutes}</div>
                <div className="text-xs text-white/70 uppercase tracking-wide">Min</div>
              </div>
            </div>
          )}

          <div className="mt-6">
            {isStoreOpen ? (
              <Badge className="no-default-hover-elevate no-default-active-elevate text-sm px-4 py-1" style={{ backgroundColor: primaryColor, color: "#fff" }} data-testid="badge-store-open">
                <CheckCircle className="h-4 w-4 mr-1.5" /> Store Open
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-sm px-4 py-1" data-testid="badge-store-closed">
                <XCircle className="h-4 w-4 mr-1.5" /> Store Closed
              </Badge>
            )}
          </div>

          {store.endDate && (
            <p className="text-white/60 text-sm mt-3" data-testid="text-store-end-date">
              {isStoreOpen ? "Closes" : "Closed"} {new Date(store.endDate).toLocaleDateString()}
            </p>
          )}

          {isStoreOpen && (
            <Button
              variant="outline"
              className="mt-6 bg-white/10 backdrop-blur border-white/30 text-white"
              onClick={() => setCartOpen(true)}
              data-testid="button-open-cart"
            >
              <ShoppingCart className="h-4 w-4 mr-1" />
              Cart
              {cartCount > 0 && (
                <Badge className="ml-1.5 no-default-hover-elevate no-default-active-elevate" style={{ backgroundColor: primaryColor, color: "#fff" }} data-testid="badge-cart-count">
                  {cartCount}
                </Badge>
              )}
            </Button>
          )}
        </div>
      </div>

      {fundraisingGoal > 0 && (
        <div className="w-full px-4 py-4" style={{ backgroundColor: `${primaryColor}10` }}>
          <div className="max-w-4xl mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5" style={{ color: primaryColor }} />
                <span className="font-semibold">Fundraising Goal</span>
              </div>
              <span className="text-sm font-medium" data-testid="text-fundraising-amount">
                ${amountRaised.toFixed(2)} of ${fundraisingGoal.toFixed(2)}
              </span>
            </div>
            <Progress value={fundraisingProgress} className="h-3" data-testid="progress-fundraising" />
            <p className="text-sm text-muted-foreground text-right" data-testid="text-fundraising-percent">
              {fundraisingProgress.toFixed(0)}% reached
            </p>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 -mt-16 relative z-30 pb-8 space-y-6">
        {!isStoreOpen && <StoreClosedNotice store={store} />}

        {products.length === 0 ? (
          <Card className="shadow-lg">
            <CardContent className="p-8 text-center">
              <Package className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground" data-testid="text-no-products">No products available yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const imgSrc = getProductImageSrc(product.imageUrl);
              const price = parseFloat(product.sellingPrice);
              return (
                <Card key={product.id} className="shadow-lg" data-testid={`card-product-${product.id}`}>
                  <CardContent className="p-5 space-y-4">
                    {imgSrc ? (
                      <div className="aspect-square bg-muted rounded-md overflow-hidden">
                        <img src={imgSrc} alt={product.productName} className="w-full h-full object-contain" data-testid={`img-product-${product.id}`} />
                      </div>
                    ) : (
                      <div className="aspect-square bg-muted rounded-md flex items-center justify-center">
                        <Package className="h-14 w-14 text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-base" data-testid={`text-product-name-${product.id}`}>{product.productName}</h3>
                      {product.productDescription && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{product.productDescription}</p>}
                      <p className="text-2xl font-extrabold mt-2" style={{ color: primaryColor }} data-testid={`text-product-price-${product.id}`}>${price.toFixed(2)}</p>
                    </div>
                    {isStoreOpen && (
                      <div className="space-y-3">
                        <SizeQuantitySelector product={product} selectedSizes={selectedSizes} setSelectedSizes={setSelectedSizes} selectedColors={selectedColors} setSelectedColors={setSelectedColors} quantities={quantities} setQuantities={setQuantities} />
                        <Button className="w-full" style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }} onClick={() => addToCart(product)} data-testid={`button-add-to-cart-${product.id}`}>
                          <ShoppingCart className="h-4 w-4 mr-1" /> Add to Cart
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {isStoreOpen && (
          <div className="rounded-md p-4 text-center" style={{ backgroundColor: primaryColor, color: "#fff" }}>
            <div className="flex items-center justify-center gap-2">
              <Package className="h-4 w-4" />
              <span className="text-sm font-medium" data-testid="text-fulfillment-notice">Orders will be fulfilled after the store closes</span>
            </div>
          </div>
        )}
      </div>

      <CartSheet {...props} />
    </div>
  );
}

export default function StorePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [cart, setCart] = useState<StoreCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentState, setPaymentState] = useState<{
    open: boolean; clientSecret: string | null; amount: number; description: string; orderNumber: string;
  }>({ open: false, clientSecret: null, amount: 0, description: "", orderNumber: "" });
  const [countdown, setCountdown] = useState<{ days: number; hours: number; minutes: number } | null>(null);

  const { data, isLoading, error } = useQuery<StoreResponse>({
    queryKey: ["/api/stores", slug],
  });

  useQuery({
    queryKey: ["/api/stores", slug, "check-status"],
    queryFn: async () => {
      const res = await fetch(`/api/stores/${slug}/check-status`);
      return res.json();
    },
    enabled: !!slug,
    staleTime: 60000,
  });

  const searchParams = new URLSearchParams(window.location.search);
  const isSuccessRoute = window.location.pathname.endsWith("/success");
  const paymentSuccess = searchParams.get("payment") === "success" || isSuccessRoute;
  const sessionId = searchParams.get("session_id");

  useQuery({
    queryKey: ["/api/stores", slug, "verify-payment", sessionId],
    queryFn: async () => {
      const res = await fetch(`/api/stores/${slug}/verify-payment?session_id=${sessionId}`);
      return res.json();
    },
    enabled: !!paymentSuccess && !!sessionId,
    staleTime: Infinity,
  });

  const store = data?.store;
  const products = data?.products || [];

  useEffect(() => {
    if (!store?.endDate) return;
    const endDate = new Date(store.endDate);
    setCountdown(getCountdown(endDate));
    const interval = setInterval(() => {
      const c = getCountdown(endDate);
      setCountdown(c);
    }, 60000);
    return () => clearInterval(interval);
  }, [store?.endDate]);

  const isStoreOpen = useMemo(() => {
    if (!store) return false;
    if (store.status !== "active") return false;
    if (store.endDate && new Date(store.endDate) < new Date()) return false;
    return true;
  }, [store]);

  const primaryColor = store?.primaryColor || "#2563eb";
  const secondaryColor = store?.secondaryColor || "#1e40af";

  const addToCart = (product: CustomStoreProduct) => {
    const size = selectedSizes[product.id] || "M";
    const color = (product.colors && product.colors.length > 0) 
      ? (selectedColors[product.id] || product.colors[0]) 
      : "";
    const qty = quantities[product.id] || 1;
    const price = parseFloat(product.sellingPrice);
    const existingIdx = cart.findIndex((item) => item.productId === product.id && item.size === size && item.color === color);
    if (existingIdx >= 0) {
      setCart((prev) => prev.map((item, i) => i === existingIdx ? { ...item, quantity: item.quantity + qty } : item));
    } else {
      setCart((prev) => [...prev, { productId: product.id, productName: product.productName, size, color, quantity: qty, price, imageUrl: product.imageUrl }]);
    }
    const colorLabel = color ? ` / ${color}` : "";
    toast({ title: "Added to cart", description: `${product.productName} (${size}${colorLabel}) x${qty}` });
    setCartOpen(true);
  };

  const updateCartQuantity = (index: number, newQty: number) => {
    if (newQty < 1) return;
    setCart((prev) => prev.map((item, i) => (i === index ? { ...item, quantity: newQty } : item)));
  };

  const removeCartItem = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/stores/${slug}/payment-intent`, {
        customerName,
        customerEmail,
        items: cart.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          price: item.price,
        })),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.clientSecret) {
        setPaymentState({
          open: true,
          clientSecret: data.clientSecret,
          amount: data.amount,
          description: data.description,
          orderNumber: data.orderNumber,
        });
        setCartOpen(false);
      } else {
        toast({ title: "Checkout failed", description: data.error || "Could not start checkout.", variant: "destructive" });
      }
    },
    onError: (err: Error) => {
      toast({ title: "Checkout failed", description: err.message, variant: "destructive" });
    },
  });

  const handleCheckout = () => {
    if (!customerName.trim() || !customerEmail.trim()) {
      toast({ title: "Missing info", description: "Please enter your name and email.", variant: "destructive" });
      return;
    }
    checkoutMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Skeleton className="h-48 w-full" />
        <div className="max-w-6xl mx-auto p-6 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-6 w-96" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="p-8 text-center space-y-4">
            <XCircle className="h-12 w-12 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-semibold" data-testid="text-store-not-found">Store Not Found</h2>
            <p className="text-muted-foreground">This store doesn't exist or is no longer available.</p>
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">Go Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (paymentSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <SEOHead title={`Order Confirmed - ${store.name}`} description="Your order has been placed successfully." />
        <Card className="max-w-md w-full mx-4">
          <CardContent className="p-8 text-center space-y-4">
            <CheckCircle className="h-12 w-12 mx-auto" style={{ color: primaryColor }} />
            <h2 className="text-xl font-semibold" data-testid="text-order-success">Order Confirmed</h2>
            <p className="text-muted-foreground">Thank you for your purchase! You'll receive a confirmation email shortly.</p>
            <p className="text-sm text-muted-foreground">
              Orders will be fulfilled after the store closes on{" "}
              {store.endDate ? new Date(store.endDate).toLocaleDateString() : "the closing date"}.
            </p>
            <Button
              onClick={() => { window.history.replaceState({}, "", `/store/${slug}`); window.location.reload(); }}
              style={{ backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }}
              data-testid="button-continue-shopping"
            >
              Continue Shopping
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const fundraisingGoal = store.fundraisingGoal ? parseFloat(store.fundraisingGoal) : 0;
  const amountRaised = store.amountRaised ? parseFloat(store.amountRaised) : 0;
  const fundraisingProgress = fundraisingGoal > 0 ? Math.min((amountRaised / fundraisingGoal) * 100, 100) : 0;

  const templateProps: TemplateProps = {
    store,
    products,
    isStoreOpen,
    primaryColor,
    secondaryColor,
    countdown,
    fundraisingGoal,
    amountRaised,
    fundraisingProgress,
    cart,
    cartCount,
    cartTotal,
    cartOpen,
    setCartOpen,
    selectedSizes,
    setSelectedSizes,
    selectedColors,
    setSelectedColors,
    quantities,
    setQuantities,
    addToCart,
    updateCartQuantity,
    removeCartItem,
    customerName,
    setCustomerName,
    customerEmail,
    setCustomerEmail,
    handleCheckout,
    checkoutPending: checkoutMutation.isPending,
  };

  const template = (store as any).template || "classic";

  const templateEl = (() => {
    switch (template) {
      case "modern": return <ModernTemplate {...templateProps} />;
      case "bold":   return <BoldTemplate {...templateProps} />;
      default:       return <ClassicTemplate {...templateProps} />;
    }
  })();

  return (
    <>
      {templateEl}
      <EmbeddedPayment
        open={paymentState.open}
        onClose={() => setPaymentState(s => ({ ...s, open: false }))}
        onSuccess={() => {
          setPaymentState(s => ({ ...s, open: false }));
          setCart([]);
          toast({
            title: "Order placed!",
            description: `Order ${paymentState.orderNumber} confirmed. Check your email for details.`,
          });
        }}
        clientSecret={paymentState.clientSecret}
        amount={paymentState.amount}
        description={paymentState.description}
        title="Complete Your Order"
      />
    </>
  );
}
