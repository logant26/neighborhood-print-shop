import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calculator, FileText, Zap } from "lucide-react";

interface QuoteCalculatorProps {
  garmentName: string;
  garmentCost: number;
  quantity: number;
  printLocations: number;
  colorCount: number;
  laborRate?: number;
  setupFee?: number;
  profitMargin?: number;
  rushOrder?: boolean;
  onRequestQuote?: () => void;
}

export default function QuoteCalculator({
  garmentName,
  garmentCost,
  quantity,
  printLocations,
  colorCount,
  laborRate = 2.5,
  setupFee = 25,
  profitMargin = 0,
  rushOrder = false,
  onRequestQuote,
}: QuoteCalculatorProps) {
  // Calculate costs - garmentCost already includes 35% markup from OrderBuilder
  const garmentTotal = garmentCost * quantity;
  const colorCharge = colorCount * 0.50 * quantity;
  const locationCharge = printLocations * 1.00 * quantity;
  const laborTotal = laborRate * quantity;
  const setupTotal = setupFee * printLocations;
  
  const subtotal = garmentTotal + colorCharge + locationCharge + laborTotal + setupTotal;
  const marginAmount = subtotal * profitMargin;
  const baseTotal = subtotal + marginAmount;
  
  // Apply rush order premium (25%)
  const rushFee = rushOrder ? baseTotal * 0.25 : 0;
  const total = baseTotal + rushFee;
  const pricePerUnit = total / quantity;

  // Quantity break pricing (example)
  const getQuantityDiscount = (qty: number) => {
    if (qty >= 100) return 0.15;
    if (qty >= 50) return 0.10;
    if (qty >= 24) return 0.05;
    return 0;
  };

  const discount = getQuantityDiscount(quantity);
  const discountAmount = total * discount;
  const finalTotal = total - discountAmount;
  const finalPricePerUnit = finalTotal / quantity;

  return (
    <Card className="sticky top-20" data-testid="card-quote-calculator">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          Quote Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm">
          <div className="font-medium mb-2">{garmentName}</div>
          <div className="text-muted-foreground">
            Qty: {quantity} | Locations: {printLocations} | Colors: {colorCount}
          </div>
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Garments ({quantity} × ${garmentCost.toFixed(2)})</span>
            <span>${garmentTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Color charges ({colorCount} colors)</span>
            <span>${colorCharge.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Print locations ({printLocations})</span>
            <span>${locationCharge.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Labor</span>
            <span>${laborTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Setup fee</span>
            <span>${setupTotal.toFixed(2)}</span>
          </div>
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>${baseTotal.toFixed(2)}</span>
          </div>
          {rushOrder && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span className="flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Rush fee (25%)
              </span>
              <span>+${rushFee.toFixed(2)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Quantity discount ({(discount * 100).toFixed(0)}%)</span>
              <span>-${discountAmount.toFixed(2)}</span>
            </div>
          )}
        </div>

        <Separator />

        <div className="space-y-1">
          <div className="flex justify-between font-bold text-lg">
            <span>Total</span>
            <span data-testid="text-quote-total">${finalTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Per unit</span>
            <span data-testid="text-quote-per-unit">${finalPricePerUnit.toFixed(2)}</span>
          </div>
        </div>

        {quantity < 24 && (
          <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
            Order 24+ units to unlock quantity discounts!
          </div>
        )}

        <Button className="w-full gap-2" size="lg" onClick={onRequestQuote} data-testid="button-request-quote">
          <FileText className="h-4 w-4" />
          Request Quote
        </Button>
      </CardContent>
    </Card>
  );
}
