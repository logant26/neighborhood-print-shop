import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Truck, Package, MapPin, Clock, CheckCircle } from "lucide-react";

export default function Shipping() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Shipping Information" description="Shipping policies and delivery information for custom apparel orders. Free local pickup in Charlotte, NC. Standard and expedited shipping available." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <Truck className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-shipping-title">
                Shipping Information
              </h1>
            </div>
            <p className="text-lg text-muted-foreground">
              Everything you need to know about delivery of your custom apparel.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Shipping Destinations
              </h2>
              <p className="text-muted-foreground mb-4">
                We ship to all 50 US states. Standard shipping is included in your quote for orders 
                within the continental United States. Additional charges may apply for:
              </p>
              <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
                <li>Alaska and Hawaii</li>
                <li>US Territories (Puerto Rico, Guam, etc.)</li>
                <li>International destinations (available upon request)</li>
                <li>Split shipments to multiple addresses</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                Delivery Timeframes
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Standard Shipping</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">5-7 business days</p>
                    <p className="text-sm text-muted-foreground">After production is complete</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Expedited Shipping</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">2-3 business days</p>
                    <p className="text-sm text-muted-foreground">Additional fees apply</p>
                  </CardContent>
                </Card>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                Note: Production time is separate from shipping time. Total turnaround = production + shipping.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                Shipping Carriers
              </h2>
              <p className="text-muted-foreground mb-4">
                We ship via trusted carriers to ensure your order arrives safely:
              </p>
              <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
                <li>UPS Ground (standard orders)</li>
                <li>UPS 2nd Day Air (expedited)</li>
                <li>UPS Next Day Air (rush deliveries)</li>
                <li>FedEx (upon request)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                Tracking Your Order
              </h2>
              <p className="text-muted-foreground mb-4">
                Once your order ships, you'll receive an email with tracking information. You can also 
                track your order anytime using our order tracking page.
              </p>
              <Link href="/track-order">
                <Button variant="outline" data-testid="button-track-order">
                  Track Your Order
                </Button>
              </Link>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Local Pickup</h2>
              <p className="text-muted-foreground mb-4">
                Prefer to pick up your order? Local pickup is available at our Charlotte, NC location 
                at no additional charge. We'll notify you via email when your order is ready.
              </p>
              <div className="bg-muted/30 p-4 rounded-lg">
                <p className="font-medium">Pickup Location</p>
                <p className="text-muted-foreground">Charlotte, NC</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Pickup hours: Monday - Friday, 9am - 5pm
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Shipping Damage</h2>
              <p className="text-muted-foreground mb-4">
                If your package arrives damaged, please:
              </p>
              <ol className="list-decimal list-inside space-y-2 text-muted-foreground ml-4">
                <li>Take photos of the damaged packaging and items</li>
                <li>Keep all packaging materials</li>
                <li>Contact us within 48 hours at support@neighborhoodclt.com</li>
                <li>We'll work with the carrier to file a claim and get you replacements</li>
              </ol>
            </section>
          </div>

          <div className="mt-12 p-6 bg-primary text-primary-foreground rounded-lg text-center">
            <h3 className="font-semibold text-lg mb-2">Questions about shipping?</h3>
            <p className="opacity-90 mb-4">
              Contact our team for custom shipping arrangements or quotes.
            </p>
            <Link href="/contact">
              <Button variant="secondary" data-testid="button-contact">
                Contact Us
              </Button>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
