import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Package, DollarSign, Clock, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const statusColors: Record<string, string> = {
  quote: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  pending_proof: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  proof_sent: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  proof_approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  in_production: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  shipped: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  delivered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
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
    year: "numeric",
  });
}

function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function StatsCard({
  title,
  value,
  icon: Icon,
  isLoading,
}: {
  title: string;
  value: string;
  icon: typeof Package;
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
          <div className="text-xl sm:text-2xl font-bold truncate" data-testid={`stat-${title.toLowerCase().replace(/\s+/g, "-")}`}>
            {value}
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
  const recentOrders = ordersData?.orders?.slice(0, 5) || [];

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-semibold">Overview</h2>
      </div>

      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <StatsCard
          title="Total Orders"
          value={stats?.totalOrders?.toString() || "0"}
          icon={Package}
          isLoading={statsLoading}
        />
        <StatsCard
          title="Total Revenue"
          value={stats ? formatCurrency(stats.totalRevenue) : "$0.00"}
          icon={DollarSign}
          isLoading={statsLoading}
        />
        <StatsCard
          title="Pending Orders"
          value={stats?.pendingOrders?.toString() || "0"}
          icon={Clock}
          isLoading={statsLoading}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Recent Orders</CardTitle>
          <Link href="/admin/orders">
            <Button variant="ghost" size="sm" data-testid="link-view-all-orders">
              View All
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {ordersLoading ? (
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
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Order</TableHead>
                    <TableHead className="whitespace-nowrap">Customer</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Total</TableHead>
                    <TableHead className="whitespace-nowrap">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((order) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-medium whitespace-nowrap" data-testid={`text-order-number-${order.id}`}>
                        {order.orderNumber}
                      </TableCell>
                      <TableCell className="whitespace-nowrap max-w-[120px] truncate" data-testid={`text-customer-${order.id}`}>
                        {order.contactName}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={statusColors[order.status] || ""}
                          data-testid={`badge-status-${order.id}`}
                        >
                          {formatStatus(order.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap" data-testid={`text-total-${order.id}`}>
                        {formatCurrency(order.totalPrice)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap" data-testid={`text-date-${order.id}`}>
                        {formatDate(order.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
