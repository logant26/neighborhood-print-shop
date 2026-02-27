import { useState } from "react";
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
import { Loader2, CreditCard, FileText, UserPlus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { PrintMethod, ShippingMethod } from "@shared/pricing";
import SEOHead from "@/components/SEOHead";

interface OrderData {
  garment: string;
  garmentId: string;
  selectedColor: string;
  garmentCost: number;
  quantity: number;
  locations: { location: string; colors: number }[];
  colors: number;
  stitchCount?: number;
  rushOrder?: boolean;
  printMethod: PrintMethod;
  artworkWidth?: number;
  artworkHeight?: number;
  isComplete?: boolean;
  shippingMethod?: ShippingMethod;
  sizeQuantities?: Record<string, number>;
}

interface CouponInfo {
  id: string;
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: string;
}

export default function Wholesale() {
  const { toast } = useToast();
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState<'quote' | 'pay'>('quote');
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    phone: "",
    organization: "",
    notes: "",
  });
  const [createAccount, setCreateAccount] = useState(false);
  const [accountForm, setAccountForm] = useState({
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [quoteData, setQuoteData] = useState<OrderData>({
    garment: "Select a garment",
    garmentId: "",
    selectedColor: "",
    garmentCost: 0,
    quantity: 0,
    locations: [],
    colors: 1,
    stitchCount: 7000,
    rushOrder: false,
    printMethod: 'screen',
    artworkWidth: 10,
    artworkHeight: 12,
    isComplete: false,
    shippingMethod: 'standard',
    sizeQuantities: {},
  });
  const [appliedCoupon, setAppliedCoupon] = useState<CouponInfo | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);

  const submitQuoteMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/wholesale/orders", data);
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Mark abandoned cart as recovered
      try {
        await apiRequest("POST", "/api/abandoned-cart/recover", { email: variables.contactEmail });
      } catch (e) { /* ignore */ }
      
      setShowContactDialog(false);
      toast({
        title: "Quote Request Submitted",
        description: "We'll review your order and contact you within 24 hours with a detailed quote.",
      });
      resetForm();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit quote request. Please try again.",
        variant: "destructive",
      });
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/wholesale/checkout", data);
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Mark abandoned cart as recovered
      try {
        await apiRequest("POST", "/api/abandoned-cart/recover", { email: variables.contactEmail });
      } catch (e) { /* ignore */ }
      
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to start checkout. Please try again or request a quote instead.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setContactForm({
      name: "",
      email: "",
      phone: "",
      organization: "",
      notes: "",
    });
    setAccountForm({
      username: "",
      password: "",
      confirmPassword: "",
    });
    setCreateAccount(false);
    setAppliedCoupon(null);
    setCouponDiscount(0);
  };

  const handleCouponApply = (coupon: CouponInfo, discount: number) => {
    setAppliedCoupon(coupon);
    setCouponDiscount(discount);
    toast({
      title: "Coupon Applied",
      description: `Discount of $${discount.toFixed(2)} applied!`,
    });
  };

  const handleCouponRemove = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
  };

  const handleRequestQuote = () => {
    if (quoteData.quantity < 12) {
      toast({
        title: "Minimum Order Required",
        description: "Please order at least 12 units to continue.",
        variant: "destructive",
      });
      return;
    }
    setDialogMode('quote');
    setShowContactDialog(true);
  };

  const handlePayNow = () => {
    if (quoteData.quantity < 12) {
      toast({
        title: "Minimum Order Required",
        description: "Please order at least 12 units to continue.",
        variant: "destructive",
      });
      return;
    }
    setDialogMode('pay');
    setShowContactDialog(true);
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();

    if (createAccount) {
      if (!accountForm.username || !accountForm.password) {
        toast({
          title: "Missing account details",
          description: "Please enter a username and password.",
          variant: "destructive",
        });
        return;
      }
      if (accountForm.password !== accountForm.confirmPassword) {
        toast({
          title: "Passwords don't match",
          description: "Please make sure your passwords match.",
          variant: "destructive",
        });
        return;
      }
      if (accountForm.password.length < 6) {
        toast({
          title: "Password too short",
          description: "Password must be at least 6 characters.",
          variant: "destructive",
        });
        return;
      }

      try {
        const registerResponse = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: accountForm.username,
            email: contactForm.email,
            password: accountForm.password,
            firstName: contactForm.name.split(' ')[0],
            lastName: contactForm.name.split(' ').slice(1).join(' '),
            phone: contactForm.phone,
          }),
          credentials: "include",
        });
        const registerResult = await registerResponse.json();
        if (!registerResult.success) {
          toast({
            title: "Account creation failed",
            description: registerResult.message || "Could not create account",
            variant: "destructive",
          });
          return;
        }
        toast({
          title: "Account created!",
          description: "You can now track your orders and manage artwork.",
        });
      } catch (error) {
        toast({
          title: "Account creation failed",
          description: "Could not create account. Proceeding as guest.",
          variant: "destructive",
        });
      }
    }
    
    const printLocations = quoteData.locations.length > 0 
      ? quoteData.locations.map(loc => ({
          location: loc.location,
          colors: loc.colors,
        }))
      : [{ location: "Front Center", colors: quoteData.colors }];

    const orderData = {
      garmentStyle: quoteData.garment,
      garmentColor: quoteData.selectedColor || (quoteData.garment.includes(' - ') ? quoteData.garment.split(' - ').slice(1).join(' - ') : "To be discussed"),
      garmentCost: quoteData.garmentCost,
      quantity: quoteData.quantity,
      printLocations,
      rushOrder: quoteData.rushOrder,
      printMethod: quoteData.printMethod,
      artworkWidth: quoteData.artworkWidth,
      artworkHeight: quoteData.artworkHeight,
      stitchCount: quoteData.stitchCount,
      shippingMethod: quoteData.shippingMethod,
      sizeQuantities: quoteData.sizeQuantities,
      contactName: contactForm.name,
      contactEmail: contactForm.email,
      contactPhone: contactForm.phone || undefined,
      organizationName: contactForm.organization || undefined,
      notes: contactForm.notes || undefined,
    };

    if (dialogMode === 'pay') {
      checkoutMutation.mutate(orderData);
    } else {
      submitQuoteMutation.mutate(orderData);
    }
  };

  const isOrderReady = quoteData.isComplete && quoteData.quantity >= 12;
  const isPending = submitQuoteMutation.isPending || checkoutMutation.isPending;

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Wholesale Custom Apparel Orders" description="Order custom printed apparel in bulk. Screen printing, DTF, and embroidery for businesses, teams, events, and organizations. Get a free quote today." />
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
                  stitchCount: data.stitchCount,
                  rushOrder: data.rushOrder,
                  printMethod: data.printMethod,
                  artworkWidth: data.artworkWidth,
                  artworkHeight: data.artworkHeight,
                  isComplete: data.isComplete,
                  shippingMethod: data.shippingMethod,
                  sizeQuantities: data.sizeQuantities,
                })}
                onSubmit={handlePayNow}
                onRequestQuote={handleRequestQuote}
              />
            </div>
            <div>
              <QuoteCalculator
                garmentName={quoteData.garment}
                garmentCost={quoteData.garmentCost}
                quantity={quoteData.quantity || 1}
                printLocations={quoteData.locations.length || 1}
                colorCount={quoteData.colors}
                printMethod={quoteData.printMethod}
                artworkWidth={quoteData.artworkWidth}
                artworkHeight={quoteData.artworkHeight}
                stitchCount={quoteData.stitchCount}
                rushOrder={quoteData.rushOrder}
                shippingMethod={quoteData.shippingMethod}
                sizeQuantities={quoteData.sizeQuantities}
                onRequestQuote={handleRequestQuote}
                onPayNow={isOrderReady ? handlePayNow : undefined}
                appliedCoupon={appliedCoupon}
                couponDiscount={couponDiscount}
                onCouponApply={handleCouponApply}
                onCouponRemove={handleCouponRemove}
              />
            </div>
          </div>
        </div>
      </main>

      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {dialogMode === 'pay' ? (
                <>
                  <CreditCard className="h-5 w-5" />
                  Complete Your Order
                </>
              ) : (
                <>
                  <FileText className="h-5 w-5" />
                  Request a Quote
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === 'pay' 
                ? "Enter your contact details to proceed to secure checkout."
                : "Please provide your contact details so we can send you a detailed quote."
              }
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

            <div className="border-t pt-4">
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="create-account" 
                  checked={createAccount}
                  onCheckedChange={(checked) => setCreateAccount(checked as boolean)}
                  data-testid="checkbox-create-account"
                />
                <Label htmlFor="create-account" className="text-sm font-normal cursor-pointer">
                  Create an account to track orders and manage artwork
                </Label>
              </div>

              {createAccount && (
                <div className="mt-4 space-y-3 p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <UserPlus className="h-4 w-4" />
                    Account Details
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username">Username *</Label>
                    <Input
                      id="username"
                      value={accountForm.username}
                      onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                      placeholder="Choose a username"
                      data-testid="input-account-username"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password *</Label>
                    <Input
                      id="password"
                      type="password"
                      value={accountForm.password}
                      onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                      placeholder="At least 6 characters"
                      data-testid="input-account-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password *</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      value={accountForm.confirmPassword}
                      onChange={(e) => setAccountForm({ ...accountForm, confirmPassword: e.target.value })}
                      placeholder="Confirm your password"
                      data-testid="input-account-confirm-password"
                    />
                  </div>
                </div>
              )}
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
                disabled={isPending}
                data-testid="button-submit-contact"
              >
                {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {dialogMode === 'pay' ? 'Proceed to Payment' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
