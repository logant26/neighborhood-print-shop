import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calculator, FileText, Zap, Printer } from "lucide-react";
import { calculateDecorationPricing, type PrintMethod } from "@shared/pricing";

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
  onRequestQuote?: () => void;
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
  onRequestQuote,
}: QuoteCalculatorProps) {
  const safeQuantity = Math.max(quantity, 1);
  
  const pricing = calculateDecorationPricing({
    garmentCostPerPiece: garmentCost,
    quantity: safeQuantity,
    printMethod,
    colorCount,
    artworkWidth,
    artworkHeight,
    printLocations: Math.max(printLocations, 1),
    rushOrder,
  });

  const { breakdown, total, pricePerPiece } = pricing;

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
            Qty: {quantity} | Locations: {printLocations}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="secondary" className="text-xs">
              <Printer className="h-3 w-3 mr-1" />
              {printMethod === 'screen' ? `Screen Print (${colorCount} color${colorCount > 1 ? 's' : ''})` : 'Digital Print'}
            </Badge>
          </div>
          {printMethod === 'dtf' && (
            <div className="text-xs text-muted-foreground mt-1">
              Artwork: {artworkWidth}" × {artworkHeight}"
            </div>
          )}
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Garments ({safeQuantity} × ${garmentCost.toFixed(2)})</span>
            <span>${breakdown.garmentTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {printMethod === 'screen' 
                ? `Decoration (${colorCount} color${colorCount > 1 ? 's' : ''} × ${printLocations} loc)`
                : `Decoration (${printLocations} location${printLocations > 1 ? 's' : ''})`
              }
            </span>
            <span>${breakdown.decorationTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Handling & Production</span>
            <span>${breakdown.handlingTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Shop overhead (12%)</span>
            <span>${breakdown.overheadAmount.toFixed(2)}</span>
          </div>
        </div>

        <Separator />

        <div className="space-y-2 text-sm">
          {rushOrder && breakdown.rushFee > 0 && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span className="flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Rush fee (25%)
              </span>
              <span>+${breakdown.rushFee.toFixed(2)}</span>
            </div>
          )}
        </div>

        <Separator />

        <div className="space-y-1">
          <div className="flex justify-between font-bold text-lg">
            <span>Total</span>
            <span data-testid="text-quote-total">${total.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Per unit</span>
            <span data-testid="text-quote-per-unit">${pricePerPiece.toFixed(2)}</span>
          </div>
        </div>

        {quantity < 12 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-3 text-xs text-amber-700 dark:text-amber-400">
            Minimum order is 12 units for wholesale pricing.
          </div>
        )}

        <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
          <div className="font-medium mb-1">Pricing includes:</div>
          <ul className="list-disc list-inside space-y-0.5">
            <li>Garment cost with 35% markup</li>
            <li>Decoration (facility cost × 2)</li>
            <li>Handling, QC, and packing</li>
            <li>12% shop overhead</li>
          </ul>
        </div>

        <Button className="w-full gap-2" size="lg" onClick={onRequestQuote} data-testid="button-request-quote">
          <FileText className="h-4 w-4" />
          Request Quote
        </Button>
      </CardContent>
    </Card>
  );
}
