import { useState } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, X, Loader2, AlertTriangle, CheckCircle2, Package, Shirt, Palette } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface QuoteOrder {
  orderNumber: string;
  contactName: string;
  organizationName?: string;
  garmentStyle: string;
  garmentColor: string;
  quantity: number;
  sizeBreakdown?: Record<string, number>;
  printLocations: Array<{ location: string; colors?: number; method?: string }>;
  totalPrintColors: number;
  isRushOrder?: boolean;
  rushFee?: string;
  laborCost: string;
  subtotal: string;
  totalPrice: string;
  pricePerItem: string;
  depositAmount?: string;
  estimatedDelivery?: string;
  notes?: string;
  status: string;
  nickname?: string;
}

function formatCurrency(val: string | number | null | undefined): string {
  const num = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num);
}

function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "TBD";
  return new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default function ApproveQuote() {
  const { token } = useParams<{ token: string }>();
  const { toast } = useToast();
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [changeNotes, setChangeNotes] = useState("");
  const [done, setDone] = useState<"approved" | "rejected" | null>(null);

  const { data, isLoading, error } = useQuery<{ success: boolean; order: QuoteOrder }>({
    queryKey: [`/api/approve/quote/${token}`],
  });

  const approveMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/approve/quote/${token}/approve`),
    onSuccess: () => setDone("approved"),
    onError: () => toast({ title: "Error", description: "Could not approve quote. Please try again.", variant: "destructive" }),
  });

  const rejectMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/approve/quote/${token}/reject`, { notes: changeNotes }),
    onSuccess: () => setDone("rejected"),
    onError: () => toast({ title: "Error", description: "Could not submit changes. Please try again.", variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive" />
            <h2 className="text-xl font-semibold mb-2">Quote Not Found</h2>
            <p className="text-muted-foreground">This quote link may have expired or is invalid. Please contact us at support@neighborhoodclt.com.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const order = data.order;

  if (done === "approved") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-lg w-full">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle2 className="h-16 w-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-2xl font-bold mb-2">Quote Approved!</h2>
            <p className="text-muted-foreground mb-4">
              Thank you, <strong>{order.contactName}</strong>! Your quote for order <strong>{order.orderNumber}</strong> has been approved.
            </p>
            <p className="text-sm text-muted-foreground">Our team has been notified and will begin working on your art proof. We'll send you an email when it's ready for review.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (done === "rejected") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-lg w-full">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle2 className="h-16 w-16 mx-auto mb-4 text-blue-500" />
            <h2 className="text-2xl font-bold mb-2">Changes Requested</h2>
            <p className="text-muted-foreground mb-4">
              We've received your notes and will revise the quote for order <strong>{order.orderNumber}</strong>.
            </p>
            <p className="text-sm text-muted-foreground">Our team will reach out to you soon with an updated quote.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (order.status !== "quote_sent") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500" />
            <h2 className="text-xl font-semibold mb-2">Already Processed</h2>
            <p className="text-muted-foreground">This quote has already been reviewed. Contact us at support@neighborhoodclt.com if you have questions.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sizeBreakdown = order.sizeBreakdown as Record<string, number> | null;

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <div className="bg-[#1a1a2e] text-white py-6 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="h-8 w-8 rounded-md bg-white/20 flex items-center justify-center font-bold text-sm">NPS</div>
            <span className="font-semibold text-lg">Neighborhood Print Shop</span>
          </div>
          <p className="text-white/70 text-sm">Quote ready for your review</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 py-8 space-y-6">
        {/* Hero */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <Badge variant="secondary" className="mb-2">Quote #{order.orderNumber}</Badge>
                <h1 className="text-2xl font-bold">{order.nickname || order.garmentStyle}</h1>
                {order.organizationName && <p className="text-muted-foreground">{order.organizationName}</p>}
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Order Total</p>
                <p className="text-3xl font-bold text-green-600">{formatCurrency(order.totalPrice)}</p>
                <p className="text-sm text-muted-foreground">{formatCurrency(order.pricePerItem)}/item</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Order Details */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shirt className="h-4 w-4" /> Order Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Garment</p>
                <p className="font-medium">{order.garmentStyle}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Color</p>
                <p className="font-medium">{order.garmentColor}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Quantity</p>
                <p className="font-medium">{order.quantity} pieces</p>
              </div>
              {order.estimatedDelivery && (
                <div>
                  <p className="text-muted-foreground">Est. Delivery</p>
                  <p className="font-medium">{formatDate(order.estimatedDelivery)}</p>
                </div>
              )}
            </div>

            {sizeBreakdown && Object.keys(sizeBreakdown).length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Size Breakdown</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(sizeBreakdown).map(([size, qty]) => (
                      <Badge key={size} variant="outline" className="text-xs">
                        {size}: {qty}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            {order.printLocations.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1">
                    <Palette className="h-3.5 w-3.5" /> Print Locations
                  </p>
                  <div className="space-y-1">
                    {order.printLocations.map((loc, i) => (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <span className="font-medium">{loc.location}</span>
                        <span className="text-muted-foreground">
                          {loc.method || "Screen Print"}{loc.colors ? ` · ${loc.colors} color${loc.colors > 1 ? "s" : ""}` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Pricing Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" /> Pricing Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Garments ({order.quantity} × {formatCurrency(parseFloat(order.subtotal) / order.quantity - parseFloat(order.laborCost) / order.quantity)})</span>
              <span>{formatCurrency(parseFloat(order.subtotal) - parseFloat(order.laborCost))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Decoration / Labor</span>
              <span>{formatCurrency(order.laborCost)}</span>
            </div>
            {order.isRushOrder && order.rushFee && (
              <div className="flex justify-between text-amber-600">
                <span>Rush Fee</span>
                <span>{formatCurrency(order.rushFee)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between font-bold text-base">
              <span>Total</span>
              <span className="text-green-600">{formatCurrency(order.totalPrice)}</span>
            </div>
            {order.depositAmount && parseFloat(order.depositAmount) > 0 && (
              <div className="flex justify-between text-muted-foreground text-xs">
                <span>Deposit due to start</span>
                <span>{formatCurrency(order.depositAmount)}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {order.notes && (
          <Card>
            <CardContent className="pt-4 pb-4">
              <p className="text-sm text-muted-foreground mb-1">Notes from our team</p>
              <p className="text-sm">{order.notes}</p>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons */}
        {!showRejectForm ? (
          <div className="space-y-3">
            <Button
              className="w-full h-12 text-base bg-green-600 hover:bg-green-700"
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
              data-testid="button-approve-quote"
            >
              {approveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Approve Quote
            </Button>
            <Button
              variant="outline"
              className="w-full h-12 text-base border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400"
              onClick={() => setShowRejectForm(true)}
              data-testid="button-request-changes"
            >
              <X className="h-4 w-4 mr-2" />
              Request Changes
            </Button>
          </div>
        ) : (
          <Card className="border-red-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-red-700">Request Changes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Please describe what changes you'd like made to this quote..."
                value={changeNotes}
                onChange={(e) => setChangeNotes(e.target.value)}
                rows={4}
                data-testid="textarea-change-notes"
              />
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowRejectForm(false)}
                  className="flex-1"
                  data-testid="button-cancel-changes"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    if (!changeNotes.trim()) {
                      toast({ title: "Notes Required", description: "Please describe the changes you need.", variant: "destructive" });
                      return;
                    }
                    rejectMutation.mutate();
                  }}
                  disabled={rejectMutation.isPending}
                  data-testid="button-submit-changes"
                >
                  {rejectMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Submit Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground">
          Questions? Contact us at support@neighborhoodclt.com
        </p>
      </div>
    </div>
  );
}
