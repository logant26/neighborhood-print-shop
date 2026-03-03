import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Store, ArrowRight, Palette, DollarSign, Truck, ShoppingBag, Users } from "lucide-react";

export default function DualPathCards() {
  return (
    <section className="py-10 md:py-14 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-paths-title">Three Ways to Work With Us</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Whether you need bulk orders for your team, want to shop our curated retail collection, 
            or create a custom fundraising store - we've got you covered.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          <Card className="relative overflow-hidden hover-elevate">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-bl-full" />
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Package className="h-5 w-5 text-primary" />
                </div>
                <Badge variant="secondary" className="text-xs">For Businesses</Badge>
              </div>
              <CardTitle className="text-xl" data-testid="text-wholesale-title">Wholesale Orders</CardTitle>
              <CardDescription className="text-sm">
                Branded apparel for your team, event, or business.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <Palette className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Upload your own designs</span>
                </li>
                <li className="flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Quantity discounts</span>
                </li>
                <li className="flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>7-9 day turnaround</span>
                </li>
              </ul>
              <Link href="/wholesale" className="block pt-2">
                <Button className="w-full gap-2" data-testid="button-wholesale-cta">
                  Start Order
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden hover-elevate">
            <div className="absolute top-0 right-0 w-24 h-24 bg-accent/20 rounded-bl-full" />
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center">
                  <Store className="h-5 w-5 text-accent-foreground" />
                </div>
                <Badge variant="outline" className="text-xs">For Everyone</Badge>
              </div>
              <CardTitle className="text-xl" data-testid="text-retail-title">Retail Store</CardTitle>
              <CardDescription className="text-sm">
                Pre-designed apparel ready to ship today.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <ShoppingBag className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Ready-to-wear styles</span>
                </li>
                <li className="flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>No minimums</span>
                </li>
                <li className="flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Ships in 2-3 days</span>
                </li>
              </ul>
              <Link href="/shop" className="block pt-2">
                <Button className="w-full gap-2" data-testid="button-retail-cta">
                  Browse Shop
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden hover-elevate">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full" />
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <Badge variant="secondary" className="text-xs">For Organizations</Badge>
              </div>
              <CardTitle className="text-xl" data-testid="text-custom-stores-title">Custom Stores</CardTitle>
              <CardDescription className="text-sm">
                Fundraising stores for teams, schools, and organizations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <Store className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Your own branded store</span>
                </li>
                <li className="flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>Keep the profits</span>
                </li>
                <li className="flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span>We handle fulfillment</span>
                </li>
              </ul>
              <Link href="/custom-stores" className="block pt-2">
                <Button className="w-full gap-2" data-testid="button-custom-stores-cta">
                  Create Store
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

        </div>
      </div>
    </section>
  );
}
