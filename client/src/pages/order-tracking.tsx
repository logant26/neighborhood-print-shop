import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Search, Package, Clock, CheckCircle, AlertCircle, Truck, FileText, 
  CreditCard, Send, Eye, ClipboardCheck, CircleDollarSign, XCircle,
  CheckCircle2, ExternalLink, Loader2
} from "lucide-react";
import type { WholesaleOrder } from "@shared/schema";
import { ORDER_STATUS_CONFIG, orderStatusEnum, type OrderStatus } from "@shared/schema";

function formatHistoryNote(note: string): string {
  if (!note) return '';
  
  const noteMap: Record<string, string> = {
    'Email notification sent: proof_ready': 'Proof ready notification sent',
    'Email notification sent: status_update': 'Status update notification sent',
    'Email notification sent: custom': 'Custom notification sent',
    'Email notification sent: order_confirmation': 'Order confirmation sent',
    'Email notification sent: payment_received': 'Payment confirmation sent',
    'Email notification sent: shipped': 'Shipping notification sent',
    'Email notification sent: delivered': 'Delivery notification sent',
    'Status updated by admin': 'Status updated',
    'Quote created by admin': 'Quote created',
    'Quote updated by admin': 'Quote updated',
  };
  
  if (noteMap[note]) return noteMap[note];
  
  if (note.startsWith('Email notification sent: ')) {
    const template = note.replace('Email notification sent: ', '');
    return `Email notification sent: ${template.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}`;
  }
  
  return note.replace(/_/g, ' ').replace(/ by admin/g, '');
}

const statusIcons: Record<OrderStatus, React.ElementType> = {
  quote: FileText,
  pending_payment: CreditCard,
  paid: CircleDollarSign,
  pending_proof: Clock,
  proof_sent: Send,
  proof_approved: CheckCircle,
  in_production: Package,
  quality_check: ClipboardCheck,
  shipped: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
};

function getStatusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "cancelled") return "destructive";
  if (status === "quote" || status === "pending_payment") return "secondary";
  if (status === "proof_sent") return "outline";
  return "default";
}

const progressSteps = [
  { status: "quote", label: "Quote", icon: FileText },
  { status: "pending_payment", label: "Payment", icon: CreditCard },
  { status: "paid", label: "Confirmed", icon: CircleDollarSign },
  { status: "pending_proof", label: "Design", icon: Clock },
  { status: "proof_sent", label: "Review", icon: Send },
  { status: "proof_approved", label: "Approved", icon: CheckCircle },
  { status: "in_production", label: "Printing", icon: Package },
  { status: "quality_check", label: "QC", icon: ClipboardCheck },
  { status: "shipped", label: "Shipped", icon: Truck },
  { status: "delivered", label: "Delivered", icon: CheckCircle2 },
];

function OrderProgress({ currentStatus }: { currentStatus: string }) {
  const foundIndex = progressSteps.findIndex(s => s.status === currentStatus);
  const isUnknownStatus = foundIndex === -1 && currentStatus !== "cancelled";
  const currentIndex = isUnknownStatus ? 0 : foundIndex;
  
  if (currentStatus === "cancelled") {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-center">
        <XCircle className="h-8 w-8 mx-auto mb-2 text-destructive" />
        <p className="font-medium text-destructive">Order Cancelled</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      <h4 className="font-medium">Order Progress</h4>
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[700px]">
          {progressSteps.map((step, index) => {
            const isCompleted = index < currentIndex;
            const isCurrent = index === currentIndex;
            const Icon = step.icon;
            
            return (
              <div key={step.status} className="flex flex-col items-center flex-1 min-w-[70px]">
                <div className="relative flex items-center justify-center w-full">
                  {/* Connecting line */}
                  {index > 0 && (
                    <div 
                      className={`absolute right-1/2 w-full h-0.5 ${
                        index <= currentIndex ? 'bg-primary' : 'bg-muted'
                      }`} 
                    />
                  )}
                  <div
                    className={`relative z-10 flex items-center justify-center w-9 h-9 rounded-full border-2 transition-colors ${
                      isCompleted
                        ? 'bg-primary border-primary text-primary-foreground'
                        : isCurrent
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <span className={`text-xs mt-2 text-center ${isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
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

export default function OrderTracking() {
  // Read order number from URL query parameter on initial load
  const urlParams = new URLSearchParams(window.location.search);
  const initialOrderNumber = urlParams.get('order')?.toUpperCase() || null;
  
  const [searchNumber, setSearchNumber] = useState(initialOrderNumber || "");
  const [orderNumber, setOrderNumber] = useState<string | null>(initialOrderNumber);
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const { data: orderData, isLoading, error } = useQuery<{ success: boolean; order: WholesaleOrder }>({
    queryKey: ["/api/wholesale/orders/lookup", orderNumber],
    queryFn: async () => {
      if (!orderNumber) return { success: false, order: null as unknown as WholesaleOrder };
      const res = await fetch(`/api/wholesale/orders/lookup/${encodeURIComponent(orderNumber)}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error("Order not found");
      }
      return data;
    },
    enabled: !!orderNumber,
    retry: false,
  });

  const orderId = orderData?.order?.id;

  const { data: historyData, isLoading: historyLoading } = useQuery<{ success: boolean; history: Array<{ id: string; status: string; note?: string; createdAt: string }> }>({
    queryKey: ["/api/wholesale/orders", orderId, "history"],
    queryFn: async () => {
      if (!orderId) return { success: false, history: [] };
      const res = await fetch(`/api/wholesale/orders/${orderId}/history`);
      const data = await res.json();
      return data;
    },
    enabled: !!orderId,
    retry: false,
  });

  const handleSearch = () => {
    if (searchNumber.trim()) {
      setOrderNumber(searchNumber.trim().toUpperCase());
    }
  };

  const order = orderData?.order;
  const history = historyData?.history || [];
  const orderStatus = order?.status as OrderStatus;
  const statusInfo = orderStatus ? ORDER_STATUS_CONFIG[orderStatus] : null;
  const StatusIcon = orderStatus ? statusIcons[orderStatus] : FileText;

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Track Your Order" description="Check the status of your custom apparel order. Enter your order number to see production progress, estimated delivery, and tracking information." />
      <div className="container max-w-4xl mx-auto py-8 px-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Track Your Order</h1>
          <p className="text-muted-foreground">
            Enter your order number to view status and details
          </p>
        </div>

        <Card className="mb-8">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Label htmlFor="orderNumber" className="sr-only">Order Number</Label>
                <Input
                  id="orderNumber"
                  data-testid="input-order-number"
                  placeholder="Enter order number (e.g., NPS-ABC123-XYZ)"
                  value={searchNumber}
                  onChange={(e) => setSearchNumber(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
              </div>
              <Button onClick={handleSearch} data-testid="button-search-order">
                <Search className="w-4 h-4 mr-2" />
                Search
              </Button>
            </div>
          </CardContent>
        </Card>

        {isLoading && (
          <Card>
            <CardContent className="py-12 text-center">
              <div className="animate-pulse">
                <Clock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Searching for your order...</p>
              </div>
            </CardContent>
          </Card>
        )}

        {error && orderNumber && (
          <Card>
            <CardContent className="py-12 text-center">
              <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
              <h3 className="text-lg font-semibold mb-2">Order Not Found</h3>
              <p className="text-muted-foreground">
                We couldn't find an order with number "{orderNumber}". Please check the number and try again.
              </p>
            </CardContent>
          </Card>
        )}

        {order && statusInfo && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl" data-testid="text-order-number">
                      Order {order.orderNumber}
                    </CardTitle>
                    <CardDescription>
                      Placed on {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "Unknown"}
                    </CardDescription>
                  </div>
                  <Badge variant={getStatusVariant(orderStatus)} className="w-fit" data-testid="badge-order-status">
                    <StatusIcon className="w-4 h-4 mr-2" />
                    {statusInfo.label}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <OrderProgress currentStatus={orderStatus} />
                
                <Separator />
                
                {(() => {
                  // Try to parse notes as admin quote JSON
                  let quoteData: { type?: string; items?: any[]; fees?: any[]; customerNotes?: string; mockups?: { name: string; imageUrl: string }[]; overheadAmount?: number; overheadBaked?: boolean; rushFeeAmount?: number; rushOrder?: boolean; salesTax?: number; taxExempt?: boolean; shippingCost?: number; shippingMethod?: string; creditCardFeeEnabled?: boolean; creditCardFeeRate?: number; creditCardFeeAmount?: number; customerDiscountPercent?: number; customerDiscountAmount?: number; manualDiscountAmount?: number; manualDiscountType?: string; manualDiscountValue?: number; manualDiscountNote?: string; itemTotal?: number; totalQuantity?: number; feesTotal?: number } | null = null;
                  try {
                    if (order.notes && order.notes.startsWith('{')) {
                      quoteData = JSON.parse(order.notes);
                    }
                  } catch {}
                  
                  const isAdminQuote = quoteData?.type === 'admin_quote';
                  
                  const needsOverheadAdjust = isAdminQuote && quoteData && !quoteData.overheadBaked && (quoteData.overheadAmount || 0) > 0;
                  const ohMultiplier = (() => {
                    if (!needsOverheadAdjust || !quoteData) return 1;
                    const baseItems = (quoteData.items || []).reduce((s: number, it: any) => s + Number(it.total || 0), 0);
                    const baseFees = (quoteData.fees || []).reduce((s: number, f: any) => s + Number(f.total || f.quantity * f.amount || 0), 0);
                    const baseRush = quoteData.rushFeeAmount || 0;
                    const baseSum = baseItems + baseFees + baseRush;
                    return baseSum > 0 ? (baseSum + (quoteData.overheadAmount || 0)) / baseSum : 1;
                  })();
                  
                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <h4 className="font-medium mb-3">Contact Information</h4>
                          <div className="space-y-2 text-sm">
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
                        <div>
                          <h4 className="font-medium mb-3">Order Summary</h4>
                          <div className="space-y-2 text-sm">
                            <p><span className="text-muted-foreground">Total Items:</span> {order.quantity}</p>
                            {!isAdminQuote && (
                              <>
                                <p><span className="text-muted-foreground">Product:</span> {order.garmentStyle}</p>
                                <p><span className="text-muted-foreground">Color:</span> {order.garmentColor}</p>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Admin Quote Items Display */}
                      {isAdminQuote && quoteData?.items && quoteData.items.length > 0 && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-medium mb-3">Items</h4>
                            <div className="space-y-4">
                              {quoteData.items.map((item: any, idx: number) => {
                                const itemQty = item.quantity || Object.values(item.sizeQuantities || {}).reduce((sum: number, q: any) => sum + (Number(q) || 0), 0);
                                const displayTotal = Number(item.total || 0) * ohMultiplier;
                                const pricePerUnit = itemQty > 0 ? displayTotal / itemQty : 0;
                                const methodLabels: Record<string, string> = { screen: 'Screen Print', dtf: 'DTF Transfer', embroidery: 'Embroidery' };
                                const colorImg = item.color && item.colorData?.length
                                  ? item.colorData.find((c: any) => c.colorName === item.color)?.colorFrontImage
                                  : null;
                                const mockupImg = quoteData!.mockups?.find(m => m.imageUrl)?.imageUrl;
                                const displayImg = colorImg || mockupImg || item.imageUrl;

                                return (
                                  <div key={idx} className="bg-muted/50 rounded-lg p-4" data-testid={`card-quote-item-${idx}`}>
                                    <div className="flex gap-4">
                                      {displayImg && (
                                        <div className="flex-shrink-0">
                                          <img
                                            src={displayImg}
                                            alt={item.productName || 'Product'}
                                            className="w-16 h-16 object-contain rounded-md bg-background"
                                            data-testid={`img-product-${idx}`}
                                          />
                                        </div>
                                      )}
                                      <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start gap-2 flex-wrap">
                                          <div>
                                            <p className="font-medium" data-testid={`text-item-name-${idx}`}>{item.productName || item.description}</p>
                                            {item.color && <p className="text-sm text-muted-foreground">{item.color}</p>}
                                          </div>
                                          <div className="text-right flex-shrink-0">
                                            <p className="font-semibold" data-testid={`text-item-total-${idx}`}>${displayTotal.toFixed(2)}</p>
                                            {itemQty > 0 && (
                                              <p className="text-xs text-muted-foreground" data-testid={`text-item-ppu-${idx}`}>
                                                ${pricePerUnit.toFixed(2)}/ea
                                              </p>
                                            )}
                                          </div>
                                        </div>

                                        {item.sizeQuantities && (
                                          <div className="flex flex-wrap gap-1.5 mt-2">
                                            {Object.entries(item.sizeQuantities).filter(([_, qty]) => Number(qty) > 0).map(([size, qty]) => (
                                              <Badge key={size} variant="secondary" className="text-xs">
                                                {size}: {String(qty)}
                                              </Badge>
                                            ))}
                                          </div>
                                        )}

                                        {item.imprints && item.imprints.length > 0 && (
                                          <div className="mt-3 space-y-2">
                                            <p className="text-xs font-medium text-muted-foreground">Print Locations</p>
                                            <div className="flex flex-wrap gap-2">
                                              {item.imprints.map((imp: any, i: number) => (
                                                <Badge key={i} variant="outline" className="text-xs gap-1">
                                                  {imp.location} — {methodLabels[imp.method] || imp.method}
                                                  {imp.method === 'screen' && imp.colors > 0 && ` (${imp.colors} color${imp.colors > 1 ? 's' : ''})`}
                                                  {imp.method === 'embroidery' && imp.stitchCount && ` (${imp.stitchCount}k stitches)`}
                                                </Badge>
                                              ))}
                                            </div>

                                            {item.imprints.some((imp: any) => imp.artworkUrl) && (
                                              <div className="mt-2">
                                                <p className="text-xs font-medium text-muted-foreground mb-1.5">Artwork</p>
                                                <div className="flex flex-wrap gap-2 items-start">
                                                  {item.imprints.filter((imp: any) => imp.artworkUrl).map((imp: any, i: number) => {
                                                    const isImage = imp.artworkUrl?.startsWith('data:image/') || /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(imp.artworkUrl || '');
                                                    return (
                                                      <div key={i} className="flex items-center gap-2 bg-background rounded-md p-1.5 border">
                                                        {isImage ? (
                                                          <img
                                                            src={imp.artworkUrl}
                                                            alt={`${imp.location} artwork`}
                                                            className="w-12 h-12 object-contain"
                                                            data-testid={`img-artwork-${idx}-${i}`}
                                                          />
                                                        ) : (
                                                          <div className="w-12 h-12 flex items-center justify-center bg-muted rounded">
                                                            <FileText className="h-5 w-5 text-muted-foreground" />
                                                          </div>
                                                        )}
                                                        <div className="text-xs">
                                                          <p className="font-medium">{imp.location}</p>
                                                          {imp.artworkFileName && (
                                                            <p className="text-muted-foreground truncate max-w-[120px]">{imp.artworkFileName}</p>
                                                          )}
                                                        </div>
                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )}

                      {/* Mockup Previews */}
                      {isAdminQuote && quoteData?.mockups && quoteData.mockups.length > 0 && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-medium mb-3">Mockups</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {quoteData.mockups.filter(m => m.imageUrl).map((mockup, idx) => (
                                <div key={idx} className="bg-muted/50 rounded-lg overflow-visible" data-testid={`card-mockup-${idx}`}>
                                  <img
                                    src={mockup.imageUrl}
                                    alt={mockup.name || `Mockup ${idx + 1}`}
                                    className="w-full h-auto object-contain max-h-64 rounded-t-lg"
                                    data-testid={`img-mockup-${idx}`}
                                  />
                                  {mockup.name && (
                                    <p className="text-xs text-muted-foreground text-center p-2">{mockup.name}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      )}

                      <Separator />

                      <div>
                        <h4 className="font-medium mb-3">Pricing</h4>
                        <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                          {isAdminQuote && quoteData ? (() => {
                            const itemsTotal = (quoteData.items || []).reduce((sum: number, item: any) => sum + Number(item.total || 0), 0) * ohMultiplier;
                            const totalQty = quoteData.totalQuantity || Number(order.quantity) || 0;
                            return (
                              <>
                                <div className="flex justify-between gap-2 text-sm">
                                  <p className="text-muted-foreground">Items ({totalQty} pcs)</p>
                                  <p>${itemsTotal.toFixed(2)}</p>
                                </div>
                                {quoteData.fees && quoteData.fees.length > 0 && (
                                  <>
                                    {quoteData.fees.map((fee: any, i: number) => {
                                      const feeTotal = Number(fee.total || fee.quantity * fee.amount || 0) * ohMultiplier;
                                      return (
                                        <div key={i} className="flex justify-between gap-2 text-sm">
                                          <p className="text-muted-foreground">{fee.name || 'Fee'}</p>
                                          <p>${feeTotal.toFixed(2)}</p>
                                        </div>
                                      );
                                    })}
                                  </>
                                )}
                                {(quoteData.rushFeeAmount || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">Rush Fee</p>
                                    <p>${((quoteData.rushFeeAmount || 0) * ohMultiplier).toFixed(2)}</p>
                                  </div>
                                )}
                                {(quoteData.shippingCost || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">Shipping{quoteData.shippingMethod ? ` (${quoteData.shippingMethod})` : ''}</p>
                                    <p>${(quoteData.shippingCost || 0).toFixed(2)}</p>
                                  </div>
                                )}
                                {(quoteData.salesTax || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">Sales Tax</p>
                                    <p>${(quoteData.salesTax || 0).toFixed(2)}</p>
                                  </div>
                                )}
                                {(quoteData.customerDiscountAmount || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">Discount ({((quoteData.customerDiscountPercent || 0) * 100).toFixed(0)}%)</p>
                                    <p className="text-green-600 dark:text-green-400">-${(quoteData.customerDiscountAmount || 0).toFixed(2)}</p>
                                  </div>
                                )}
                                {(quoteData.manualDiscountAmount || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">
                                      Discount{quoteData.manualDiscountType === "percentage" ? ` (${quoteData.manualDiscountValue}%)` : ""}
                                      {quoteData.manualDiscountNote ? ` — ${quoteData.manualDiscountNote}` : ""}
                                    </p>
                                    <p className="text-green-600 dark:text-green-400">-${(quoteData.manualDiscountAmount || 0).toFixed(2)}</p>
                                  </div>
                                )}
                                {(quoteData.creditCardFeeAmount || 0) > 0 && (
                                  <div className="flex justify-between gap-2 text-sm">
                                    <p className="text-muted-foreground">Credit Card Fee ({quoteData.creditCardFeeRate || 3}%)</p>
                                    <p>${(quoteData.creditCardFeeAmount || 0).toFixed(2)}</p>
                                  </div>
                                )}
                                <Separator />
                              </>
                            );
                          })() : null}
                          <div className="flex justify-between gap-2 text-sm">
                            <p className="font-medium">Total Due</p>
                            <p className="font-semibold" data-testid="text-total-price">${parseFloat(order.totalPrice).toFixed(2)}</p>
                          </div>
                          <div className="flex justify-between gap-2 text-sm">
                            <p className="text-muted-foreground">Paid</p>
                            <p>${parseFloat(order.paidAmount || "0").toFixed(2)}</p>
                          </div>
                          <Separator />
                          <div className="flex justify-between gap-2 font-bold text-primary">
                            <p>Amount Outstanding</p>
                            <p data-testid="text-outstanding">${(parseFloat(order.totalPrice) - parseFloat(order.paidAmount || "0")).toFixed(2)}</p>
                          </div>
                        </div>
                      </div>

                      {/* Show customer notes for admin quotes, or raw notes for regular orders */}
                      {isAdminQuote && quoteData?.customerNotes && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-medium mb-2">Notes</h4>
                            <p className="text-sm text-muted-foreground">{quoteData.customerNotes}</p>
                          </div>
                        </>
                      )}
                      {!isAdminQuote && order.notes && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-medium mb-2">Notes</h4>
                            <p className="text-sm text-muted-foreground">{order.notes}</p>
                          </div>
                        </>
                      )}
                    </>
                  );
                })()}
              </CardContent>
            </Card>

            {order.trackingNumber && (() => {
              const carriers: Record<string, { label: string; url: string }> = {
                usps: { label: "USPS", url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=" },
                ups: { label: "UPS", url: "https://www.ups.com/track?tracknum=" },
                fedex: { label: "FedEx", url: "https://www.fedex.com/fedextrack/?trknbr=" },
                dhl: { label: "DHL", url: "https://www.dhl.com/us-en/home/tracking.html?tracking-id=" },
                other: { label: "Carrier", url: "" },
              };
              const carrierKey = order.trackingCarrier || "usps";
              const carrierData = carriers[carrierKey] || carriers.other;
              const trackingUrl = carrierData.url ? `${carrierData.url}${order.trackingNumber}` : null;

              return (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Truck className="w-5 h-5" />
                      Shipping Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-lg bg-muted/50">
                      <Package className="w-8 h-8 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline">{carrierData.label}</Badge>
                          <span className="font-mono text-sm" data-testid="text-customer-tracking-number">
                            {order.trackingNumber}
                          </span>
                        </div>
                        {trackingUrl && (
                          <a
                            href={trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                            data-testid="link-customer-track-package"
                          >
                            Track Your Package <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}

            {history.length > 0 && (() => {
              const MAX_VISIBLE = 3;
              const visibleHistory = showFullHistory ? history : history.slice(0, MAX_VISIBLE);
              const hasMore = history.length > MAX_VISIBLE;

              return (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Order History</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1.5">
                      {visibleHistory.map((entry) => {
                        const entryStatusKey = entry.status as OrderStatus;
                        const entryStatusInfo = ORDER_STATUS_CONFIG[entryStatusKey] || ORDER_STATUS_CONFIG.quote;
                        const EntryIcon = statusIcons[entryStatusKey] || FileText;
                        return (
                          <div key={entry.id} className="flex gap-2.5 items-center py-1">
                            <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                              <EntryIcon className="w-3 h-3" />
                            </div>
                            <div className="flex-1 min-w-0 flex items-baseline gap-2 flex-wrap">
                              <span className="text-sm font-medium">{entryStatusInfo.label}</span>
                              {entry.note && (
                                <span className="text-xs text-muted-foreground">{formatHistoryNote(entry.note)}</span>
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                              {new Date(entry.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {hasMore && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full mt-2 text-xs"
                        data-testid="button-toggle-history"
                        onClick={() => setShowFullHistory(!showFullHistory)}
                      >
                        {showFullHistory ? "Show less" : `Show all ${history.length} entries`}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            {order.status !== "cancelled" && (() => {
              const totalPrice = parseFloat(order.totalPrice);
              const paidAmount = parseFloat(order.paidAmount || "0");
              const remainingBalance = totalPrice - paidAmount;
              const isFullyPaid = remainingBalance <= 0;

              if (isFullyPaid) return null;

              const isEarlyStage = order.status === "quote" || order.status === "pending_payment";
              const showDepositOptions = isEarlyStage && paidAmount === 0;

              return (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Payment</CardTitle>
                    <CardDescription>
                      {showDepositOptions
                        ? "Pay a 50% deposit to start production, or pay in full."
                        : `You have an outstanding balance of $${remainingBalance.toFixed(2)}.`
                      }
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col sm:flex-row gap-4">
                      {showDepositOptions ? (
                        <>
                          <Button 
                            className="flex-1"
                            disabled={paymentLoading}
                            data-testid="button-pay-deposit"
                            onClick={async () => {
                              setPaymentLoading(true);
                              try {
                                const res = await fetch(`/api/wholesale/orders/${order.id}/checkout`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ depositType: "deposit" }),
                                });
                                const data = await res.json();
                                if (data.url) window.location.href = data.url;
                                else setPaymentLoading(false);
                              } catch { setPaymentLoading(false); }
                            }}
                          >
                            {paymentLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</> : `Pay 50% Deposit ($${(totalPrice * 0.5).toFixed(2)})`}
                          </Button>
                          <Button 
                            variant="outline" 
                            className="flex-1"
                            disabled={paymentLoading}
                            data-testid="button-pay-full"
                            onClick={async () => {
                              setPaymentLoading(true);
                              try {
                                const res = await fetch(`/api/wholesale/orders/${order.id}/checkout`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ depositType: "full" }),
                                });
                                const data = await res.json();
                                if (data.url) window.location.href = data.url;
                                else setPaymentLoading(false);
                              } catch { setPaymentLoading(false); }
                            }}
                          >
                            {paymentLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</> : `Pay Full Amount ($${totalPrice.toFixed(2)})`}
                          </Button>
                        </>
                      ) : (
                        <Button 
                          className="flex-1"
                          disabled={paymentLoading}
                          data-testid="button-pay-remaining"
                          onClick={async () => {
                            setPaymentLoading(true);
                            try {
                              const res = await fetch(`/api/wholesale/orders/${order.id}/checkout`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ depositType: "remaining" }),
                              });
                              const data = await res.json();
                              if (data.url) window.location.href = data.url;
                              else setPaymentLoading(false);
                            } catch { setPaymentLoading(false); }
                          }}
                        >
                          {paymentLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</> : `Pay Outstanding Balance ($${remainingBalance.toFixed(2)})`}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
