import { useState, useEffect, useCallback } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import Navbar from "@/components/Navbar";
import CartSidebar from "@/components/CartSidebar";
import Home from "@/pages/home";
import Shop from "@/pages/shop";
import ShopSuccess from "@/pages/shop-success";
import Wholesale from "@/pages/wholesale";
import CustomStores from "@/pages/custom-stores";
import About from "@/pages/about";
import Contact from "@/pages/contact";
import OrderTracking from "@/pages/order-tracking";
import OrderConfirmation from "@/pages/order-confirmation";
import Blog from "@/pages/blog";
import BlogPost from "@/pages/blog-post";
import AuthPage from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import NotFound from "@/pages/not-found";
import AdminLayout from "@/pages/admin/AdminLayout";
import SupportBubble from "@/components/SupportBubble";
import Services from "@/pages/services";
import FAQ from "@/pages/faq";
import Shipping from "@/pages/shipping";
import Returns from "@/pages/returns";
import SizeGuide from "@/pages/size-guide";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import ProofApproval from "@/pages/ProofApproval";
import ApproveQuote from "@/pages/ApproveQuote";
import Mission from "@/pages/mission";
import StorePage from "@/pages/store-page";
import PaymentComplete from "@/pages/payment-complete";

// Cart storage key - must match shop.tsx
const CART_STORAGE_KEY = "nps_cart";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  size: string;
  color: string;
  imageUrl?: string;
}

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

function Router({ onAddToCart }: { onAddToCart: () => void }) {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/shop">
        <Shop onAddToCart={onAddToCart} />
      </Route>
      <Route path="/shop/success" component={ShopSuccess} />
      <Route path="/wholesale" component={Wholesale} />
      <Route path="/custom-stores" component={CustomStores} />
      <Route path="/about" component={About} />
      <Route path="/contact" component={Contact} />
      <Route path="/track-order" component={OrderTracking} />
      <Route path="/order-confirmation/:orderNumber" component={OrderConfirmation} />
      <Route path="/blog" component={Blog} />
      <Route path="/blog/:slug" component={BlogPost} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/services/:type" component={Services} />
      <Route path="/services">
        {() => {
          window.location.href = "/services/screen-printing";
          return null;
        }}
      </Route>
      <Route path="/faq" component={FAQ} />
      <Route path="/shipping" component={Shipping} />
      <Route path="/returns" component={Returns} />
      <Route path="/size-guide" component={SizeGuide} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route path="/mission" component={Mission} />
      <Route path="/proof/:token" component={ProofApproval} />
      <Route path="/approve/quote/:token" component={ApproveQuote} />
      <Route path="/payment-complete" component={PaymentComplete} />
      <Route path="/store/:slug/success" component={StorePage} />
      <Route path="/store/:slug" component={StorePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(getStoredCart);

  const isAdminRoute = location.startsWith("/admin");

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    saveCart(cartItems);
  }, [cartItems]);

  // Listen for storage events (when Shop page updates cart)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) {
        setCartItems(getStoredCart());
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Periodically sync from localStorage to catch same-tab updates from Shop
  useEffect(() => {
    const interval = setInterval(() => {
      const stored = getStoredCart();
      setCartItems(prev => {
        if (JSON.stringify(prev) !== JSON.stringify(stored)) {
          return stored;
        }
        return prev;
      });
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateQuantity = (id: number, quantity: number) => {
    setCartItems(items => items.map(item => 
      item.id === id ? { ...item, quantity } : item
    ));
  };

  const handleRemoveItem = (id: number) => {
    setCartItems(items => items.filter(item => item.id !== id));
  };

  const handleAddToCart = useCallback(() => {
    // Refresh from localStorage and open cart
    setCartItems(getStoredCart());
    setCartOpen(true);
  }, []);

  if (isAdminRoute) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <TooltipProvider>
            <AdminLayout />
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <div className="min-h-screen bg-background">
            <Navbar
              cartItemCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              onCartClick={() => setCartOpen(true)}
            />
            <Router onAddToCart={handleAddToCart} />
            <CartSidebar
              isOpen={cartOpen}
              onClose={() => setCartOpen(false)}
              items={cartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
            />
            <SupportBubble />
          </div>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
