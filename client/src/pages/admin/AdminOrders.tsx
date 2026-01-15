import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Clock, CheckCircle2, Package, Truck, FileCheck, Send, Circle, Mail, ClipboardCheck, XCircle, CreditCard, CircleDollarSign, Trash2, RefreshCcw, Plus, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { WholesaleOrder } from "@shared/schema";
import { ORDER_STATUS_CONFIG, orderStatusEnum, type OrderStatus } from "@shared/schema";

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

const orderStatuses = orderStatusEnum.filter(s => s !== "cancelled");

const statusSteps = [
  { status: "quote", label: "Quote", icon: Circle },
  { status: "pending_payment", label: "Payment", icon: CreditCard },
  { status: "paid", label: "Paid", icon: CircleDollarSign },
  { status: "pending_proof", label: "Proof", icon: Clock },
  { status: "proof_sent", label: "Sent", icon: Send },
  { status: "proof_approved", label: "Approved", icon: CheckCircle2 },
  { status: "in_production", label: "Production", icon: Package },
  { status: "quality_check", label: "QC", icon: ClipboardCheck },
  { status: "shipped", label: "Shipped", icon: Truck },
  { status: "delivered", label: "Delivered", icon: CheckCircle2 },
];

const statusColors: Record<string, string> = {
  quote: "bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200",
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  paid: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  pending_proof: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  proof_sent: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  proof_approved: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  in_production: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  quality_check: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  shipped: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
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
      <div className="overflow-x-auto -mx-4 px-4 pb-2">
        <div className="flex items-center min-w-[600px]">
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
                    className={`flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 transition-colors shrink-0 ${
                      isCompleted
                        ? 'bg-primary border-primary text-primary-foreground'
                        : isCurrent
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-3 w-3 sm:h-4 sm:w-4" />
                  </div>
                  {index < statusSteps.length - 1 && (
                    <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                  )}
                </div>
                <span className={`text-[10px] sm:text-xs mt-1 text-center whitespace-nowrap ${isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function OrderDetails({ order }: { order: WholesaleOrder }) {
  const printLocations = order.printLocations as Array<{ location: string; colors: number }> | null;
  const { toast } = useToast();
  const [customMessage, setCustomMessage] = useState("");

  const sendNotification = useMutation({
    mutationFn: async ({ template, message }: { template: string; message?: string }) => {
      const res = await apiRequest("POST", `/api/wholesale/orders/${order.id}/notify`, {
        template,
        customMessage: message,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Notification Sent", description: `Email sent to ${order.contactEmail}` });
      setCustomMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/wholesale/orders", order.id, "history"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send notification", variant: "destructive" });
    },
  });

  const quickNotifications = [
    { template: "status_update", label: "Status Update", icon: Send },
    { template: "proof_ready", label: "Proof Ready", icon: FileCheck },
    { template: "payment_received", label: "Payment Received", icon: CircleDollarSign },
    { template: "shipped", label: "Order Shipped", icon: Truck },
  ];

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

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
          <Mail className="h-4 w-4" />
          Customer Notifications
        </h4>
        
        <div className="flex flex-wrap gap-2">
          {quickNotifications.map((notif) => (
            <Button
              key={notif.template}
              size="sm"
              variant="outline"
              disabled={sendNotification.isPending}
              onClick={() => sendNotification.mutate({ template: notif.template })}
              data-testid={`button-notify-${notif.template}`}
            >
              <notif.icon className="h-4 w-4 mr-2" />
              {notif.label}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          <Textarea
            placeholder="Or send a custom message..."
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            rows={2}
            data-testid="input-custom-message"
          />
          <Button
            size="sm"
            disabled={!customMessage.trim() || sendNotification.isPending}
            onClick={() => sendNotification.mutate({ template: "custom", message: customMessage })}
            data-testid="button-send-custom"
          >
            <Send className="h-4 w-4 mr-2" />
            Send Custom Message
          </Button>
        </div>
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

  const deleteOrder = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/admin/orders/${order.id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics/stats"] });
      toast({
        title: "Deleted",
        description: `${order.status === 'quote' ? 'Quote' : 'Order'} has been deleted.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete. Please try again.",
        variant: "destructive",
      });
    },
  });

  const refundOrder = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/admin/orders/${order.id}/refund`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: "Refund Initiated",
        description: data.message || "Refund has been processed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to process refund. Please try again.",
        variant: "destructive",
      });
    },
  });

  const isPaid = order.status !== 'quote' && order.status !== 'pending_payment' && order.status !== 'cancelled';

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
        <TableCell className="max-w-[100px] sm:max-w-none truncate" data-testid={`text-customer-${order.id}`}>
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
          <div className="flex items-center gap-2">
            <Select
              value={order.status}
              onValueChange={(value) => updateStatus.mutate(value)}
              disabled={updateStatus.isPending}
            >
              <SelectTrigger className="w-24 sm:w-32 text-xs sm:text-sm" data-testid={`select-status-${order.id}`}>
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

            {isPaid && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    className="text-amber-600 hover:text-amber-700"
                    data-testid={`button-refund-${order.id}`}
                  >
                    <RefreshCcw className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Process Refund?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will refund {formatCurrency(order.totalPrice)} to the customer. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => refundOrder.mutate()}
                      disabled={refundOrder.isPending}
                    >
                      Process Refund
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="text-destructive hover:text-destructive"
                  data-testid={`button-delete-${order.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {order.status === 'quote' ? 'Quote' : 'Order'}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete {order.orderNumber}. This action cannot be undone.
                    {isPaid && " Warning: This order has been paid. Consider processing a refund first."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteOrder.mutate()}
                    disabled={deleteOrder.isPending}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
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

function OrdersTable({ orders, expandedOrderId, onToggle, emptyMessage }: {
  orders: WholesaleOrder[];
  expandedOrderId: string | null;
  onToggle: (id: string) => void;
  emptyMessage: string;
}) {
  if (orders.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-3 sm:mx-0">
      <Table className="min-w-[700px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 sm:w-12"></TableHead>
            <TableHead className="whitespace-nowrap">Order #</TableHead>
            <TableHead className="whitespace-nowrap">Customer</TableHead>
            <TableHead className="whitespace-nowrap">Status</TableHead>
            <TableHead className="text-right whitespace-nowrap">Total</TableHead>
            <TableHead className="whitespace-nowrap">Date</TableHead>
            <TableHead className="whitespace-nowrap">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <OrderRow
              key={order.id}
              order={order}
              isExpanded={expandedOrderId === order.id}
              onToggle={() => onToggle(order.id)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function AdminOrders() {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("quotes");

  const { data, isLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const allOrders = data?.orders || [];
  
  // Separate quotes from actual orders
  const quotes = allOrders.filter(o => o.status === 'quote' || o.status === 'pending_payment');
  const activeOrders = allOrders.filter(o => 
    o.status !== 'quote' && 
    o.status !== 'pending_payment' && 
    o.status !== 'delivered' && 
    o.status !== 'cancelled'
  );
  const completedOrders = allOrders.filter(o => o.status === 'delivered');
  const cancelledOrders = allOrders.filter(o => o.status === 'cancelled');

  const handleToggle = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <h1 className="text-xl sm:text-2xl font-bold">Orders & Quotes</h1>
        <Button asChild data-testid="button-create-quote" className="w-full sm:w-auto">
          <a href="/admin/create-quote">
            <Plus className="h-4 w-4 mr-2" />
            Create Quote
          </a>
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
          <TabsTrigger value="quotes" data-testid="tab-quotes" className="text-xs sm:text-sm py-2">
            <FileText className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Quotes ({quotes.length})</span>
          </TabsTrigger>
          <TabsTrigger value="active" data-testid="tab-active" className="text-xs sm:text-sm py-2">
            <Package className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Active ({activeOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="completed" data-testid="tab-completed" className="text-xs sm:text-sm py-2">
            <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Done ({completedOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="cancelled" data-testid="tab-cancelled" className="text-xs sm:text-sm py-2">
            <XCircle className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Cancel ({cancelledOrders.length})</span>
          </TabsTrigger>
        </TabsList>

        {isLoading ? (
          <Card className="mt-4">
            <CardContent className="pt-6">
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <TabsContent value="quotes" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Quote Requests
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Pending quotes awaiting follow-up or payment
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={quotes} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No pending quotes"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="active" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Active Orders
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Paid orders in progress
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={activeOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No active orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="completed" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5" />
                    Completed Orders
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Successfully delivered orders
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={completedOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No completed orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="cancelled" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <XCircle className="h-5 w-5" />
                    Cancelled Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={cancelledOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No cancelled orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
