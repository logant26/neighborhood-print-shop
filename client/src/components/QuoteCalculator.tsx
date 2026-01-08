import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calculator, FileText, Zap, Printer, CreditCard, Truck } from "lucide-react";
import { calculateDecorationPricing, calculateShippingCost, type PrintMethod, type ShippingMethod } from "@shared/pricing";

interface QuoteCalculatorProps {
  garmentName: string;
  garmentCost: number;
  quantity: number;
  printLocations: number;
  colorCount: number;
  printMethod: PrintMethod;
  artworkWidth?: number;
  artworkHeight?: number;
  rushOrder?: boolean;
  shippingMethod?: ShippingMethod;
  onRequestQuote?: () => void;
  onPayNow?: () => void;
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
  rushOrder = false,
  shippingMethod = 'standard',
  onRequestQuote,
  onPayNow,
}: QuoteCalculatorProps) {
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
    printLocations: Math.max(printLocations, 1),
    rushOrder,
  }) : { breakdown: { garmentTotal: 0, decorationTotal: 0, handlingTotal: 0, overheadAmount: 0, rushFee: 0 }, total: 0, pricePerPiece: 0 };

  const { breakdown, total, pricePerPiece } = pricing;

  // Calculate shipping cost
  const shippingCost = hasSelection ? calculateShippingCost(shippingMethod, safeQuantity) : 0;

  // Calculate combined subtotal (garments + decoration + handling + overhead)
  const subtotal = breakdown.garmentTotal + breakdown.decorationTotal + breakdown.handlingTotal + breakdown.overheadAmount;
  
  // Grand total including shipping
  const grandTotal = total + shippingCost;
  const grandPricePerPiece = hasSelection ? grandTotal / safeQuantity : 0;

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
              {printMethod === 'screen' ? `Screen Print (${colorCount} color${colorCount > 1 ? 's' : ''})` : 'Digital Print (full-color)'}
            </Badge>
          </div>
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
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
        </div>

        <Separator />

        <div className="space-y-1">
          <div className="flex justify-between font-bold text-lg">
            <span>Estimated Total</span>
            <span data-testid="text-quote-total">${grandTotal.toFixed(2)}</span>
          </div>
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
