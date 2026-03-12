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
  Palette,
  Send,
  ShoppingCart,
  KanbanSquare,
  AlertTriangle,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import type { WholesaleOrder } from "@shared/schema";
import { ORDER_STATUS_CONFIG } from "@shared/schema";

interface StatsResponse {
  success: boolean;
  stats: {
    totalOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    ordersThisMonth: number;
    revenueThisMonth: number;
    revenueThisWeek?: number;
  };
}

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num);
}

function formatDate(date: string | Date | null): string {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function daysUntil(date: string | Date | null): number | null {
  if (!date) return null;
  const diff = new Date(date).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

interface ActionItem {
  order: WholesaleOrder;
  urgency: "critical" | "warning" | "normal";
  label: string;
  sublabel?: string;
}

function getActionItems(orders: WholesaleOrder[]): ActionItem[] {
  const items: ActionItem[] = [];
  const now = new Date();

  for (const order of orders) {
    // Quotes not yet sent
    if (order.status === "quote") {
      items.push({ order, urgency: "normal", label: "Send quote to customer" });
    }
    // Quote sent but overdue (more than 7 days)
    if (order.status === "quote_sent") {
      const createdDaysAgo = Math.floor((now.getTime() - new Date(order.updatedAt || order.createdAt || 0).getTime()) / 86400000);
      if (createdDaysAgo >= 3) {
        items.push({ order, urgency: "warning", label: "Follow up — quote awaiting approval", sublabel: `Sent ${createdDaysAgo}d ago` });
      }
    }
    // Proofs waiting to be uploaded
    if (order.status === "pending_proof") {
      items.push({ order, urgency: "normal", label: "Create & send art proof" });
    }
    // Payments overdue (invoice_sent more than 7 days ago)
    if (order.status === "invoice_sent" || order.status === "pending_payment") {
      const sentDaysAgo = Math.floor((now.getTime() - new Date(order.updatedAt || order.createdAt || 0).getTime()) / 86400000);
      if (sentDaysAgo >= 7) {
        items.push({ order, urgency: "critical", label: "Payment overdue", sublabel: `Invoice sent ${sentDaysAgo}d ago` });
      } else {
        items.push({ order, urgency: "warning", label: "Awaiting payment", sublabel: `Invoice sent ${sentDaysAgo}d ago` });
      }
    }
    // Orders due within 7 days
    if (order.estimatedDelivery) {
      const daysLeft = daysUntil(order.estimatedDelivery);
      if (daysLeft !== null && daysLeft <= 7 && daysLeft >= 0 && !["delivered", "shipped", "cancelled"].includes(order.status)) {
        items.push({ order, urgency: daysLeft <= 2 ? "critical" : "warning", label: `Due in ${daysLeft === 0 ? "today" : `${daysLeft}d`}`, sublabel: `Delivery: ${formatDate(order.estimatedDelivery)}` });
      }
    }
  }

  // Sort: critical first, then warning, then normal
  const urgencyOrder = { critical: 0, warning: 1, normal: 2 };
  return items.sort((a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency]);
}

function ActionItemsSection({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const items = getActionItems(orders);
  const criticalCount = items.filter(i => i.urgency === "critical").length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-500" />
            <CardTitle className="text-base">Action Items</CardTitle>
            {criticalCount > 0 && (
              <Badge variant="destructive" className="text-xs">{criticalCount} urgent</Badge>
            )}
          </div>
          <Badge variant="secondary" className="font-mono">{items.length}</Badge>
        </div>
        <CardDescription>Needs your attention now</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-green-500 mb-2" />
            <p className="text-sm font-medium">All caught up!</p>
            <p className="text-xs text-muted-foreground mt-1">No items need attention right now.</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.slice(0, 8).map((item, idx) => {
              const urgencyColors = {
                critical: "border-l-red-500 bg-red-50 dark:bg-red-950/20",
                warning: "border-l-amber-500 bg-amber-50 dark:bg-amber-950/20",
                normal: "border-l-blue-400 bg-blue-50/50 dark:bg-blue-950/10",
              };
              const urgencyDot = { critical: "bg-red-500", warning: "bg-amber-500", normal: "bg-blue-400" };
              return (
                <Link key={`${item.order.id}-${idx}`} href={`/admin/orders?id=${item.order.id}`}>
                  <div className={`flex items-center gap-3 p-3 rounded-md border-l-4 cursor-pointer hover:opacity-90 transition-opacity ${urgencyColors[item.urgency]}`} data-testid={`action-item-${item.order.id}`}>
                    <div className={`h-2 w-2 rounded-full shrink-0 ${urgencyDot[item.urgency]}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.order.nickname || item.order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{item.label}{item.sublabel ? ` · ${item.sublabel}` : ""}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </div>
                </Link>
              );
            })}
            {items.length > 8 && (
              <Link href="/admin/orders">
                <p className="text-xs text-center text-muted-foreground pt-1 hover:text-foreground cursor-pointer">
                  +{items.length - 8} more items
                </p>
              </Link>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TodayProductionSection({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const production = orders.filter(o => o.status === "in_production");

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-cyan-500" />
            <CardTitle className="text-base">Today's Production</CardTitle>
          </div>
          <Link href="/admin/calendar">
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Calendar className="h-3.5 w-3.5" /> Calendar
            </Button>
          </Link>
        </div>
        <CardDescription>Orders currently in production</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : production.length === 0 ? (
          <div className="py-6 text-center text-muted-foreground text-sm">
            No orders currently in production
          </div>
        ) : (
          <div className="space-y-2">
            {production.map((order) => {
              const due = order.estimatedDelivery ? daysUntil(order.estimatedDelivery) : null;
              return (
                <Link key={order.id} href={`/admin/orders?id=${order.id}`}>
                  <div className="flex items-center justify-between gap-3 p-2 rounded-md border hover:bg-muted/50 cursor-pointer transition-colors" data-testid={`production-order-${order.id}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-2 w-2 rounded-full bg-cyan-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{order.nickname || order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground truncate">{order.contactName} · {order.quantity} pcs</p>
                      </div>
                    </div>
                    {due !== null && (
                      <Badge variant={due <= 2 ? "destructive" : due <= 5 ? "secondary" : "outline"} className="text-xs shrink-0">
                        {due === 0 ? "Due today" : due < 0 ? `${Math.abs(due)}d late` : `${due}d left`}
                      </Badge>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RevenueSection({ stats, isLoading }: { stats: StatsResponse["stats"] | undefined; isLoading: boolean }) {
  const thisWeek = stats?.revenueThisWeek ?? 0;
  const thisMonth = stats?.revenueThisMonth ?? 0;
  const total = stats?.totalRevenue ?? 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-green-500" />
          <CardTitle className="text-base">Revenue</CardTitle>
        </div>
        <CardDescription>Summary of sales</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : (
          <>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">This week</span>
              <span className="text-sm font-semibold">{formatCurrency(thisWeek)}</span>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">This month</span>
              <span className="text-sm font-semibold">{formatCurrency(thisMonth)}</span>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">All time</span>
              <span className="text-base font-bold text-green-600">{formatCurrency(total)}</span>
            </div>
            <div className="pt-1">
              <Link href="/admin/analytics">
                <Button variant="ghost" size="sm" className="w-full text-xs gap-1">
                  Full Analytics <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function PipelineSnapshotSection({ orders, isLoading }: { orders: WholesaleOrder[]; isLoading: boolean }) {
  const activeStatuses = ["quote", "quote_sent", "pending_proof", "proof_sent", "proof_approved", "invoice_sent", "paid", "in_production", "quality_check"];

  const counts = activeStatuses.reduce((acc, s) => {
    acc[s] = orders.filter(o => o.status === s).length;
    return acc;
  }, {} as Record<string, number>);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KanbanSquare className="h-4 w-4 text-indigo-500" />
            <CardTitle className="text-base">Pipeline Snapshot</CardTitle>
          </div>
          <Link href="/admin/orders">
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
        <CardDescription>{total} active jobs</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
        ) : total === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No active orders</p>
        ) : (
          <div className="space-y-1.5">
            {activeStatuses.map(s => {
              const count = counts[s];
              if (count === 0) return null;
              const cfg = ORDER_STATUS_CONFIG[s as keyof typeof ORDER_STATUS_CONFIG];
              if (!cfg) return null;
              return (
                <div key={s} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`h-2 w-2 rounded-full shrink-0 ${cfg.color}`} />
                    <span className="text-xs truncate">{cfg.label}</span>
                  </div>
                  <Badge variant="secondary" className="font-mono text-xs shrink-0">{count}</Badge>
                </div>
              );
            })}
          </div>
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

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold">Dashboard</h2>
          <p className="text-sm text-muted-foreground">{today}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/orders">
            <Button variant="outline" size="sm" className="gap-1.5" data-testid="button-view-pipeline">
              <KanbanSquare className="h-4 w-4" /> Pipeline
            </Button>
          </Link>
          <Link href="/admin/create-quote">
            <Button size="sm" className="gap-1.5" data-testid="button-new-quote">
              <Plus className="h-4 w-4" /> New Quote
            </Button>
          </Link>
        </div>
      </div>

      {/* Main content: 3-column on large screens */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Action Items — takes 2 cols on large */}
        <div className="lg:col-span-2">
          <ActionItemsSection orders={orders} isLoading={ordersLoading} />
        </div>

        {/* Revenue */}
        <div>
          <RevenueSection stats={stats} isLoading={statsLoading} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Today's Production */}
        <TodayProductionSection orders={orders} isLoading={ordersLoading} />

        {/* Pipeline Snapshot */}
        <PipelineSnapshotSection orders={orders} isLoading={ordersLoading} />
      </div>
    </div>
  );
}
