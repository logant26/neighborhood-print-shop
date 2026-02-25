import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { 
  Package, 
  DollarSign, 
  Clock, 
  ArrowRight, 
  Plus, 
  FileText, 
  Truck, 
  AlertCircle,
  CheckCircle2,
  Timer,
  TrendingUp,
  Calendar,
  Mail,
  Palette,
  Send,
  ShoppingCart
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { WholesaleOrder } from "@shared/schema";

interface StatsResponse {
  success: boolean;
  stats: {
    totalOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    ordersThisMonth: number;
    revenueThisMonth: number;
  };
}

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

const statusConfig: Record<string, { label: string; color: string; icon: typeof Package; priority: number }> = {
  quote: { label: "Quote", color: "bg-yellow-500", icon: FileText, priority: 1 },
  pending_payment: { label: "Pending Payment", color: "bg-amber-500", icon: DollarSign, priority: 2 },
  paid: { label: "Paid", color: "bg-green-500", icon: CheckCircle2, priority: 3 },
  pending_proof: { label: "Needs Proof", color: "bg-blue-500", icon: Palette, priority: 4 },
  proof_sent: { label: "Proof Sent", color: "bg-purple-500", icon: Send, priority: 5 },
  proof_approved: { label: "Approved", color: "bg-emerald-500", icon: CheckCircle2, priority: 6 },
  in_production: { label: "In Production", color: "bg-orange-500", icon: Timer, priority: 7 },
  shipped: { label: "Shipped", color: "bg-cyan-500", icon: Truck, priority: 8 },
  delivered: { label: "Delivered", color: "bg-green-600", icon: CheckCircle2, priority: 9 },
  cancelled: { label: "Cancelled", color: "bg-red-500", icon: AlertCircle, priority: 10 },
};

function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(num);
}

function formatDate(date: string | Date | null): string {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatRelativeTime(date: string | Date | null): string {
  if (!date) return "N/A";
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return formatDate(date);
}

function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  isLoading,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: typeof Package;
  trend?: { value: number; isPositive: boolean };
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-7 sm:h-8 w-20 sm:w-24" />
        ) : (
          <>
            <div className="text-xl sm:text-2xl font-bold truncate" data-testid={`stat-${title.toLowerCase().replace(/\s+/g, "-")}`}>
              {value}
            </div>
            {(subtitle || trend) && (
              <div className="flex items-center gap-2 mt-1">
                {trend && (
                  <span className={`text-xs font-medium ${trend.isPositive ? "text-green-600" : "text-red-600"}`}>
                    {trend.isPositive ? "+" : ""}{trend.value}%
                  </span>
                )}
                {subtitle && (
                  <span className="text-xs text-muted-foreground">{subtitle}</span>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function QuickActionTile({
  icon: Icon,
  label,
  href,
  isPrimary = false,
}: {
  icon: typeof Package;
  label: string;
  href: string;
  isPrimary?: boolean;
}) {
  return (
    <Link href={href}>
      <Card className={`hover-elevate cursor-pointer ${isPrimary ? "bg-primary text-primary-foreground" : ""}`} data-testid={`tile-quick-${label.toLowerCase().replace(/\s+/g, "-")}`}>
        <CardContent className="flex flex-col items-center justify-center gap-2 p-4">
          <Icon className="h-5 w-5" />
          <span className="text-xs font-medium text-center">{label}</span>
        </CardContent>
      </Card>
    </Link>
  );
}

function ProductionPipelineCard({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const statusCounts = orders.reduce((acc, order) => {
    acc[order.status] = (acc[order.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const activeStatuses = ["quote", "pending_payment", "paid", "pending_proof", "proof_sent", "proof_approved", "in_production", "shipped"];
  const total = activeStatuses.reduce((sum, status) => sum + (statusCounts[status] || 0), 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Production Pipeline</CardTitle>
            <CardDescription>Orders by status</CardDescription>
          </div>
          <Link href="/admin/orders">
            <Button variant="ghost" size="sm" data-testid="link-pipeline-view-all">
              View All
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : total === 0 ? (
          <div className="py-6 text-center text-muted-foreground text-sm">
            No active orders in pipeline
          </div>
        ) : (
          <div className="space-y-3">
            {activeStatuses.map((status) => {
              const count = statusCounts[status] || 0;
              if (count === 0) return null;
              const config = statusConfig[status];
              const percentage = Math.round((count / total) * 100);
              
              return (
                <div key={status} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className={`h-2 w-2 rounded-full ${config.color}`} />
                      <span className="font-medium">{config.label}</span>
                    </div>
                    <span className="text-muted-foreground">{count}</span>
                  </div>
                  <Progress value={percentage} className="h-1.5" />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ActionItemsCard({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const actionItems = orders.filter(order => 
    ["quote", "pending_proof", "proof_approved"].includes(order.status)
  ).slice(0, 5);

  const getActionText = (status: string) => {
    switch (status) {
      case "quote": return "Send quote to customer";
      case "pending_proof": return "Create and send proof";
      case "proof_approved": return "Start production";
      default: return "Review order";
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Action Items</CardTitle>
            <CardDescription>Orders needing attention</CardDescription>
          </div>
          <Badge variant="secondary" className="font-mono">
            {actionItems.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : actionItems.length === 0 ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="h-8 w-8 mx-auto text-green-500 mb-2" />
            <p className="text-sm text-muted-foreground">All caught up!</p>
          </div>
        ) : (
          <ScrollArea className="h-[200px]">
            <div className="space-y-2">
              {actionItems.map((order) => {
                const config = statusConfig[order.status];
                return (
                  <Link key={order.id} href={`/admin/orders?id=${order.id}`}>
                    <div className="flex items-center gap-3 p-2 rounded-md hover-elevate cursor-pointer" data-testid={`action-item-${order.id}`}>
                      <div className={`h-8 w-8 rounded-full ${config.color} bg-opacity-20 flex items-center justify-center shrink-0`}>
                        <config.icon className={`h-4 w-4 ${config.color.replace('bg-', 'text-')}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{order.nickname || order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground truncate">{getActionText(order.status)}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function RecentOrdersCard({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const recentOrders = orders.slice(0, 5);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Recent Orders</CardTitle>
            <CardDescription>Latest activity</CardDescription>
          </div>
          <Link href="/admin/orders">
            <Button variant="ghost" size="sm" data-testid="link-recent-view-all">
              View All
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            No orders yet
          </div>
        ) : (
          <ScrollArea className="h-[280px]">
            <div className="space-y-2">
              {recentOrders.map((order) => {
                const config = statusConfig[order.status] || statusConfig.quote;
                return (
                  <Link key={order.id} href={`/admin/orders?id=${order.id}`}>
                    <div className="flex items-center justify-between gap-3 p-3 rounded-md border hover-elevate cursor-pointer" data-testid={`recent-order-${order.id}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-2 w-2 rounded-full ${config.color} shrink-0`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{order.nickname || order.orderNumber}</p>
                          <p className="text-xs text-muted-foreground truncate">{order.contactName}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-medium">{formatCurrency(order.totalPrice)}</p>
                        <p className="text-xs text-muted-foreground">{formatRelativeTime(order.createdAt)}</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function InProductionCard({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const inProductionOrders = orders
    .filter(order => ["in_production", "proof_approved", "paid"].includes(order.status))
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
    .slice(0, 5);

  const getDaysInStatus = (createdAt: string | Date | null) => {
    if (!createdAt) return 0;
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now.getTime() - created.getTime();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">In Progress</CardTitle>
            <CardDescription>Active production orders</CardDescription>
          </div>
          <Link href="/admin/calendar">
            <Button variant="ghost" size="sm" data-testid="link-production-calendar">
              <Calendar className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : inProductionOrders.length === 0 ? (
          <div className="py-6 text-center text-muted-foreground text-sm">
            No orders in production
          </div>
        ) : (
          <ScrollArea className="h-[200px]">
            <div className="space-y-2">
              {inProductionOrders.map((order) => {
                const daysOld = getDaysInStatus(order.createdAt);
                const config = statusConfig[order.status] || statusConfig.quote;
                
                return (
                  <Link key={order.id} href={`/admin/orders?id=${order.id}`}>
                    <div className="flex items-center justify-between gap-3 p-2 rounded-md hover-elevate cursor-pointer" data-testid={`production-${order.id}`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`h-2 w-2 rounded-full ${config.color} shrink-0`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{order.nickname || order.orderNumber}</p>
                          <p className="text-xs text-muted-foreground truncate">{order.contactName}</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {daysOld === 0 ? "Today" : `${daysOld}d`}
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { data: statsData, isLoading: statsLoading } = useQuery<StatsResponse>({
    queryKey: ["/api/admin/analytics/stats"],
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const stats = statsData?.stats;
  const orders = ordersData?.orders || [];
  
  const avgOrderValue = stats && stats.totalOrders > 0 
    ? stats.totalRevenue / stats.totalOrders 
    : 0;

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold">Dashboard</h2>
          <p className="text-sm text-muted-foreground">Welcome back! Here's what's happening.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/create-quote">
            <Button data-testid="button-new-quote">
              <Plus className="h-4 w-4 mr-2" />
              New Quote
            </Button>
          </Link>
        </div>
      </div>

      <Card className="bg-muted/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <QuickActionTile icon={Plus} label="New Quote" href="/admin/create-quote" isPrimary />
            <QuickActionTile icon={Package} label="Orders" href="/admin/orders" />
            <QuickActionTile icon={Calendar} label="Calendar" href="/admin/calendar" />
            <QuickActionTile icon={ShoppingCart} label="Catalog" href="/admin/catalog" />
            <QuickActionTile icon={Mail} label="Messages" href="/admin/messages" />
            <QuickActionTile icon={TrendingUp} label="Analytics" href="/admin/analytics" />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Orders"
          value={stats?.totalOrders?.toString() || "0"}
          subtitle="all time"
          icon={Package}
          isLoading={statsLoading}
        />
        <StatsCard
          title="Total Revenue"
          value={stats ? formatCurrency(stats.totalRevenue) : "$0.00"}
          subtitle="all time"
          icon={DollarSign}
          isLoading={statsLoading}
        />
        <StatsCard
          title="Pending Orders"
          value={stats?.pendingOrders?.toString() || "0"}
          subtitle="need attention"
          icon={Clock}
          isLoading={statsLoading}
        />
        <StatsCard
          title="Avg Order Value"
          value={formatCurrency(avgOrderValue)}
          icon={TrendingUp}
          isLoading={statsLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <ProductionPipelineCard orders={orders} isLoading={ordersLoading} />
          <RecentOrdersCard orders={orders} isLoading={ordersLoading} />
        </div>
        <div className="space-y-4">
          <ActionItemsCard orders={orders} isLoading={ordersLoading} />
          <InProductionCard orders={orders} isLoading={ordersLoading} />
        </div>
      </div>
    </div>
  );
}
