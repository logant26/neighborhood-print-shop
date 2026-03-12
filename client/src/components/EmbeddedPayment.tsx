import { useState, useEffect } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, AlertCircle, Lock, CreditCard } from "lucide-react";

let stripePromise: ReturnType<typeof loadStripe> | null = null;

async function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    const res = await fetch("/api/stripe/config");
    const { publishableKey } = await res.json();
    if (!publishableKey) return null;
    stripePromise = loadStripe(publishableKey);
  }
  return stripePromise;
}

// ─── Inner checkout form (must be inside <Elements>) ─────────────────────────
function CheckoutForm({
  amount,
  description,
  onSuccess,
  onCancel,
}: {
  amount: number;
  description: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setErrorMsg(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/payment-complete`,
      },
      redirect: "if_required",
    });

    if (error) {
      setErrorMsg(error.message || "Payment failed. Please try again.");
      setSubmitting(false);
    } else if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
      setSucceeded(true);
      setSubmitting(false);
      setTimeout(onSuccess, 1800);
    } else {
      setSubmitting(false);
    }
  };

  if (succeeded) {
    return (
      <div className="flex flex-col items-center py-8 gap-4 text-center">
        <div className="h-16 w-16 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
          <CheckCircle2 className="h-9 w-9 text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h3 className="font-semibold text-lg">Payment Successful!</h3>
          <p className="text-muted-foreground text-sm mt-1">Your payment has been processed. We'll be in touch shortly.</p>
        </div>
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-lg bg-muted/50 border px-4 py-3 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{description}</span>
        <span className="font-bold text-lg">${(amount / 100).toFixed(2)}</span>
      </div>

      <PaymentElement options={{ layout: "tabs" }} />

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          {errorMsg}
        </div>
      )}

      <div className="flex gap-3 pt-1">
        <Button
          type="submit"
          disabled={!stripe || !elements || submitting}
          className="flex-1"
          data-testid="button-confirm-payment"
        >
          {submitting ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing…</>
          ) : (
            <><Lock className="h-4 w-4 mr-2" /> Pay ${(amount / 100).toFixed(2)}</>
          )}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting} data-testid="button-cancel-payment">
          Cancel
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
        <Lock className="h-3 w-3" /> Secured by Stripe · Supports Apple Pay, Google Pay & cards
      </p>
    </form>
  );
}

// ─── Public wrapper ────────────────────────────────────────────────────────────
export interface EmbeddedPaymentProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  clientSecret: string | null;
  amount: number;
  description: string;
  title?: string;
}

export function EmbeddedPayment({
  open,
  onClose,
  onSuccess,
  clientSecret,
  amount,
  description,
  title = "Complete Payment",
}: EmbeddedPaymentProps) {
  const [stripe, setStripe] = useState<Stripe | null>(null);

  useEffect(() => {
    getStripe().then(setStripe);
  }, []);

  const ready = !!stripe && !!clientSecret;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg" data-testid="dialog-embedded-payment">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
        </DialogHeader>

        {!ready ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <Elements
            stripe={stripe}
            options={{
              clientSecret,
              appearance: {
                theme: document.documentElement.classList.contains("dark") ? "night" : "stripe",
                variables: { borderRadius: "8px" },
              },
            }}
          >
            <CheckoutForm
              amount={amount}
              description={description}
              onSuccess={onSuccess}
              onCancel={onClose}
            />
          </Elements>
        )}
      </DialogContent>
    </Dialog>
  );
}
