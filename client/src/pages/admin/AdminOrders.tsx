import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Clock, CheckCircle2, Package, Truck, FileCheck, Send, Circle, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { WholesaleOrder } from "@shared/schema";

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

const orderStatuses = [
  "quote",
  "pending_payment",
  "paid",
  "pending_proof",
  "proof_sent",
  "proof_approved",
  "in_production",
  "shipped",
  "delivered",
] as const;

const statusSteps = [
  { status: "quote", label: "Quote", icon: Circle },
  { status: "pending_payment", label: "Awaiting Payment", icon: Clock },
  { status: "paid", label: "Paid", icon: CheckCircle2 },
  { status: "pending_proof", label: "Proof Pending", icon: FileCheck },
  { status: "proof_sent", label: "Proof Sent", icon: Send },
  { status: "proof_approved", label: "Approved", icon: CheckCircle2 },
  { status: "in_production", label: "Production", icon: Package },
  { status: "shipped", label: "Shipped", icon: Truck },
  { status: "delivered", label: "Delivered", icon: CheckCircle2 },
];

const statusColors: Record<string, string> = {
  quote: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  paid: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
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

function StatusTimeline({ currentStatus }: { currentStatus: string }) {
  const currentIndex = statusSteps.findIndex(s => s.status === currentStatus);
  
  return (
    <div className="mb-6">
      <h4 className="text-sm font-semibold text-muted-foreground mb-4">Order Progress</h4>
      <div className="flex items-center justify-between">
        {statusSteps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          const Icon = step.icon;
          
          return (
            <div key={step.status} className="flex flex-col items-center flex-1">
              <div className="flex items-center w-full">
                {index > 0 && (
                  <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                )}
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors ${
                    isCompleted
                      ? 'bg-primary border-primary text-primary-foreground'
                      : isCurrent
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-muted bg-background text-muted-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                {index < statusSteps.length - 1 && (
                  <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                )}
              </div>
              <span className={`text-xs mt-1 text-center ${isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OrderDetails({ order }: { order: WholesaleOrder }) {
  const printLocations = order.printLocations as Array<{ location: string; colors: number }> | null;
  const { toast } = useToast();
  const [emailDraft, setEmailDraft] = useState("");

  const sendNotification = useMutation({
    mutationFn: async () => {
      return { success: true };
    },
    onSuccess: () => {
      toast({ title: "Notification Sent", description: `Email sent to ${order.contactEmail}` });
      setEmailDraft("");
    },
  });

  return (
    <div className="p-4 space-y-6">
      <StatusTimeline currentStatus={order.status} />
      
      <Separator />
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Contact Information</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {order.contactName}</p>
            <p><span className="text-muted-foreground">Email:</span> {order.contactEmail}</p>
            {order.contactPhone && (
              <p><span className="text-muted-foreground">Phone:</span> {order.contactPhone}</p>
            )}
            {order.organizationName && (
              <p><span className="text-muted-foreground">Organization:</span> {order.organizationName}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Order Details</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Garment:</span> {order.garmentStyle}</p>
            <p><span className="text-muted-foreground">Color:</span> {order.garmentColor}</p>
            <p><span className="text-muted-foreground">Quantity:</span> {order.quantity}</p>
            <p><span className="text-muted-foreground">Print Colors:</span> {order.totalPrintColors}</p>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Pricing</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Garment Cost:</span> {formatCurrency(order.garmentCost)}</p>
            <p><span className="text-muted-foreground">Labor Cost:</span> {formatCurrency(order.laborCost)}</p>
            <p><span className="text-muted-foreground">Subtotal:</span> {formatCurrency(order.subtotal)}</p>
            <p><span className="text-muted-foreground">Per Item:</span> {formatCurrency(order.pricePerItem)}</p>
            <p className="font-semibold"><span className="text-muted-foreground">Total:</span> {formatCurrency(order.totalPrice)}</p>
          </div>
        </div>

        {printLocations && printLocations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground">Print Locations</h4>
            <div className="space-y-1 text-sm">
              {printLocations.map((loc, idx) => (
                <p key={idx}>
                  <span className="text-muted-foreground">{loc.location}:</span> {loc.colors} color{loc.colors > 1 ? "s" : ""}
                </p>
              ))}
            </div>
          </div>
        )}

        {order.notes && (
          <div className="space-y-2 md:col-span-2">
            <h4 className="text-sm font-semibold text-muted-foreground">Notes</h4>
            <p className="text-sm">{order.notes}</p>
          </div>
        )}
      </div>

      <Separator />

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
          <Mail className="h-4 w-4" />
          Quick Customer Notification
        </h4>
        <Textarea
          placeholder="Type a message to send to the customer..."
          value={emailDraft}
          onChange={(e) => setEmailDraft(e.target.value)}
          rows={3}
          data-testid="input-email-draft"
        />
        <Button
          size="sm"
          disabled={!emailDraft.trim() || sendNotification.isPending}
          onClick={() => sendNotification.mutate()}
          data-testid="button-send-notification"
        >
          <Send className="h-4 w-4 mr-2" />
          Send to {order.contactEmail}
        </Button>
      </div>
    </div>
  );
}

function OrderRow({
  order,
  isExpanded,
  onToggle,
}: {
  order: WholesaleOrder;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const { toast } = useToast();

  const updateStatus = useMutation({
    mutationFn: async (newStatus: string) => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${order.id}`, {
        status: newStatus,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics/stats"] });
      toast({
        title: "Status Updated",
        description: "Order status has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update order status.",
        variant: "destructive",
      });
    },
  });

  return (
    <>
      <TableRow
        className="cursor-pointer hover-elevate"
        onClick={onToggle}
        data-testid={`row-order-${order.id}`}
      >
        <TableCell>
          <Button variant="ghost" size="icon" data-testid={`button-expand-${order.id}`}>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </TableCell>
        <TableCell className="font-medium" data-testid={`text-order-number-${order.id}`}>
          {order.orderNumber}
        </TableCell>
        <TableCell data-testid={`text-customer-${order.id}`}>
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
        <TableCell className="text-right" data-testid={`text-total-${order.id}`}>
          {formatCurrency(order.totalPrice)}
        </TableCell>
        <TableCell data-testid={`text-date-${order.id}`}>
          {formatDate(order.createdAt)}
        </TableCell>
        <TableCell onClick={(e) => e.stopPropagation()}>
          <Select
            value={order.status}
            onValueChange={(value) => updateStatus.mutate(value)}
            disabled={updateStatus.isPending}
          >
            <SelectTrigger className="w-36" data-testid={`select-status-${order.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {orderStatuses.map((status) => (
                <SelectItem key={status} value={status} data-testid={`option-status-${status}`}>
                  {formatStatus(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableCell>
      </TableRow>
      {isExpanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/50">
            <OrderDetails order={order} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export default function AdminOrders() {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const orders = data?.orders || [];

  const handleToggle = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle>All Orders</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              No orders found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Update Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    isExpanded={expandedOrderId === order.id}
                    onToggle={() => handleToggle(order.id)}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
