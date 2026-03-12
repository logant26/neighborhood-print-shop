import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ShoppingCart, Shirt, X, Minus, Plus, Trash2, CreditCard, ChevronRight, Info, Palette, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { RetailProduct } from "@shared/schema";
import SEOHead from "@/components/SEOHead";
import { EmbeddedPayment } from "@/components/EmbeddedPayment";

interface RetailProductsResponse {
  success: boolean;
  products: RetailProduct[];
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  imageUrl?: string;
}

interface ShopProps {
  onAddToCart?: () => void;
}

const CART_STORAGE_KEY = "nps_cart";

function getStoredCart(): CartItem[] {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveCart(cart: CartItem[]) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

export default function Shop({ onAddToCart }: ShopProps) {
  const { toast } = useToast();
  const [selectedProduct, setSelectedProduct] = useState<RetailProduct | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [paymentState, setPaymentState] = useState<{
    open: boolean; clientSecret: string | null; amount: number; description: string;
  }>({ open: false, clientSecret: null, amount: 0, description: "" });
  const colorSectionRef = useRef<HTMLDivElement>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCart(getStoredCart());
  }, []);

  useEffect(() => {
    if (selectedProduct) {
      setTimeout(() => {
        const targetRef = colorSectionRef.current || sizeSectionRef.current;
        if (targetRef) {
          targetRef.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 150);
    }
  }, [selectedProduct]);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const { data, isLoading } = useQuery<RetailProductsResponse>({
    queryKey: ["/api/retail/products"],
  });

  const products = data?.products?.filter(p => p.inStock) || [];

  const checkoutMutation = useMutation({
    mutationFn: async (items: CartItem[]) => {
      const response = await apiRequest("POST", "/api/retail/payment-intent", { items });
      return response.json();
    },
    onSuccess: (data) => {
      setIsCheckingOut(false);
      if (data.clientSecret) {
        setPaymentState({ open: true, clientSecret: data.clientSecret, amount: data.amount, description: data.description });
        setShowCart(false);
      } else {
        toast({ title: "Checkout Error", description: data.error || "Could not start checkout.", variant: "destructive" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Checkout Failed", description: error.message, variant: "destructive" });
      setIsCheckingOut(false);
    },
  });

  const openProductModal = (product: RetailProduct) => {
    setSelectedProduct(product);
    setSelectedSize(product.sizes?.[0] || "");
    setSelectedColor(product.colors?.[0] || "");
    setQuantity(1);
  };

  const closeProductModal = () => {
    setSelectedProduct(null);
    setSelectedSize("");
    setSelectedColor("");
    setQuantity(1);
  };

  const addToCart = () => {
    if (!selectedProduct || !selectedSize) {
      toast({ title: "Please select a size", variant: "destructive" });
      return;
    }

    const productIdNum = parseInt(selectedProduct.id, 10) || Date.now();
    const existingIndex = cart.findIndex(
      item => item.id === productIdNum && item.size === selectedSize && item.color === selectedColor
    );

    let newCart: CartItem[];
    if (existingIndex >= 0) {
      newCart = [...cart];
      newCart[existingIndex].quantity += quantity;
    } else {
      const hasColors = selectedProduct.colors && selectedProduct.colors.length > 0;
      newCart = [...cart, {
        id: productIdNum,
        name: selectedProduct.name,
        price: Number(selectedProduct.price),
        size: selectedSize,
        color: hasColors ? selectedColor : "",
        quantity,
        imageUrl: selectedProduct.imageUrl || undefined,
      }];
    }
    
    // Save to localStorage immediately before updating state and notifying parent
    saveCart(newCart);
    setCart(newCart);

    toast({ title: "Added to cart", description: `${selectedProduct.name} (${selectedSize}) x${quantity}` });
    closeProductModal();
    setShowCart(true);
    onAddToCart?.();
  };

  const updateCartQuantity = (index: number, delta: number) => {
    const newCart = [...cart];
    newCart[index].quantity += delta;
    if (newCart[index].quantity <= 0) {
      newCart.splice(index, 1);
    }
    saveCart(newCart);
    setCart(newCart);
  };

  const removeFromCart = (index: number) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    saveCart(newCart);
    setCart(newCart);
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    setIsCheckingOut(true);
    checkoutMutation.mutate(cart);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Shop Custom Apparel" description="Browse and purchase pre-designed custom apparel including t-shirts, hoodies, and more. Quality screen printed and embroidered products ready to order." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-shop-title">Shop Our Collection</h1>
                <p className="text-lg text-muted-foreground">
                  Browse our curated selection of pre-designed apparel, ready to ship.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => setShowCart(true)}
                className="relative"
                data-testid="button-view-cart"
              >
                <ShoppingCart className="h-5 w-5 mr-2" />
                Cart
                {cartCount > 0 && (
                  <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
                    {cartCount}
                  </Badge>
                )}
              </Button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-20">
              <Shirt className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Our retail collection is being curated. Check back soon for unique pre-designed apparel!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {products.map((product, index) => (
                <Card
                  key={product.id}
                  className="overflow-hidden cursor-pointer hover-elevate"
                  onClick={() => openProductModal(product)}
                  data-testid={`product-card-${product.id}`}
                >
                  <div className="aspect-square bg-muted relative overflow-hidden shimmer-bg">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        width={400}
                        height={400}
                        loading={index < 4 ? "eager" : "lazy"}
                        decoding="async"
                        className="w-full h-full object-cover transition-opacity duration-300"
                        onLoad={(e) => {
                          (e.target as HTMLImageElement).style.opacity = '1';
                          const parent = (e.target as HTMLImageElement).parentElement;
                          if (parent) parent.classList.remove('shimmer-bg');
                        }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                          const parent = (e.target as HTMLImageElement).parentElement;
                          if (parent) parent.classList.remove('shimmer-bg');
                        }}
                        ref={(img) => {
                          if (img?.complete && img.naturalWidth > 0) {
                            img.style.opacity = '1';
                            img.parentElement?.classList.remove('shimmer-bg');
                          }
                        }}
                        style={{ opacity: 0 }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Shirt className="h-16 w-16 text-muted-foreground" />
                      </div>
                    )}
                    {product.category && (
                      <Badge className="absolute top-3 left-3" variant="secondary">
                        {product.category}
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold mb-1 line-clamp-1">{product.name}</h3>
                    {product.description && (
                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                        {product.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 mb-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-7 gap-1"
                        onClick={(e) => { e.stopPropagation(); openProductModal(product); }}
                        data-testid={`button-colors-${product.id}`}
                      >
                        <Palette className="h-3 w-3" />
                        {product.colors?.length || 0} Colors
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-7 gap-1"
                        onClick={(e) => { e.stopPropagation(); openProductModal(product); }}
                        data-testid={`button-info-${product.id}`}
                      >
                        <Info className="h-3 w-3" />
                        Details
                      </Button>
                      <Button
                        size="sm"
                        className="text-xs h-7 gap-1"
                        onClick={(e) => { e.stopPropagation(); openProductModal(product); }}
                        data-testid={`button-buy-${product.id}`}
                      >
                        <ShoppingCart className="h-3 w-3" />
                        Buy
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-bold">
                        ${Number(product.price).toFixed(2)}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />

      {/* Product Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={() => closeProductModal()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedProduct && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedProduct.name}</DialogTitle>
              </DialogHeader>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="aspect-square bg-muted rounded-md overflow-hidden">
                  {selectedProduct.imageUrl ? (
                    <img
                      src={selectedProduct.imageUrl}
                      alt={selectedProduct.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Shirt className="h-20 w-20 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div>
                    <Badge variant="secondary">{selectedProduct.category}</Badge>
                    <p className="text-2xl font-bold mt-2">${Number(selectedProduct.price).toFixed(2)}</p>
                  </div>

                  {selectedProduct.description && (
                    <div>
                      <h4 className="font-medium mb-1">Description</h4>
                      <ul className="text-sm text-muted-foreground list-disc pl-4 space-y-1">
                        {selectedProduct.description
                          .split('\n')
                          .map((line: string) => line.trim())
                          .filter((line: string) => line.length > 0)
                          .map((line: string, index: number) => (
                            <li key={index}>{line}</li>
                          ))
                        }
                      </ul>
                    </div>
                  )}

                  {selectedProduct.colors && selectedProduct.colors.length > 0 ? (
                    <div ref={colorSectionRef}>
                      <h4 className="font-medium mb-2">Color</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedProduct.colors.map((color) => (
                          <Button
                            key={color}
                            size="sm"
                            variant={selectedColor === color ? "default" : "outline"}
                            onClick={() => setSelectedColor(color)}
                            className="gap-1"
                            data-testid={`button-color-${color}`}
                          >
                            {selectedColor === color && <Check className="h-3 w-3" />}
                            {color}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {selectedProduct.sizes && selectedProduct.sizes.length > 0 && (
                    <div ref={sizeSectionRef}>
                      <h4 className="font-medium mb-2">Size</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedProduct.sizes.map((size) => (
                          <Button
                            key={size}
                            size="sm"
                            variant={selectedSize === size ? "default" : "outline"}
                            onClick={() => setSelectedSize(size)}
                            className="min-w-12"
                            data-testid={`button-size-${size}`}
                          >
                            {size}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 className="font-medium mb-2">Quantity</h4>
                    <div className="flex items-center gap-3">
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        data-testid="button-decrease-quantity"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">{quantity}</span>
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => setQuantity(quantity + 1)}
                        data-testid="button-increase-quantity"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    size="lg"
                    onClick={addToCart}
                    disabled={!selectedSize}
                    data-testid="button-add-to-cart"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Add to Cart - ${(Number(selectedProduct.price) * quantity).toFixed(2)}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Cart Drawer */}
      <Dialog open={showCart} onOpenChange={setShowCart}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Your Cart ({cartCount} items)
            </DialogTitle>
          </DialogHeader>

          {cart.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Your cart is empty</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {cart.map((item, index) => (
                  <div key={`${item.id}-${item.size}-${item.color}`} className="p-3 border rounded-md">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 bg-muted rounded overflow-hidden flex-shrink-0">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Shirt className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.size}{item.color ? ` / ${item.color}` : ""}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => removeFromCart(index)}
                        data-testid={`button-cart-remove-${index}`}
                      >
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between mt-2 pl-15">
                      <div className="flex items-center gap-1 border rounded-md">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => updateCartQuantity(index, -1)}
                          data-testid={`button-cart-decrease-${index}`}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm">{item.quantity}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => updateCartQuantity(index, 1)}
                          data-testid={`button-cart-increase-${index}`}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <p className="text-sm font-semibold">${(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-medium">Total</span>
                  <span className="text-xl font-bold">${cartTotal.toFixed(2)}</span>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                  data-testid="button-checkout"
                >
                  {isCheckingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CreditCard className="h-4 w-4 mr-2" />
                  )}
                  Checkout
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <EmbeddedPayment
        open={paymentState.open}
        onClose={() => { setPaymentState(s => ({ ...s, open: false })); setIsCheckingOut(false); }}
        onSuccess={() => {
          setPaymentState(s => ({ ...s, open: false }));
          setCart([]);
          saveCart([]);
          toast({ title: "Payment successful!", description: "Thank you for your order. Check your email for confirmation." });
        }}
        clientSecret={paymentState.clientSecret}
        amount={paymentState.amount}
        description={paymentState.description}
        title="Complete Purchase"
      />
    </div>
  );
}
