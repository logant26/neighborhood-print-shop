import { useState } from "react";
import { Link } from "wouter";
import OrderBuilder from "@/components/OrderBuilder";
import QuoteCalculator from "@/components/QuoteCalculator";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Palette, ArrowRight } from "lucide-react";

interface OrderData {
  garment: string;
  garmentId: string;
  garmentCost: number;
  quantity: number;
  locations: { location: string; colors: number }[];
  colors: number;
}

export default function Wholesale() {
  const { toast } = useToast();
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    phone: "",
    organization: "",
    notes: "",
  });
  const [quoteData, setQuoteData] = useState<OrderData>({
    garment: "Select a garment",
    garmentId: "",
    garmentCost: 0,
    quantity: 0,
    locations: [],
    colors: 1,
  });

  const submitQuoteMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/wholesale/orders", data);
      return response.json();
    },
    onSuccess: (data) => {
      setShowContactDialog(false);
      toast({
        title: "Quote Request Submitted",
        description: "We'll review your order and contact you within 24 hours with a detailed quote.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit quote request. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleRequestQuote = () => {
    if (quoteData.quantity < 12) {
      toast({
        title: "Minimum Order Required",
        description: "Please order at least 12 units to request a quote.",
        variant: "destructive",
      });
      return;
    }
    setShowContactDialog(true);
  };

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault();
    
    const printLocations = quoteData.locations.length > 0 
      ? quoteData.locations.map(loc => ({
          location: loc.location,
          colors: loc.colors,
        }))
      : [{ location: "Front Center", colors: quoteData.colors }];

    submitQuoteMutation.mutate({
      garmentStyle: quoteData.garment,
      garmentColor: "To be discussed",
      garmentCost: quoteData.garmentCost,
      quantity: quoteData.quantity,
      printLocations,
      contactName: contactForm.name,
      contactEmail: contactForm.email,
      contactPhone: contactForm.phone || undefined,
      organizationName: contactForm.organization || undefined,
      notes: contactForm.notes || undefined,
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-start justify-between gap-6 flex-wrap">
              <div>
                <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-wholesale-title">Wholesale Custom Orders</h1>
                <p className="text-lg text-muted-foreground">
                  Build your custom apparel order with our easy step-by-step process.
                </p>
              </div>
              <Link href="/design" data-testid="link-design-editor">
                <Card className="hover-elevate cursor-pointer max-w-xs">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Palette className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">Design Editor</div>
                      <div className="text-xs text-muted-foreground">Create custom designs with text and clipart</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <OrderBuilder 
                onQuoteUpdate={(data) => setQuoteData({
                  ...quoteData,
                  garment: data.garment,
                  garmentCost: data.garmentCost,
                  quantity: data.quantity,
                  locations: data.locations,
                  colors: data.colors,
                })}
                onSubmit={handleRequestQuote}
              />
            </div>
            <div>
              <QuoteCalculator
                garmentName={quoteData.garment}
                garmentCost={quoteData.garmentCost}
                quantity={quoteData.quantity || 1}
                printLocations={quoteData.locations.length || 1}
                colorCount={quoteData.colors}
                onRequestQuote={handleRequestQuote}
              />
            </div>
          </div>
        </div>
      </main>

      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Contact Information</DialogTitle>
            <DialogDescription>
              Please provide your contact details so we can send you a detailed quote.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitContact} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                required
                data-testid="input-contact-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                required
                data-testid="input-contact-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                data-testid="input-contact-phone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organization">Organization</Label>
              <Input
                id="organization"
                value={contactForm.organization}
                onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                data-testid="input-contact-org"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Additional Notes</Label>
              <Textarea
                id="notes"
                value={contactForm.notes}
                onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
                placeholder="Any special requirements or questions..."
                data-testid="input-contact-notes"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowContactDialog(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="flex-1"
                disabled={submitQuoteMutation.isPending}
                data-testid="button-submit-quote"
              >
                {submitQuoteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Submit Request
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
