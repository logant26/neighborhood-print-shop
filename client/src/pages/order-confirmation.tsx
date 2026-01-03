import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Package, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import type { WholesaleOrder } from "@shared/schema";

export default function OrderConfirmation() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [location] = useLocation();
  const isPaymentSuccess = location.includes("payment=success");

  const { data, isLoading } = useQuery<{ success: boolean; order: WholesaleOrder } | null>({
    queryKey: ["/api/wholesale/orders/lookup", orderNumber],
    queryFn: async () => {
      if (!orderNumber) return null;
      const res = await fetch(`/api/wholesale/orders/lookup?orderNumber=${encodeURIComponent(orderNumber)}`);
      const result = await res.json();
      if (!res.ok || !result.success) {
        return null;
      }
      return result;
    },
    enabled: !!orderNumber,
    retry: false,
  });

  const order = data?.order;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-center">
          <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="py-12 text-center">
            <h3 className="text-lg font-semibold mb-2">Order Not Found</h3>
            <p className="text-muted-foreground mb-4">
              We couldn't find this order. Please check your order number.
            </p>
            <Link href="/track-order">
              <Button>Track Another Order</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-2xl mx-auto py-12 px-4">
        <div className="text-center mb-8">
          {isPaymentSuccess ? (
            <>
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 mx-auto mb-4 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <h1 className="text-3xl font-bold mb-2">Payment Successful</h1>
              <p className="text-muted-foreground">
                Thank you for your payment. Your order is being processed.
              </p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-primary/10 mx-auto mb-4 flex items-center justify-center">
                <Package className="w-8 h-8 text-primary" />
              </div>
              <h1 className="text-3xl font-bold mb-2">Order Confirmed</h1>
              <p className="text-muted-foreground">
                Your order has been received. We'll be in touch soon.
              </p>
            </>
          )}
        </div>

        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <CardTitle data-testid="text-order-number">Order {order.orderNumber}</CardTitle>
                <CardDescription>
                  Placed on {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "Unknown"}
                </CardDescription>
              </div>
              <Badge variant="secondary" data-testid="badge-status">
                {order.status.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Product</p>
                <p className="font-medium">{order.garmentStyle}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Color</p>
                <p className="font-medium">{order.garmentColor}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Quantity</p>
                <p className="font-medium">{order.quantity} items</p>
              </div>
              <div>
                <p className="text-muted-foreground">Total</p>
                <p className="font-medium" data-testid="text-total">${parseFloat(order.totalPrice).toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">What's Next?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold text-primary">1</span>
                </div>
                <div>
                  <p className="font-medium">Order Review</p>
                  <p className="text-sm text-muted-foreground">
                    Our team will review your order and prepare a digital proof of your design.
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold">2</span>
                </div>
                <div>
                  <p className="font-medium">Proof Approval</p>
                  <p className="text-sm text-muted-foreground">
                    You'll receive a proof to approve before we begin production.
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold">3</span>
                </div>
                <div>
                  <p className="font-medium">Production & Shipping</p>
                  <p className="text-sm text-muted-foreground">
                    Once approved, we'll produce your order and ship it to you.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row gap-4">
          <Link href={`/track-order?order=${order.orderNumber}`} className="flex-1">
            <Button className="w-full" data-testid="button-track-order">
              Track Your Order
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
          <Link href="/" className="flex-1">
            <Button variant="outline" className="w-full" data-testid="button-back-home">
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
