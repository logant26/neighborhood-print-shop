import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { CheckCircle, Package, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Footer from "@/components/Footer";
import { trackPurchase } from "@/lib/pixel";

const CART_STORAGE_KEY = "nps_cart";

export default function ShopSuccess() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const sessionId = params.get("session_id");
  const [isClearing, setIsClearing] = useState(true);

  useEffect(() => {
    const cart = localStorage.getItem(CART_STORAGE_KEY);
    let purchaseValue = 0;
    let numItems = 0;
    
    if (cart) {
      try {
        const items = JSON.parse(cart);
        purchaseValue = items.reduce((sum: number, item: { price: number; quantity: number }) => 
          sum + item.price * item.quantity, 0);
        numItems = items.reduce((sum: number, item: { quantity: number }) => 
          sum + item.quantity, 0);
      } catch (e) {}
    }
    
    if (purchaseValue > 0) {
      trackPurchase({
        value: purchaseValue,
        num_items: numItems,
      });
    }
    
    localStorage.removeItem(CART_STORAGE_KEY);
    setIsClearing(false);
  }, []);

  if (isClearing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <div className="mx-auto mb-4">
              <CheckCircle className="h-16 w-16 text-green-500" />
            </div>
            <CardTitle className="text-2xl">Order Confirmed!</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Thank you for your purchase! We've received your order and will begin processing it right away.
            </p>

            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center justify-center gap-2 text-sm">
                <Package className="h-4 w-4" />
                <span>You'll receive a confirmation email shortly</span>
              </div>
            </div>

            {sessionId && (
              <p className="text-xs text-muted-foreground">
                Reference: {sessionId.slice(0, 20)}...
              </p>
            )}

            <div className="flex flex-col gap-2 pt-4">
              <Button asChild>
                <Link href="/shop">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Continue Shopping
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/">
                  Return Home
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
