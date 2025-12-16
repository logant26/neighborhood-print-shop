import { useState } from "react";
import OrderBuilder from "@/components/OrderBuilder";
import QuoteCalculator from "@/components/QuoteCalculator";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";

export default function Wholesale() {
  const { toast } = useToast();
  const [quoteData, setQuoteData] = useState({
    garment: "Select a garment",
    garmentCost: 0,
    quantity: 0,
    locations: 0,
    colors: 1,
  });

  const handleRequestQuote = () => {
    toast({
      title: "Quote Requested",
      description: "We'll send you a detailed quote within 24 hours.",
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-wholesale-title">Wholesale Custom Orders</h1>
            <p className="text-lg text-muted-foreground">
              Build your custom apparel order with our easy step-by-step process.
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <OrderBuilder onQuoteUpdate={setQuoteData} />
            </div>
            <div>
              <QuoteCalculator
                garmentName={quoteData.garment}
                garmentCost={quoteData.garmentCost}
                quantity={quoteData.quantity || 1}
                printLocations={quoteData.locations || 1}
                colorCount={quoteData.colors}
                onRequestQuote={handleRequestQuote}
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
