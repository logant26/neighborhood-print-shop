import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calculator, FileText, Zap, Printer, CreditCard, Truck, Tag, X, Loader2, Check } from "lucide-react";
import { calculateDecorationPricing, calculateShippingCost, type PrintMethod, type ShippingMethod } from "@shared/pricing";
import { apiRequest } from "@/lib/queryClient";

interface CouponInfo {
  id: string;
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: string;
}

interface QuoteCalculatorProps {
  garmentName: string;
  garmentCost: number;
  quantity: number;
  printLocations: number;
  colorCount: number;
  printMethod: PrintMethod;
  artworkWidth?: number;
  artworkHeight?: number;
  stitchCount?: number;
  rushOrder?: boolean;
  shippingMethod?: ShippingMethod;
  sizeQuantities?: Record<string, number>;  // For size upcharges
  onRequestQuote?: () => void;
  onPayNow?: () => void;
  appliedCoupon?: CouponInfo | null;
  couponDiscount?: number;
  onCouponApply?: (coupon: CouponInfo, discount: number) => void;
  onCouponRemove?: () => void;
}

export default function QuoteCalculator({
  garmentName,
  garmentCost,
  quantity,
  printLocations,
  colorCount,
  printMethod,
  artworkWidth = 10,
  artworkHeight = 12,
  stitchCount = 7000,
  rushOrder = false,
  shippingMethod = 'standard',
  sizeQuantities = {},
  onRequestQuote,
  onPayNow,
  appliedCoupon,
  couponDiscount = 0,
  onCouponApply,
  onCouponRemove,
}: QuoteCalculatorProps) {
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  
  // Show $0 when no garment is selected yet
  const hasSelection = garmentCost > 0 && quantity > 0;
  
  const safeQuantity = Math.max(quantity, 1);
  
  const pricing = hasSelection ? calculateDecorationPricing({
    garmentCostPerPiece: garmentCost,
    quantity: safeQuantity,
    printMethod,
    colorCount,
    artworkWidth,
    artworkHeight,
    stitchCount,
    printLocations: Math.max(printLocations, 1),
    rushOrder,
    sizeQuantities,
  }) : { breakdown: { garmentTotal: 0, sizeUpchargeTotal: 0, decorationTotal: 0, handlingTotal: 0, overheadAmount: 0, rushFee: 0 }, total: 0, pricePerPiece: 0 };

  const { breakdown, total, pricePerPiece } = pricing;

  // Calculate shipping cost
  const shippingCost = hasSelection ? calculateShippingCost(shippingMethod, safeQuantity) : 0;

  // Calculate combined subtotal (garments + size upcharges + decoration + handling + overhead)
  const subtotal = breakdown.garmentTotal + breakdown.sizeUpchargeTotal + breakdown.decorationTotal + breakdown.handlingTotal + breakdown.overheadAmount;
  
  // Grand total including shipping (before coupon)
  const totalBeforeDiscount = total + shippingCost;
  
  // Grand total after coupon discount
  const grandTotal = Math.max(0, totalBeforeDiscount - couponDiscount);
  const grandPricePerPiece = hasSelection ? grandTotal / safeQuantity : 0;

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError("Please enter a coupon code");
      return;
    }
    
    setIsValidating(true);
    setCouponError(null);
    
    try {
      const response = await apiRequest("POST", "/api/coupons/validate", {
        code: couponCode.trim(),
        orderTotal: totalBeforeDiscount,
      });
      
      const data = await response.json();
      
      if (data.success && data.coupon && onCouponApply) {
        onCouponApply(data.coupon, parseFloat(data.discount));
        setCouponCode("");
      } else {
        setCouponError(data.error || "Invalid coupon code");
      }
    } catch (error: unknown) {
      if (error instanceof Response) {
        try {
          const errorData = await error.json();
          setCouponError(errorData?.error || "Failed to validate coupon");
        } catch {
          setCouponError("Failed to validate coupon");
        }
      } else if (error instanceof Error) {
        setCouponError(error.message || "Failed to validate coupon");
      } else {
        setCouponError("Failed to validate coupon");
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
    if (onCouponRemove) {
      onCouponRemove();
    }
  };

  return (
    <Card className="sticky top-20" data-testid="card-quote-calculator">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          Quote Estimate
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm">
          <div className="font-medium mb-2">{garmentName}</div>
          <div className="text-muted-foreground">
            Qty: {quantity} | Locations: {printLocations}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="secondary" className="text-xs">
              <Printer className="h-3 w-3 mr-1" />
              {printMethod === 'screen' 
                ? `Screen Print (${colorCount} color${colorCount > 1 ? 's' : ''})` 
                : printMethod === 'embroidery' 
                  ? `Embroidery (${stitchCount.toLocaleString()} stitches)`
                  : 'Digital Print (full-color)'}
            </Badge>
          </div>
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          {breakdown.sizeUpchargeTotal > 0 && (
            <div className="flex justify-between text-muted-foreground text-xs">
              <span className="ml-2">(Includes +${breakdown.sizeUpchargeTotal.toFixed(2)} for extended sizes)</span>
            </div>
          )}
          {rushOrder && breakdown.rushFee > 0 && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span className="flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Rush order
              </span>
              <span>+${breakdown.rushFee.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Truck className="h-3 w-3" />
              {shippingMethod === 'pickup' ? 'Local Pickup' : shippingMethod === 'expedited' ? 'Expedited' : 'Standard'} Shipping
            </span>
            <span>{shippingCost === 0 ? 'Free' : `+$${shippingCost.toFixed(2)}`}</span>
          </div>
          {appliedCoupon && couponDiscount > 0 && (
            <div className="flex justify-between text-green-600 dark:text-green-400">
              <span className="flex items-center gap-1">
                <Tag className="h-3 w-3" />
                {appliedCoupon.code}
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="ml-1 p-0.5 rounded hover:bg-muted"
                  data-testid="button-remove-coupon"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
              <span>-${couponDiscount.toFixed(2)}</span>
            </div>
          )}
        </div>

        <Separator />

        <div className="space-y-1">
          <div className="flex justify-between font-bold text-lg">
            <span>Estimated Total</span>
            <span data-testid="text-quote-total">${grandTotal.toFixed(2)}</span>
          </div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-xs text-green-600 dark:text-green-400">
              <span>You save</span>
              <span data-testid="text-quote-savings">${couponDiscount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Per unit</span>
            <span data-testid="text-quote-per-unit">${grandPricePerPiece.toFixed(2)}</span>
          </div>
        </div>

        {quantity < 12 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-3 text-xs text-amber-700 dark:text-amber-400">
            Minimum order is 12 units for wholesale pricing.
          </div>
        )}

        {onCouponApply && !appliedCoupon && hasSelection && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                placeholder="Coupon code"
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  setCouponError(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && handleValidateCoupon()}
                className="font-mono uppercase text-sm"
                data-testid="input-coupon-code"
              />
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={handleValidateCoupon}
                disabled={isValidating || !couponCode.trim()}
                data-testid="button-apply-coupon"
              >
                {isValidating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
              </Button>
            </div>
            {couponError && (
              <p className="text-xs text-destructive">{couponError}</p>
            )}
          </div>
        )}

        <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
          Final pricing confirmed upon quote request. Volume discounts may apply for larger orders.
        </div>

        {onPayNow ? (
          <div className="space-y-2">
            <Button className="w-full gap-2" size="lg" onClick={onPayNow} data-testid="button-pay-now-quote">
              <CreditCard className="h-4 w-4" />
              Pay Now
            </Button>
            <Button variant="outline" className="w-full gap-2" onClick={onRequestQuote} data-testid="button-request-quote">
              <FileText className="h-4 w-4" />
              Request Quote Instead
            </Button>
          </div>
        ) : (
          <Button className="w-full gap-2" size="lg" onClick={onRequestQuote} data-testid="button-request-quote">
            <FileText className="h-4 w-4" />
            Request Quote
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
