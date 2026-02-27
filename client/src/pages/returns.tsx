import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RotateCcw, AlertCircle, CheckCircle, XCircle, Mail } from "lucide-react";

export default function Returns() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Returns & Exchanges" description="Our returns and exchange policy for custom apparel orders. Quality guarantee on all screen printing, DTF, and embroidery work." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <RotateCcw className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-returns-title">
                Returns & Satisfaction Guarantee
              </h1>
            </div>
            <p className="text-lg text-muted-foreground">
              We stand behind the quality of our work.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4">Our Quality Guarantee</h2>
              <p className="text-muted-foreground mb-4">
                At Neighborhood Print Shop, we take pride in the quality of our custom apparel. 
                Every order is inspected before shipping to ensure it meets our high standards. 
                If something isn't right, we'll make it right.
              </p>
            </section>

            <div className="grid sm:grid-cols-2 gap-4">
              <Card className="border-green-200 dark:border-green-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    We WILL Replace/Refund
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li>Print defects (misprints, ink issues, fading)</li>
                    <li>Wrong items shipped</li>
                    <li>Incorrect quantities</li>
                    <li>Wrong sizes (our error)</li>
                    <li>Damaged in shipping</li>
                    <li>Design placement errors</li>
                  </ul>
                </CardContent>
              </Card>
              <Card className="border-red-200 dark:border-red-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <XCircle className="h-5 w-5 text-red-600" />
                    We Cannot Accept Returns For
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li>Change of mind after production</li>
                    <li>Sizing issues (when ordered correctly)</li>
                    <li>Color variations on monitors vs. print</li>
                    <li>Artwork approved in proof</li>
                    <li>Items damaged after delivery</li>
                    <li>Normal wear and tear</li>
                  </ul>
                </CardContent>
              </Card>
            </div>

            <section>
              <h2 className="text-xl font-semibold mb-4">How to Request a Return or Replacement</h2>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold flex-shrink-0">
                    1
                  </div>
                  <div>
                    <div className="font-medium">Inspect Your Order</div>
                    <div className="text-sm text-muted-foreground">
                      Check your items within 48 hours of delivery. Document any issues with photos.
                    </div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold flex-shrink-0">
                    2
                  </div>
                  <div>
                    <div className="font-medium">Contact Us</div>
                    <div className="text-sm text-muted-foreground">
                      Email support@neighborhoodclt.com with your order number and photos of the issue.
                    </div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold flex-shrink-0">
                    3
                  </div>
                  <div>
                    <div className="font-medium">We Review</div>
                    <div className="text-sm text-muted-foreground">
                      Our team will review your request within 1-2 business days.
                    </div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold flex-shrink-0">
                    4
                  </div>
                  <div>
                    <div className="font-medium">Resolution</div>
                    <div className="text-sm text-muted-foreground">
                      We'll either reprint the affected items, issue a refund, or offer store credit.
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-muted/30 p-6 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <h3 className="font-semibold mb-2">Important: Proof Approval</h3>
                  <p className="text-sm text-muted-foreground">
                    Once you approve a proof, you're confirming the design, colors, and placement are correct. 
                    We cannot accept returns for issues that were visible in the approved proof. Please review 
                    your proofs carefully before approval.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Refund Processing</h2>
              <p className="text-muted-foreground mb-4">
                When a refund is approved:
              </p>
              <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
                <li>Refunds are processed within 5-7 business days</li>
                <li>Credit card refunds may take an additional 3-5 days to appear</li>
                <li>Partial refunds may be issued for partial order issues</li>
                <li>Shipping costs are only refunded if the entire order is defective</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Cancellations</h2>
              <p className="text-muted-foreground mb-4">
                Need to cancel your order? Here's what to know:
              </p>
              <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
                <li><strong>Before proof approval:</strong> Full refund available</li>
                <li><strong>After proof approval, before production:</strong> 50% refund (screen setup costs may apply)</li>
                <li><strong>After production begins:</strong> No refund available</li>
              </ul>
            </section>
          </div>

          <div className="mt-12 p-6 bg-primary text-primary-foreground rounded-lg text-center">
            <h3 className="font-semibold text-lg mb-2">Need Help?</h3>
            <p className="opacity-90 mb-4">
              Contact our support team with any questions about returns or your order.
            </p>
            <a href="mailto:support@neighborhoodclt.com">
              <Button variant="secondary" data-testid="button-email-support">
                <Mail className="mr-2 h-4 w-4" />
                support@neighborhoodclt.com
              </Button>
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
