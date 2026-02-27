import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import SEOHead from "@/components/SEOHead";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import Footer from "@/components/Footer";
import { 
  Package, 
  ClipboardList, 
  Clock, 
  CheckCircle2, 
  Truck, 
  FileText,
  User,
  LogOut,
  Loader2
} from "lucide-react";
import { format } from "date-fns";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof Package }> = {
  quote: { label: "Quote Requested", variant: "outline", icon: FileText },
  pending_payment: { label: "Pending Payment", variant: "secondary", icon: Clock },
  paid: { label: "Paid", variant: "default", icon: CheckCircle2 },
  pending_proof: { label: "Creating Proof", variant: "secondary", icon: ClipboardList },
  proof_sent: { label: "Proof Sent", variant: "secondary", icon: FileText },
  proof_approved: { label: "Proof Approved", variant: "default", icon: CheckCircle2 },
  in_production: { label: "In Production", variant: "default", icon: Package },
  shipped: { label: "Shipped", variant: "default", icon: Truck },
  delivered: { label: "Delivered", variant: "default", icon: CheckCircle2 },
};

interface WholesaleOrder {
  id: string;
  orderNumber: string;
  status: string;
  garmentStyle: string;
  quantity: number;
  totalPrice: string;
  createdAt: string;
  organizationName?: string;
}

export default function Dashboard() {
  const { user, logout, isLoading: authLoading } = useAuth();

  const { data: ordersData, isLoading: ordersLoading } = useQuery<{ success: boolean; orders: WholesaleOrder[] }>({
    queryKey: ["/api/my-orders"],
    enabled: !!user,
  });

  const orders = ordersData?.orders || [];

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <main className="flex-1 flex items-center justify-center">
          <Card className="max-w-md w-full mx-4">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                Please sign in to view your order dashboard
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Link href="/auth">
                <Button data-testid="link-signin">Sign In</Button>
              </Link>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="My Account" description="View your order history, track current orders, and manage your Neighborhood Print Shop account." />
      <main className="flex-1">
        <div className="bg-muted/30 py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-dashboard-title">
                  My Dashboard
                </h1>
                <p className="text-muted-foreground">
                  Welcome back, {user.firstName || user.username}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4" />
                  {user.email}
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={logout}
                  data-testid="button-logout"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid gap-6 md:grid-cols-3 mb-8">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Orders</CardDescription>
                <CardTitle className="text-3xl">{orders.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Orders</CardDescription>
                <CardTitle className="text-3xl">
                  {orders.filter(o => !["delivered", "quote"].includes(o.status)).length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Completed</CardDescription>
                <CardTitle className="text-3xl">
                  {orders.filter(o => o.status === "delivered").length}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Order History
              </CardTitle>
              <CardDescription>
                Track your wholesale orders and their status
              </CardDescription>
            </CardHeader>
            <CardContent>
              {ordersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : orders.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium text-lg mb-2">No orders yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Start your first wholesale order to see it here
                  </p>
                  <Link href="/wholesale">
                    <Button data-testid="link-start-order">Start an Order</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const config = statusConfig[order.status] || statusConfig.quote;
                    const StatusIcon = config.icon;
                    return (
                      <div key={order.id} className="border rounded-lg p-4">
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-medium" data-testid={`text-order-number-${order.orderNumber}`}>
                                #{order.orderNumber}
                              </span>
                              <Badge variant={config.variant}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {config.label}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {order.garmentStyle} × {order.quantity}
                              {order.organizationName && ` · ${order.organizationName}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Ordered {format(new Date(order.createdAt), "MMM d, yyyy")}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-lg">
                              ${parseFloat(order.totalPrice).toFixed(2)}
                            </p>
                            <Link href={`/track-order?order=${order.orderNumber}`}>
                              <Button variant="ghost" size="sm" data-testid={`button-track-${order.orderNumber}`}>
                                View Details
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
