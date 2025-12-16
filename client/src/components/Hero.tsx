import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, Shirt, Store } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative bg-gradient-to-br from-primary/5 via-background to-accent/10 py-16 md:py-24 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(var(--primary),0.1),transparent_50%)]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight" data-testid="text-hero-title">
                Neighborhood
                <span className="text-primary block">Print Shop</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-lg" data-testid="text-hero-subtitle">
                Premium screen printing and embroidery with purpose. All proceeds support 
                Home Front ministries' Gospel education and training programs.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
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

            <div className="flex items-center gap-6 pt-4">
              <div className="text-center">
                <div className="text-2xl font-bold" data-testid="text-stat-orders">10K+</div>
                <div className="text-sm text-muted-foreground">Orders Completed</div>
              </div>
              <div className="h-8 w-px bg-border" />
              <div className="text-center">
                <div className="text-2xl font-bold" data-testid="text-stat-rating">4.9</div>
                <div className="text-sm text-muted-foreground">Customer Rating</div>
              </div>
              <div className="h-8 w-px bg-border" />
              <div className="text-center">
                <div className="text-2xl font-bold" data-testid="text-stat-turnaround">5-7</div>
                <div className="text-sm text-muted-foreground">Day Turnaround</div>
              </div>
            </div>
          </div>

          <div className="relative hidden lg:block">
            <div className="aspect-square bg-gradient-to-br from-primary/20 to-accent/30 rounded-2xl flex items-center justify-center">
              <div className="text-center space-y-4 p-8">
                <Shirt className="h-32 w-32 mx-auto text-primary/60" />
                <p className="text-muted-foreground text-sm">Your custom designs here</p>
              </div>
            </div>
            <div className="absolute -bottom-4 -right-4 bg-card border rounded-xl p-4 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-green-500/20 flex items-center justify-center">
                  <span className="text-green-600 text-lg">✓</span>
                </div>
                <div>
                  <div className="font-medium text-sm">Free Design Help</div>
                  <div className="text-xs text-muted-foreground">Our team can help</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
