import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, Shirt, Store } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative bg-gradient-to-br from-primary/5 via-background to-accent/10 py-12 md:py-16 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(var(--primary),0.1),transparent_50%)]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="max-w-3xl mx-auto text-center">
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight" data-testid="text-hero-title">
                Neighborhood
                <span className="text-primary block">Print Shop</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-lg mx-auto" data-testid="text-hero-subtitle">
                Premium screen printing and embroidery services with a purpose. All proceeds support 
                Home Front Ministries that serves refugees and immigrants.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-4 mt-4">
              <Link href="/wholesale">
                <Button size="lg" className="w-full sm:w-auto gap-2" data-testid="button-start-wholesale">
                  <Shirt className="h-5 w-5" />
                  Start Wholesale Order
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/shop">
                <Button size="lg" variant="outline" className="w-full sm:w-auto gap-2" data-testid="button-shop-retail">
                  <Store className="h-5 w-5" />
                  Shop Retail Store
                </Button>
              </Link>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
