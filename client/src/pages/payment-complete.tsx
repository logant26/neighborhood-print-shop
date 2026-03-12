import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { loadStripe } from "@stripe/stripe-js";
import { Loader2, CheckCircle2, AlertCircle, Home, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import SEOHead from "@/components/SEOHead";

type Status = "loading" | "success" | "processing" | "failed";

export default function PaymentComplete() {
  const [, params] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const clientSecret = searchParams.get("payment_intent_client_secret");
  const redirectStatus = searchParams.get("redirect_status");
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!clientSecret) {
      setStatus("failed");
      setMessage("No payment information found.");
      return;
    }

    if (redirectStatus === "succeeded") {
      setStatus("success");
      setMessage("Your payment was confirmed.");
      return;
    }
    if (redirectStatus === "processing") {
      setStatus("processing");
      setMessage("Your payment is processing. We'll email you when it's confirmed.");
      return;
    }
    if (redirectStatus === "requires_payment_method") {
      setStatus("failed");
      setMessage("Payment was not completed. Please try again.");
      return;
    }

    // Verify via Stripe.js if redirect_status isn't in the URL
    async function verify() {
      try {
        const res = await fetch("/api/stripe/config");
        const { publishableKey } = await res.json();
        const stripe = await loadStripe(publishableKey);
        if (!stripe || !clientSecret) { setStatus("failed"); return; }
        const { paymentIntent } = await stripe.retrievePaymentIntent(clientSecret);
        if (!paymentIntent) { setStatus("failed"); return; }
        switch (paymentIntent.status) {
          case "succeeded":
            setStatus("success");
            setMessage("Payment confirmed.");
            break;
          case "processing":
            setStatus("processing");
            setMessage("Your payment is being processed.");
            break;
          default:
            setStatus("failed");
            setMessage("Payment was not completed.");
        }
      } catch {
        setStatus("failed");
        setMessage("Could not verify payment status.");
      }
    }
    verify();
  }, [clientSecret, redirectStatus]);

  const icon =
    status === "loading" ? (
      <Loader2 className="h-14 w-14 animate-spin text-primary" />
    ) : status === "success" ? (
      <CheckCircle2 className="h-14 w-14 text-green-500" />
    ) : status === "processing" ? (
      <Loader2 className="h-14 w-14 animate-spin text-amber-500" />
    ) : (
      <AlertCircle className="h-14 w-14 text-destructive" />
    );

  const heading =
    status === "loading" ? "Confirming payment…"
    : status === "success" ? "Payment Successful!"
    : status === "processing" ? "Payment Processing"
    : "Payment Incomplete";

  const sub =
    status === "loading" ? "Just a moment…"
    : status === "success" ? "Thank you for your order. Check your email for confirmation."
    : status === "processing" ? "We'll send you an email as soon as it clears."
    : message || "Something went wrong. Please contact us if you were charged.";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background">
      <SEOHead title="Payment Complete" description="Order payment confirmation." />
      <div className="max-w-md w-full text-center space-y-6 py-16">
        <div className="flex justify-center">{icon}</div>
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-payment-status">{heading}</h1>
          <p className="text-muted-foreground mt-2">{sub}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/dashboard">
            <Button data-testid="button-go-dashboard">
              <Package className="h-4 w-4 mr-2" /> View My Orders
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" data-testid="button-go-home">
              <Home className="h-4 w-4 mr-2" /> Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
