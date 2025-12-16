import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, Store, ArrowRight, Palette, DollarSign, Truck, ShoppingBag } from "lucide-react";

export default function DualPathCards() {
  return (
    <section className="py-16 md:py-24 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-paths-title">Two Ways to Order</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Whether you need bulk orders for your business or just want to grab something from our collection,
            we've got you covered.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          <Card className="relative overflow-hidden hover-elevate">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full" />
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Package className="h-6 w-6 text-primary" />
                </div>
                <Badge variant="secondary">For Businesses</Badge>
              </div>
              <CardTitle className="text-2xl" data-testid="text-wholesale-title">Wholesale Custom Orders</CardTitle>
              <CardDescription className="text-base">
                Order branded apparel for your team, event, or business with your own logo and designs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <ul className="space-y-3">
                <li className="flex items-center gap-3">
                  <Palette className="h-4 w-4 text-primary" />
                  <span className="text-sm">Upload your own designs or create online</span>
                </li>
                <li className="flex items-center gap-3">
                  <DollarSign className="h-4 w-4 text-primary" />
                  <span className="text-sm">Wholesale pricing with quantity discounts</span>
                </li>
                <li className="flex items-center gap-3">
                  <Truck className="h-4 w-4 text-primary" />
                  <span className="text-sm">5-7 day production turnaround</span>
                </li>
              </ul>
              <Link href="/wholesale">
                <Button className="w-full gap-2" data-testid="button-wholesale-cta">
                  Start Custom Order
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden hover-elevate">
            <div className="absolute top-0 right-0 w-32 h-32 bg-accent/20 rounded-bl-full" />
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-12 w-12 rounded-lg bg-accent flex items-center justify-center">
                  <Store className="h-6 w-6 text-accent-foreground" />
                </div>
                <Badge variant="outline">For Everyone</Badge>
              </div>
              <CardTitle className="text-2xl" data-testid="text-retail-title">Retail Store</CardTitle>
              <CardDescription className="text-base">
                Browse our curated collection of pre-designed apparel ready to ship.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <ul className="space-y-3">
                <li className="flex items-center gap-3">
                  <ShoppingBag className="h-4 w-4 text-primary" />
                  <span className="text-sm">Ready-to-wear designs and styles</span>
                </li>
                <li className="flex items-center gap-3">
                  <DollarSign className="h-4 w-4 text-primary" />
                  <span className="text-sm">Fixed retail pricing, no minimums</span>
                </li>
                <li className="flex items-center gap-3">
                  <Truck className="h-4 w-4 text-primary" />
                  <span className="text-sm">Ships within 2-3 business days</span>
                </li>
              </ul>
              <Link href="/shop">
                <Button variant="outline" className="w-full gap-2" data-testid="button-retail-cta">
                  Browse Collection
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
