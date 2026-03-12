import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import SEOHead from "@/components/SEOHead";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Package, ClipboardList, Clock, CheckCircle2, Truck, FileText,
  User, LogOut, Loader2, ChevronRight, DollarSign, Eye, AlertCircle,
  MessageSquare, Home, LayoutList, CreditCard, ExternalLink, CheckCheck, X,
  Phone, Mail, MapPin, RefreshCw, ShieldCheck
} from "lucide-react";
import { EmbeddedPayment } from "@/components/EmbeddedPayment";
import { format } from "date-fns";

const ORDER_STEPS = [
  { key: "quote",           label: "Quote",       short: "Quote"    },
  { key: "payment",         label: "Payment",     short: "Pay"      },
  { key: "proofing",        label: "Proofing",    short: "Proof"    },
  { key: "production",      label: "Production",  short: "Prod."    },
  { key: "shipped",         label: "Shipped",     short: "Shipped"  },
  { key: "delivered",       label: "Delivered",   short: "Done"     },
];

function getStepIndex(status: string): number {
  switch (status) {
    case "quote":          return 0;
    case "pending_payment": return 1;
    case "paid":           return 1;
    case "pending_proof":  return 2;
    case "proof_sent":     return 2;
    case "proof_approved": return 2;
    case "in_production":  return 3;
    case "shipped":        return 4;
    case "delivered":      return 5;
    default:               return 0;
  }
}

function isStepComplete(stepIdx: number, currentStatus: string): boolean {
  const current = getStepIndex(currentStatus);
  if (stepIdx < current) return true;
  if (stepIdx === current) {
    if (stepIdx === 1) return currentStatus === "paid";
    if (stepIdx === 2) return currentStatus === "proof_approved";
    if (stepIdx === 3) return currentStatus === "in_production";
    if (stepIdx === 4) return currentStatus === "shipped";
    if (stepIdx === 5) return currentStatus === "delivered";
  }
  return false;
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    quote: "Quote Pending",
    pending_payment: "Payment Due",
    paid: "Paid",
    pending_proof: "Creating Proof",
    proof_sent: "Proof Ready",
    proof_approved: "Proof Approved",
    in_production: "In Production",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };
  return labels[status] || status;
}

function getStatusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (["delivered", "paid", "proof_approved"].includes(status)) return "default";
  if (["proof_sent", "pending_payment"].includes(status)) return "secondary";
  if (["cancelled"].includes(status)) return "destructive";
  return "outline";
}

function needsAction(status: string): boolean {
  return ["pending_payment", "proof_sent", "quote"].includes(status);
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  garmentStyle: string;
  garmentColor: string;
  quantity: number;
  totalPrice: string;
  pricePerItem: string;
  createdAt: string;
  organizationName?: string;
  notes?: string;
  stripeReceiptUrl?: string;
  trackingNumber?: string;
  trackingCarrier?: string;
  estimatedDelivery?: string;
  paidAmount?: string;
  isRushOrder?: boolean;
  printLocations?: any[];
}

interface Proof {
  id: string;
  orderId: string;
  proofToken: string;
  title?: string;
  instructions?: string;
  status: string;
  approvedByName?: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  sentAt?: string;
  items: { id: string; name: string; imageUrl: string; notes?: string }[];
}

// ─── Step Tracker ────────────────────────────────────────────────────────────
function StepTracker({ status }: { status: string }) {
  const current = getStepIndex(status);
  return (
    <div className="flex items-center w-full gap-0.5 my-2">
      {ORDER_STEPS.map((step, idx) => {
        const complete = isStepComplete(idx, status);
        const active = idx === current && !complete;
        const actionNeeded = active && needsAction(status) && idx === current;
        return (
          <div key={step.key} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center flex-shrink-0">
              <div className={`h-5 w-5 rounded-full flex items-center justify-center text-xs border-2 transition-colors
                ${complete ? "bg-primary border-primary text-primary-foreground"
                  : active ? actionNeeded ? "bg-amber-500 border-amber-500 text-white animate-pulse"
                    : "bg-primary/20 border-primary text-primary"
                  : "bg-muted border-muted-foreground/30 text-muted-foreground"}`}
              >
                {complete ? <CheckCheck className="h-3 w-3" /> : <span className="font-bold">{idx + 1}</span>}
              </div>
              <span className={`text-[9px] mt-0.5 whitespace-nowrap font-medium
                ${complete || active ? "text-foreground" : "text-muted-foreground"}`}>
                {step.short}
              </span>
            </div>
            {idx < ORDER_STEPS.length - 1 && (
              <div className={`h-0.5 flex-1 mx-0.5 mt-[-8px] transition-colors
                ${idx < current ? "bg-primary" : "bg-muted"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Order Detail Sheet ───────────────────────────────────────────────────────
function OrderDetailSheet({
  orderId, open, onClose, onPayInvoice,
}: {
  orderId: string | null;
  open: boolean;
  onClose: () => void;
  onPayInvoice: (orderId: string) => void;
}) {
  const { toast } = useToast();
  const [rejectProofOpen, setRejectProofOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [pendingRejectProofId, setPendingRejectProofId] = useState<string | null>(null);

  const { data: orderData, isLoading: orderLoading } = useQuery<{ success: boolean; order: Order }>({
    queryKey: ["/api/my-orders", orderId],
    queryFn: () => fetch(`/api/my-orders/${orderId}`, { credentials: "include" }).then(r => r.json()),
    enabled: !!orderId && open,
  });

  const { data: proofsData, isLoading: proofsLoading } = useQuery<{ success: boolean; proofs: Proof[] }>({
    queryKey: ["/api/my-orders", orderId, "proofs"],
    queryFn: () => fetch(`/api/my-orders/${orderId}/proofs`, { credentials: "include" }).then(r => r.json()),
    enabled: !!orderId && open,
  });

  const approveProofMutation = useMutation({
    mutationFn: async (proofId: string) => {
      const r = await apiRequest("POST", `/api/my-orders/${orderId}/proofs/${proofId}/approve`, {});
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Proof approved!", description: "We'll move your order into production." });
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders", orderId] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders", orderId, "proofs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders"] });
    },
    onError: () => toast({ title: "Error", description: "Could not approve proof.", variant: "destructive" }),
  });

  const rejectProofMutation = useMutation({
    mutationFn: async ({ proofId, reason }: { proofId: string; reason: string }) => {
      const r = await apiRequest("POST", `/api/my-orders/${orderId}/proofs/${proofId}/reject`, { rejectionReason: reason });
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Revision requested", description: "We'll update the proof and send it back." });
      setRejectProofOpen(false);
      setRejectReason("");
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders", orderId] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders", orderId, "proofs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-orders"] });
    },
    onError: () => toast({ title: "Error", description: "Could not submit revision.", variant: "destructive" }),
  });

  const order = orderData?.order;
  const proofs = proofsData?.proofs || [];
  const pendingProof = proofs.find(p => p.status === "pending");
  const latestProof = proofs[0];

  if (!order && !orderLoading) return null;

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto" data-testid="sheet-order-detail">
          {orderLoading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : order ? (
            <div className="space-y-6 pb-8">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2 text-left">
                  <Package className="h-5 w-5 text-primary flex-shrink-0" />
                  Order #{order.orderNumber}
                </SheetTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={getStatusVariant(order.status)} data-testid="badge-order-status">
                    {getStatusLabel(order.status)}
                  </Badge>
                  {order.isRushOrder && <Badge variant="secondary">Rush Order</Badge>}
                </div>
              </SheetHeader>

              <StepTracker status={order.status} />

              {/* Action Banner */}
              {order.status === "pending_payment" && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-amber-900 dark:text-amber-200">Payment Required</p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Your order is ready. Pay the invoice below to get started.</p>
                  </div>
                  <Button size="sm" onClick={() => onPayInvoice(order.id)} data-testid="button-pay-invoice-banner">
                    <CreditCard className="h-4 w-4 mr-1" /> Pay Now
                  </Button>
                </div>
              )}

              {pendingProof && (
                <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4 flex items-start gap-3">
                  <Eye className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-blue-900 dark:text-blue-200">Proof Ready for Review</p>
                    <p className="text-xs text-blue-700 dark:text-blue-400 mt-0.5">Please review and approve your design proof below.</p>
                  </div>
                </div>
              )}

              {/* Order Summary */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-muted-foreground" /> Order Summary
                </h3>
                <div className="rounded-lg border divide-y text-sm">
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <span className="text-muted-foreground">Garment</span>
                    <span className="font-medium">{order.garmentStyle}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <span className="text-muted-foreground">Color</span>
                    <span>{order.garmentColor}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <span className="text-muted-foreground">Quantity</span>
                    <span>{order.quantity} pieces</span>
                  </div>
                  {order.printLocations && Array.isArray(order.printLocations) && order.printLocations.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 p-3">
                      <span className="text-muted-foreground">Print Locations</span>
                      <span>{(order.printLocations as any[]).map((l: any) => `${l.location} (${l.colors} colors)`).join(", ")}</span>
                    </div>
                  )}
                  {order.organizationName && (
                    <div className="grid grid-cols-2 gap-x-4 p-3">
                      <span className="text-muted-foreground">Organization</span>
                      <span>{order.organizationName}</span>
                    </div>
                  )}
                  {order.estimatedDelivery && (
                    <div className="grid grid-cols-2 gap-x-4 p-3">
                      <span className="text-muted-foreground">Est. Delivery</span>
                      <span>{format(new Date(order.estimatedDelivery), "MMM d, yyyy")}</span>
                    </div>
                  )}
                  {order.notes && (
                    <div className="p-3">
                      <span className="text-muted-foreground block mb-1">Notes</span>
                      <span className="text-sm">{order.notes}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Pricing */}
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" /> Invoice
                </h3>
                <div className="rounded-lg border divide-y text-sm">
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <span className="text-muted-foreground">Price per item</span>
                    <span>${parseFloat(order.pricePerItem).toFixed(2)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <span className="text-muted-foreground">Quantity</span>
                    <span>× {order.quantity}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 p-3 font-semibold">
                    <span>Total</span>
                    <span>${parseFloat(order.totalPrice).toFixed(2)}</span>
                  </div>
                  {order.paidAmount && parseFloat(order.paidAmount) > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 p-3 text-green-700 dark:text-green-400">
                      <span>Paid</span>
                      <span>-${parseFloat(order.paidAmount).toFixed(2)}</span>
                    </div>
                  )}
                  {order.paidAmount && parseFloat(order.paidAmount) > 0 && parseFloat(order.paidAmount) < parseFloat(order.totalPrice) && (
                    <div className="grid grid-cols-2 gap-x-4 p-3 font-semibold text-amber-700 dark:text-amber-400">
                      <span>Balance Due</span>
                      <span>${(parseFloat(order.totalPrice) - parseFloat(order.paidAmount)).toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {order.status === "pending_payment" && (
                    <Button onClick={() => onPayInvoice(order.id)} data-testid="button-pay-invoice">
                      <CreditCard className="h-4 w-4 mr-2" /> Pay Invoice
                    </Button>
                  )}
                  {order.paidAmount && parseFloat(order.paidAmount) > 0 && parseFloat(order.paidAmount) < parseFloat(order.totalPrice) && (
                    <Button variant="outline" onClick={() => onPayInvoice(order.id)} data-testid="button-pay-remaining">
                      <CreditCard className="h-4 w-4 mr-2" /> Pay Remaining Balance
                    </Button>
                  )}
                  {order.stripeReceiptUrl && (
                    <Button variant="outline" asChild data-testid="button-view-receipt">
                      <a href={order.stripeReceiptUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" /> View Receipt
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              {/* Proofs */}
              {!proofsLoading && proofs.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Eye className="h-4 w-4 text-muted-foreground" /> Design Proofs
                  </h3>
                  <div className="space-y-4">
                    {proofs.map((proof) => (
                      <div key={proof.id} className="rounded-lg border p-4 space-y-3" data-testid={`proof-${proof.id}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-sm">{proof.title || "Design Proof"}</p>
                            {proof.instructions && <p className="text-xs text-muted-foreground mt-1">{proof.instructions}</p>}
                          </div>
                          <Badge variant={proof.status === "approved" ? "default" : proof.status === "rejected" ? "destructive" : "secondary"}>
                            {proof.status === "approved" ? "Approved" : proof.status === "rejected" ? "Revision Requested" : "Awaiting Approval"}
                          </Badge>
                        </div>

                        {proof.items.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {proof.items.map((item) => (
                              <a
                                key={item.id}
                                href={item.imageUrl.startsWith("http") ? item.imageUrl : `/api/uploads/${item.imageUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block rounded-md overflow-hidden border bg-muted aspect-square hover:opacity-80 transition-opacity"
                                data-testid={`proof-image-${item.id}`}
                              >
                                <img
                                  src={item.imageUrl.startsWith("http") ? item.imageUrl : `/api/uploads/${item.imageUrl}`}
                                  alt={item.name}
                                  className="w-full h-full object-contain"
                                />
                              </a>
                            ))}
                          </div>
                        )}

                        {proof.status === "approved" && proof.approvedAt && (
                          <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Approved {proof.approvedByName ? `by ${proof.approvedByName}` : ""} on {format(new Date(proof.approvedAt), "MMM d, yyyy")}
                          </p>
                        )}
                        {proof.status === "rejected" && proof.rejectedAt && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            Revision requested: {proof.rejectionReason || "No reason provided"}
                          </p>
                        )}

                        {proof.status === "pending" && (
                          <div className="flex gap-2 pt-1">
                            <Button
                              size="sm"
                              onClick={() => approveProofMutation.mutate(proof.id)}
                              disabled={approveProofMutation.isPending}
                              data-testid={`button-approve-proof-${proof.id}`}
                            >
                              {approveProofMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-4 w-4 mr-1" />
                              )}
                              Approve Proof
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setPendingRejectProofId(proof.id); setRejectProofOpen(true); }}
                              data-testid={`button-request-changes-${proof.id}`}
                            >
                              <RefreshCw className="h-4 w-4 mr-1" /> Request Changes
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Shipping */}
              {(order.trackingNumber || order.status === "shipped" || order.status === "delivered") && (
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Truck className="h-4 w-4 text-muted-foreground" /> Shipping
                  </h3>
                  <div className="rounded-lg border divide-y text-sm">
                    {order.trackingCarrier && (
                      <div className="grid grid-cols-2 gap-x-4 p-3">
                        <span className="text-muted-foreground">Carrier</span>
                        <span>{order.trackingCarrier}</span>
                      </div>
                    )}
                    {order.trackingNumber && (
                      <div className="grid grid-cols-2 gap-x-4 p-3">
                        <span className="text-muted-foreground">Tracking #</span>
                        <span className="font-mono text-xs break-all">{order.trackingNumber}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Ordered date */}
              <p className="text-xs text-muted-foreground">
                Order placed {format(new Date(order.createdAt), "MMMM d, yyyy")}
              </p>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Reject/Request Changes Dialog */}
      <Dialog open={rejectProofOpen} onOpenChange={setRejectProofOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Changes</DialogTitle>
            <DialogDescription>Tell us what you'd like changed in your proof. We'll update it and send a revised version.</DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Describe the changes you need..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="min-h-24"
            data-testid="textarea-reject-reason"
          />
          <div className="flex gap-2 justify-end mt-2">
            <Button variant="outline" onClick={() => setRejectProofOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (pendingRejectProofId) {
                  rejectProofMutation.mutate({ proofId: pendingRejectProofId, reason: rejectReason });
                }
              }}
              disabled={rejectProofMutation.isPending || !rejectReason.trim()}
              data-testid="button-submit-revision"
            >
              {rejectProofMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Submit Revision Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── My Orders Tab ────────────────────────────────────────────────────────────
function MyOrdersTab() {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [paymentState, setPaymentState] = useState<{
    open: boolean;
    orderId: string | null;
    clientSecret: string | null;
    amount: number;
    description: string;
  }>({ open: false, orderId: null, clientSecret: null, amount: 0, description: "" });
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ success: boolean; orders: Order[] }>({
    queryKey: ["/api/my-orders"],
  });

  const payMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const r = await apiRequest("POST", `/api/wholesale/orders/${orderId}/payment-intent`, { depositType: "remaining" });
      return r.json();
    },
    onSuccess: (data, orderId) => {
      if (data.clientSecret) {
        setPaymentState({ open: true, orderId, clientSecret: data.clientSecret, amount: data.amount, description: data.description });
      } else {
        toast({ title: "Error", description: data.error || "Could not start checkout.", variant: "destructive" });
      }
    },
    onError: () => toast({ title: "Error", description: "Could not start checkout.", variant: "destructive" }),
  });

  const orders = data?.orders || [];
  const active = orders.filter(o => !["delivered", "cancelled"].includes(o.status));
  const completed = orders.filter(o => ["delivered", "cancelled"].includes(o.status));

  const openDetail = (orderId: string) => {
    setSelectedOrderId(orderId);
    setDetailOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-20">
        <Package className="h-14 w-14 mx-auto text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg mb-1">No orders yet</h3>
        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
          Start a wholesale order and it will appear here. You can track every step of your order from quote to delivery.
        </p>
        <Link href="/wholesale">
          <Button data-testid="button-start-order">Start an Order</Button>
        </Link>
      </div>
    );
  }

  const OrderCard = ({ order }: { order: Order }) => {
    const actionNeeded = needsAction(order.status);
    return (
      <button
        className={`w-full text-left rounded-lg border p-4 transition-all hover:shadow-sm hover:border-primary/40 ${
          actionNeeded ? "border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20" : ""
        }`}
        onClick={() => openDetail(order.id)}
        data-testid={`card-order-${order.orderNumber}`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-semibold text-sm" data-testid={`text-order-num-${order.orderNumber}`}>
                #{order.orderNumber}
              </span>
              <Badge variant={getStatusVariant(order.status)} className="text-xs">
                {getStatusLabel(order.status)}
              </Badge>
              {actionNeeded && (
                <Badge variant="outline" className="text-xs text-amber-600 border-amber-400 dark:text-amber-400 dark:border-amber-600">
                  <AlertCircle className="h-3 w-3 mr-1" /> Action needed
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1 truncate">
              {order.garmentStyle} × {order.quantity}
              {order.organizationName ? ` · ${order.organizationName}` : ""}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="font-semibold">${parseFloat(order.totalPrice).toFixed(2)}</p>
            <p className="text-xs text-muted-foreground">{format(new Date(order.createdAt), "MMM d, yyyy")}</p>
          </div>
        </div>
        <StepTracker status={order.status} />
        <div className="flex items-center justify-end mt-1">
          <span className="text-xs text-primary font-medium flex items-center gap-0.5">
            View Details <ChevronRight className="h-3 w-3" />
          </span>
        </div>
      </button>
    );
  };

  return (
    <>
      <div className="space-y-6">
        {active.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Active Orders</h2>
            {active.map(order => <OrderCard key={order.id} order={order} />)}
          </div>
        )}
        {completed.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Order History</h2>
            {completed.map(order => <OrderCard key={order.id} order={order} />)}
          </div>
        )}
      </div>

      <OrderDetailSheet
        orderId={selectedOrderId}
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setSelectedOrderId(null); }}
        onPayInvoice={(orderId) => payMutation.mutate(orderId)}
      />

      <EmbeddedPayment
        open={paymentState.open}
        onClose={() => setPaymentState(s => ({ ...s, open: false }))}
        onSuccess={() => {
          setPaymentState(s => ({ ...s, open: false }));
          setDetailOpen(false);
          queryClient.invalidateQueries({ queryKey: ["/api/my-orders"] });
          toast({ title: "Payment received!", description: "Your order is confirmed. Check your email for details." });
        }}
        clientSecret={paymentState.clientSecret}
        amount={paymentState.amount}
        description={paymentState.description}
        title="Pay Invoice"
      />
    </>
  );
}

// ─── My Account Tab ───────────────────────────────────────────────────────────
function MyAccountTab() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState({
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    phone: user?.phone || "",
  });
  const [editing, setEditing] = useState(false);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const r = await apiRequest("PATCH", "/api/my-account", form);
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Profile updated" });
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: () => toast({ title: "Error", description: "Could not save changes.", variant: "destructive" }),
  });

  return (
    <div className="space-y-6 max-w-lg">
      <div>
        <h2 className="font-semibold mb-1">Contact Information</h2>
        <p className="text-sm text-muted-foreground">Your name and contact details on file.</p>
      </div>

      <div className="rounded-lg border p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="acc-firstName">First Name</Label>
            <Input
              id="acc-firstName"
              value={form.firstName}
              onChange={(e) => setForm(p => ({ ...p, firstName: e.target.value }))}
              disabled={!editing}
              data-testid="input-account-firstName"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-lastName">Last Name</Label>
            <Input
              id="acc-lastName"
              value={form.lastName}
              onChange={(e) => setForm(p => ({ ...p, lastName: e.target.value }))}
              disabled={!editing}
              data-testid="input-account-lastName"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Email</Label>
          <div className="flex items-center gap-2 text-sm text-muted-foreground border rounded-md px-3 h-9 bg-muted/50">
            <Mail className="h-4 w-4 flex-shrink-0" />
            <span>{user?.email}</span>
          </div>
          <p className="text-xs text-muted-foreground">Email cannot be changed. Contact us if you need help.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="acc-phone">Phone</Label>
          <Input
            id="acc-phone"
            value={form.phone}
            onChange={(e) => setForm(p => ({ ...p, phone: e.target.value }))}
            disabled={!editing}
            placeholder="(555) 123-4567"
            data-testid="input-account-phone"
          />
        </div>

        <div className="flex gap-2 pt-1">
          {editing ? (
            <>
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                data-testid="button-save-account"
              >
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Save Changes
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setForm({ firstName: user?.firstName || "", lastName: user?.lastName || "", phone: user?.phone || "" });
                  setEditing(false);
                }}
                data-testid="button-cancel-account"
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)} data-testid="button-edit-account">
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      <Separator />

      <div>
        <h2 className="font-semibold mb-1">Account</h2>
        <p className="text-sm text-muted-foreground">Username: <span className="font-medium text-foreground">{user?.username}</span></p>
        <p className="text-xs text-muted-foreground mt-1">Member since {user?.createdAt ? format(new Date(user.createdAt), "MMMM yyyy") : "—"}</p>
      </div>
    </div>
  );
}

// ─── Contact Us Tab ───────────────────────────────────────────────────────────
function ContactUsTab() {
  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h2 className="font-semibold mb-1">Get in Touch</h2>
        <p className="text-sm text-muted-foreground">We're here to help with your order or any questions.</p>
      </div>

      <div className="space-y-3">
        <a
          href="mailto:support@neighborhoodclt.com"
          className="flex items-center gap-4 rounded-lg border p-4 hover:border-primary/40 hover:bg-muted/30 transition-all"
          data-testid="link-contact-email"
        >
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Mail className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm">Email Us</p>
            <p className="text-muted-foreground text-sm">support@neighborhoodclt.com</p>
          </div>
          <ExternalLink className="h-4 w-4 text-muted-foreground ml-auto" />
        </a>

        <a
          href="tel:+17042866505"
          className="flex items-center gap-4 rounded-lg border p-4 hover:border-primary/40 hover:bg-muted/30 transition-all"
          data-testid="link-contact-phone"
        >
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Phone className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm">Call Us</p>
            <p className="text-muted-foreground text-sm">(704) 286-6505</p>
          </div>
          <ExternalLink className="h-4 w-4 text-muted-foreground ml-auto" />
        </a>

        <Link href="/contact">
          <div
            className="flex items-center gap-4 rounded-lg border p-4 hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer"
            data-testid="link-contact-form"
          >
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Send a Message</p>
              <p className="text-muted-foreground text-sm">Use our contact form for detailed inquiries</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto" />
          </div>
        </Link>
      </div>

      <div className="rounded-lg bg-muted/50 border p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground mb-1">Business Hours</p>
        <p>Monday – Friday: 9am – 5pm EST</p>
        <p>We typically respond within 1 business day.</p>
      </div>
    </div>
  );
}

// ─── Main Portal ──────────────────────────────────────────────────────────────
type Tab = "orders" | "account" | "contact";

export default function Dashboard() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<Tab>("orders");
  const [, setLocation] = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    setLocation("/auth");
    return null;
  }

  const navItems: { key: Tab; label: string; icon: typeof LayoutList }[] = [
    { key: "orders",  label: "My Orders",  icon: LayoutList   },
    { key: "account", label: "My Account", icon: User         },
    { key: "contact", label: "Contact Us", icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead title="My Orders" description="Track your orders, view proofs, and manage your Neighborhood Print Shop account." />

      {/* Header */}
      <header className="border-b bg-background sticky top-0 z-40" data-testid="portal-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/">
            <span className="flex items-center gap-2 text-sm font-semibold cursor-pointer hover:opacity-80 transition-opacity">
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">Neighborhood Print Shop</span>
              <span className="sm:hidden">NPS</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1" data-testid="portal-nav">
            {navItems.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
                    ${tab === item.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  data-testid={`nav-${item.key}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden md:inline truncate max-w-32">
              {user.firstName || user.username}
            </span>
            <Button variant="ghost" size="sm" onClick={logout} data-testid="button-logout">
              <LogOut className="h-4 w-4" />
              <span className="ml-1.5 hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page title */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold" data-testid="text-portal-title">
            {tab === "orders"  ? "My Orders"  : tab === "account" ? "My Account" : "Contact Us"}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {tab === "orders"  ? `Welcome back, ${user.firstName || user.username}`
            : tab === "account" ? "Manage your contact information"
            : "We'd love to hear from you"}
          </p>
        </div>

        {tab === "orders"  && <MyOrdersTab />}
        {tab === "account" && <MyAccountTab />}
        {tab === "contact" && <ContactUsTab />}
      </main>
    </div>
  );
}
