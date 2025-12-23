import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import Footer from "@/components/Footer";
import DesignEditor from "@/components/DesignEditor";
import { ArrowLeft, ShoppingCart, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Design() {
  const { toast } = useToast();
  const [hasDesign, setHasDesign] = useState(false);

  const handleDesignUpdate = (elements: any[]) => {
    setHasDesign(elements.length > 0);
  };

  const handleSaveDesign = () => {
    toast({
      title: "Design Saved",
      description: "Your design has been saved. Continue to the order builder to complete your order.",
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="bg-muted/30 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Link href="/wholesale">
                    <Button variant="ghost" size="sm" data-testid="button-back-wholesale">
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Back to Wholesale
                    </Button>
                  </Link>
                </div>
                <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-design-title">
                  Design Your Custom Apparel
                </h1>
                <p className="text-lg text-muted-foreground mt-2">
                  Create your design using text, clipart, and templates. Your design will be applied to your order.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" 
                  onClick={handleSaveDesign}
                  disabled={!hasDesign}
                  data-testid="button-save-design"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Design
                </Button>
                <Link href="/wholesale">
                  <Button disabled={!hasDesign} data-testid="button-continue-order">
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Continue to Order
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <DesignEditor onDesignUpdate={handleDesignUpdate} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
